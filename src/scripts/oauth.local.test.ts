
import { createHash, randomBytes } from "node:crypto";
import { createRemoteJWKSet, jwtVerify } from "jose";

const baseURL = process.env.BETTER_AUTH_URL;
const resource = process.env.LINKPTT_RESOURCE;

if (!baseURL || !resource) {
  throw new Error(
    "BETTER_AUTH_URL e LINKPTT_RESOURCE precisam estar definidos no .env",
  );
}

const issuer = new URL("/api/auth", baseURL).toString().replace(/\/$/, "");

const clientId = "VSZqAZQoTQfVKVHDTzbdRgeaUapAorpQ";
const redirectURI = "http://127.0.0.1:43117/callback";
const callbackPort = 43117;

const scopes = [
  "openid",
  "profile",
  "email",
  "offline_access",
  "linkptt:access",
];

const verifier = randomBytes(32).toString("base64url");

const challenge = createHash("sha256")
  .update(verifier)
  .digest("base64url");

const state = randomBytes(32).toString("base64url");
const nonce = randomBytes(32).toString("base64url");

interface OpenIDConfiguration {
  issuer?: unknown;
  jwks_uri?: unknown;
  id_token_signing_alg_values_supported?: unknown;
}

interface TokenResponse {
  access_token?: unknown;
  refresh_token?: unknown;
  id_token?: unknown;
  token_type?: unknown;
  expires_in?: unknown;
  expires_at?: unknown;
  scope?: unknown;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
}

async function readJsonObject(
  response: Response,
  operation: string,
): Promise<Record<string, unknown>> {
  const responseText = await response.text();

  let parsed: unknown;

  try {
    parsed = JSON.parse(responseText);
  } catch {
    throw new Error(
      `${operation}: resposta JSON inválida (HTTP ${response.status})`,
    );
  }

  if (!isRecord(parsed)) {
    throw new Error(`${operation}: resposta não é um objeto JSON`);
  }

  if (!response.ok) {
    const error = parsed.error ?? "unknown_error";
    const description = parsed.error_description ?? "";

    throw new Error(
      `${operation}: HTTP ${response.status} | ${String(error)} | ${String(description)}`,
    );
  }

  return parsed;
}

// ============================================================
// 1. OIDC DISCOVERY
// ============================================================

const discoveryResponse = await fetch(
  `${issuer}/.well-known/openid-configuration`,
);

const discoveryData = await readJsonObject(
  discoveryResponse,
  "OIDC Discovery",
);

const discovery = discoveryData as OpenIDConfiguration;

if (discovery.issuer !== issuer) {
  throw new Error(
    `Issuer do Discovery não corresponde ao esperado: ${String(discovery.issuer)}`,
  );
}

if (typeof discovery.jwks_uri !== "string") {
  throw new Error("Discovery não publicou um jwks_uri válido");
}

const supportedAlgorithms =
  discovery.id_token_signing_alg_values_supported;

if (
  !Array.isArray(supportedAlgorithms) ||
  !supportedAlgorithms.includes("EdDSA")
) {
  throw new Error(
    "O Identity não anunciou suporte ao algoritmo EdDSA",
  );
}

const jwksURL = new URL(discovery.jwks_uri);

const isLocalHTTP =
  jwksURL.protocol === "http:" &&
  ["localhost", "127.0.0.1", "::1"].includes(jwksURL.hostname);

if (jwksURL.protocol !== "https:" && !isLocalHTTP) {
  throw new Error(
    "JWKS deve utilizar HTTPS fora do ambiente local",
  );
}

const JWKS = createRemoteJWKSet(jwksURL);

console.log("\nOIDC Discovery validado:");

console.log({
  issuer: discovery.issuer,
  jwks_uri: discovery.jwks_uri,
  signingAlgorithms: supportedAlgorithms,
});

// ============================================================
// 2. VALIDAÇÃO DO ID TOKEN
// ============================================================

async function verifyIdentityToken(
  idToken: string,
  options: {
    expectedNonce: string;
    requireNonce: boolean;
  },
) {
  const { payload, protectedHeader } = await jwtVerify(
    idToken,
    JWKS,
    {
      issuer,
      audience: clientId,
      algorithms: ["EdDSA"],
      clockTolerance: 5,
    },
  );

  if (typeof payload.sub !== "string" || !payload.sub) {
    throw new Error("ID Token não contém um sub válido");
  }

  if (typeof payload.exp !== "number") {
    throw new Error("ID Token não contém exp");
  }

  if (typeof payload.iat !== "number") {
    throw new Error("ID Token não contém iat");
  }

  const now = Math.floor(Date.now() / 1000);

  if (payload.iat > now + 60) {
    throw new Error("ID Token possui iat no futuro");
  }

  const audiences =
    typeof payload.aud === "string"
      ? [payload.aud]
      : Array.isArray(payload.aud)
        ? payload.aud
        : [];

  if (!audiences.includes(clientId)) {
    throw new Error("ID Token não pertence a este cliente");
  }

  // Este cliente de teste aceita somente sua própria audiência.
  if (audiences.some((audience) => audience !== clientId)) {
    throw new Error("ID Token contém audiência não autorizada");
  }

  if (
    payload.azp !== undefined &&
    payload.azp !== clientId
  ) {
    throw new Error("ID Token possui azp inválido");
  }

  if (audiences.length > 1 && payload.azp !== clientId) {
    throw new Error(
      "ID Token com múltiplas audiências exige azp",
    );
  }

  if (
    options.requireNonce &&
    payload.nonce !== options.expectedNonce
  ) {
    throw new Error(
      "Nonce obrigatório não corresponde à solicitação",
    );
  }

  // Em uma renovação, o nonce normalmente não é enviado novamente.
  // Caso esteja presente, deve ser o nonce da autenticação original.
  if (
    payload.nonce !== undefined &&
    payload.nonce !== options.expectedNonce
  ) {
    throw new Error(
      "Nonce do ID Token não corresponde à autenticação original",
    );
  }

  if (
    payload.auth_time !== undefined &&
    typeof payload.auth_time !== "number"
  ) {
    throw new Error("ID Token possui auth_time inválido");
  }

  return {
    payload,
    protectedHeader,
  };
}

// ============================================================
// 3. TROCA DO AUTHORIZATION CODE
// ============================================================

async function exchangeAuthorizationCode(
  code: string,
): Promise<TokenResponse> {
  const body = new URLSearchParams({
    grant_type: "authorization_code",
    client_id: clientId,
    code,
    redirect_uri: redirectURI,
    code_verifier: verifier,
    resource,
  });

  const response = await fetch(`${issuer}/oauth2/token`, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body,
  });

  return (await readJsonObject(
    response,
    "Authorization Code Exchange",
  )) as TokenResponse;
}

// ============================================================
// 4. RENOVAÇÃO DO REFRESH TOKEN
// ============================================================

async function exchangeRefreshToken(
  refreshToken: string,
): Promise<TokenResponse> {
  const body = new URLSearchParams({
    grant_type: "refresh_token",
    client_id: clientId,
    refresh_token: refreshToken,
    resource,
  });

  const response = await fetch(`${issuer}/oauth2/token`, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body,
  });

  return (await readJsonObject(
    response,
    "Refresh Token Exchange",
  )) as TokenResponse;
}

// ============================================================
// 5. VALIDAÇÃO DA IDENTIDADE APÓS A RENOVAÇÃO
// ============================================================

function normalizeAudience(audience: unknown): string[] {
  if (typeof audience === "string") {
    return [audience];
  }

  if (
    Array.isArray(audience) &&
    audience.every((value) => typeof value === "string")
  ) {
    return [...audience].sort();
  }

  return [];
}

function validateRefreshedIdentity(
  original: typeof verifiedIDToken.payload,
  refreshed: typeof verifiedIDToken.payload,
) {
  if (refreshed.iss !== original.iss) {
    throw new Error("Issuer mudou durante a renovação");
  }

  if (refreshed.sub !== original.sub) {
    throw new Error("Subject mudou durante a renovação");
  }

  const originalAudiences = JSON.stringify(
    normalizeAudience(original.aud),
  );

  const refreshedAudiences = JSON.stringify(
    normalizeAudience(refreshed.aud),
  );

  if (originalAudiences !== refreshedAudiences) {
    throw new Error("Audience mudou durante a renovação");
  }

  if (
    typeof original.iat !== "number" ||
    typeof refreshed.iat !== "number" ||
    refreshed.iat < original.iat
  ) {
    throw new Error(
      "ID Token renovado possui iat anterior ao original",
    );
  }

  // auth_time representa a autenticação original, não a renovação.
  if (refreshed.auth_time !== original.auth_time) {
    throw new Error(
      "auth_time mudou durante a renovação",
    );
  }

  if (refreshed.azp !== original.azp) {
    throw new Error(
      "azp mudou durante a renovação",
    );
  }
}

// ============================================================
// 6. INICIAR AUTORIZAÇÃO
// ============================================================

const authorizationURL = new URL(`${issuer}/oauth2/authorize`);

authorizationURL.search = new URLSearchParams({
  response_type: "code",
  client_id: clientId,
  redirect_uri: redirectURI,
  scope: scopes.join(" "),
  state,
  nonce,
  code_challenge: challenge,
  code_challenge_method: "S256",
  resource,
}).toString();

console.log("\nIdentity Issuer:", issuer);
console.log("\nAuthorization URL:\n");
console.log(authorizationURL.toString());

console.log("\nAguardando callback em", redirectURI);

// ============================================================
// 7. SERVIDOR LOCAL DE CALLBACK
// ============================================================

const server = Bun.serve({
  hostname: "127.0.0.1",
  port: callbackPort,

  async fetch(request) {
    try {
      const callback = new URL(request.url);

      if (callback.pathname !== "/callback") {
        return new Response("Not found", {
          status: 404,
        });
      }

      if (request.method !== "GET") {
        return new Response("Method not allowed", {
          status: 405,
        });
      }

      // --------------------------------------------------------
      // 7.1 Tratar erros de autorização
      // --------------------------------------------------------

      const oauthError = callback.searchParams.get("error");

      if (oauthError) {
        const description =
          callback.searchParams.get("error_description") ?? "";

        console.error("\nOAuth authorization error:", {
          error: oauthError,
          description,
        });

        return new Response(
          `Authorization failed: ${oauthError}\n${description}`,
          {
            status: 400,
          },
        );
      }

      // --------------------------------------------------------
      // 7.2 Validar resposta do Identity
      // --------------------------------------------------------

      const code = callback.searchParams.get("code");
      const returnedState = callback.searchParams.get("state");
      const returnedIssuer = callback.searchParams.get("iss");

      if (!code) {
        return new Response(
          "Authorization code ausente",
          { status: 400 },
        );
      }

      if (returnedState !== state) {
        return new Response(
          "State inválido",
          { status: 400 },
        );
      }

      if (returnedIssuer !== issuer) {
        return new Response(
          "Issuer inválido",
          { status: 400 },
        );
      }

      console.log("\nAuthorization code recebido.");

      // --------------------------------------------------------
      // 7.3 Trocar Authorization Code por tokens
      // --------------------------------------------------------

      const tokens = await exchangeAuthorizationCode(code);

      if (typeof tokens.access_token !== "string") {
        throw new Error("Identity não emitiu um Access Token");
      }

      if (typeof tokens.id_token !== "string") {
        throw new Error("Identity não emitiu um ID Token");
      }

      if (typeof tokens.refresh_token !== "string") {
        throw new Error("Identity não emitiu um Refresh Token");
      }

      if (tokens.token_type !== "Bearer") {
        throw new Error("Tipo de token inesperado");
      }

      // --------------------------------------------------------
      // 7.4 Validar o ID Token original
      // --------------------------------------------------------

      const verifiedIDToken = await verifyIdentityToken(
        tokens.id_token,
        {
          expectedNonce: nonce,
          requireNonce: true,
        },
      );

      console.log("\n[ID TOKEN VALIDATED]", {
        algorithm: verifiedIDToken.protectedHeader.alg,
        keyId: verifiedIDToken.protectedHeader.kid,
        issuer: verifiedIDToken.payload.iss,
        subject: verifiedIDToken.payload.sub,
        audience: verifiedIDToken.payload.aud,
        issuedAt: new Date(
          verifiedIDToken.payload.iat! * 1000,
        ).toISOString(),
        expiresAt: new Date(
          verifiedIDToken.payload.exp! * 1000,
        ).toISOString(),
        nonceMatches: true,
      });

      console.log("\nTokens recebidos:", {
        token_type: tokens.token_type,
        expires_in: tokens.expires_in,
        scope: tokens.scope,
        has_access_token: true,
        has_id_token: true,
        has_refresh_token: true,
      });

      // --------------------------------------------------------
      // 7.5 Validar os escopos da autorização
      // --------------------------------------------------------

      const originalScopes =
        typeof tokens.scope === "string"
          ? tokens.scope.split(/\s+/).filter(Boolean)
          : scopes;

      let currentAccessToken = tokens.access_token;
      let currentRefreshToken = tokens.refresh_token;

      // --------------------------------------------------------
      // 7.6 Testar duas rotações do Refresh Token
      // --------------------------------------------------------

      for (let rotation = 1; rotation <= 2; rotation++) {
        const previousRefreshToken = currentRefreshToken;

        console.log(`\nSolicitando renovação #${rotation}...`);

        const refreshedTokens = await exchangeRefreshToken(
          previousRefreshToken,
        );

        if (typeof refreshedTokens.access_token !== "string") {
          throw new Error(
            "Refresh não retornou um novo Access Token",
          );
        }

        if (typeof refreshedTokens.refresh_token !== "string") {
          throw new Error(
            "Refresh não retornou um novo Refresh Token",
          );
        }

        if (
          refreshedTokens.refresh_token === previousRefreshToken
        ) {
          throw new Error(
            "Refresh Token não foi rotacionado",
          );
        }

        if (refreshedTokens.token_type !== "Bearer") {
          throw new Error(
            "Tipo de token inesperado após renovação",
          );
        }

        // Confirma que a renovação não ampliou os escopos.
        if (typeof refreshedTokens.scope === "string") {
          const refreshedScopes =
            refreshedTokens.scope.split(/\s+/).filter(Boolean);

          const originalScopeSet = new Set(originalScopes);

          const unauthorizedScopes = refreshedScopes.filter(
            (scope) => !originalScopeSet.has(scope),
          );

          if (unauthorizedScopes.length > 0) {
            throw new Error(
              `Refresh ampliou os escopos: ${unauthorizedScopes.join(", ")}`,
            );
          }
        }

        // O ID Token é opcional em respostas de refresh segundo OIDC.
        // Quando presente, deve ser validado.
        let refreshedIDTokenValidated = false;

        if (typeof refreshedTokens.id_token === "string") {
          const refreshedIdentity = await verifyIdentityToken(
            refreshedTokens.id_token,
            {
              expectedNonce: nonce,
              requireNonce: false,
            },
          );

          validateRefreshedIdentity(
            verifiedIDToken.payload,
            refreshedIdentity.payload,
          );

          refreshedIDTokenValidated = true;
        }

        // Atualiza as credenciais somente depois de validar a resposta.
        currentAccessToken = refreshedTokens.access_token;
        currentRefreshToken = refreshedTokens.refresh_token;

        console.log(
          `\n[REFRESH ROTATION #${rotation} VALIDATED]`,
          {
            tokenType: refreshedTokens.token_type,
            expiresIn: refreshedTokens.expires_in,
            scope: refreshedTokens.scope,
            refreshTokenRotated: true,
            newIdTokenValidated: refreshedIDTokenValidated,
            subjectUnchanged: true,
            audienceUnchanged: true,
          },
        );
      }

      // --------------------------------------------------------
      // 7.7 Consultar UserInfo usando o último Access Token
      // --------------------------------------------------------

      const userInfoResponse = await fetch(
        `${issuer}/oauth2/userinfo`,
        {
          headers: {
            Authorization: `Bearer ${currentAccessToken}`,
          },
        },
      );

      const userInfo = await readJsonObject(
        userInfoResponse,
        "UserInfo",
      );

      if (userInfo.sub !== verifiedIDToken.payload.sub) {
        throw new Error(
          "UserInfo subject não corresponde ao ID Token original",
        );
      }

      console.log("\n[USERINFO VALIDATED]", {
        status: userInfoResponse.status,
        subjectMatches: true,
        hasName: typeof userInfo.name === "string",
        hasEmail: typeof userInfo.email === "string",
        emailVerified: userInfo.email_verified,
      });

      console.log("\n[LINKPTT_ACCESS_TOKEN]");
      console.log(currentAccessToken);

      console.log("\n[OAUTH FLOW COMPLETED]", {
        authorizationCode: "validated",
        pkce: "validated",
        idToken: "validated",
        refreshRotations: 2,
        userInfo: "validated",
      });

      return new Response(
        "OAuth concluído! Authorization Code, PKCE, ID Token, duas rotações de Refresh Token e UserInfo validados.",
        {
          headers: {
            "Content-Type": "text/plain; charset=utf-8",
          },
        },
      );
    } catch (error) {
      console.error("\n[OAUTH TEST FAILED]", error);

      return new Response(
        "O teste OAuth falhou. Consulte o terminal do Identity para detalhes.",
        {
          status: 500,
          headers: {
            "Content-Type": "text/plain; charset=utf-8",
          },
        },
      );
    }
  },
});

console.log(
  `\nServidor de callback iniciado em http://127.0.0.1:${server.port}`,
);
