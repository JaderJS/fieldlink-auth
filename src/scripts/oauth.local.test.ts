
import { createHash, randomBytes } from "node:crypto";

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

const verifier = randomBytes(32).toString("base64url");
const challenge = createHash("sha256")
  .update(verifier)
  .digest("base64url");

const state = randomBytes(32).toString("base64url");
const nonce = randomBytes(32).toString("base64url");

const authorizationURL = new URL(`${issuer}/oauth2/authorize`);

authorizationURL.search = new URLSearchParams({
  response_type: "code",
  client_id: clientId,
  redirect_uri: redirectURI,
  scope: "openid profile email offline_access linkptt:access",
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

Bun.serve({
  hostname: "127.0.0.1",
  port: 43117,

  async fetch(request) {
    const callback = new URL(request.url);

    if (callback.pathname !== "/callback") {
      return new Response("Not found", { status: 404 });
    }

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
        { status: 400 },
      );
    }

    const code = callback.searchParams.get("code");
    const returnedState = callback.searchParams.get("state");
    const returnedIssuer = callback.searchParams.get("iss");

    if (!code) {
      return new Response("Authorization code ausente", { status: 400 });
    }

    if (returnedState !== state) {
      return new Response("State inválido", { status: 400 });
    }

    if (returnedIssuer !== issuer) {
      return new Response("Issuer inválido", { status: 400 });
    }

    console.log("\nAuthorization code recebido.");

    const body = new URLSearchParams({
      grant_type: "authorization_code",
      client_id: clientId,
      code,
      redirect_uri: redirectURI,
      code_verifier: verifier,
      resource,
    });

    const tokenResponse = await fetch(`${issuer}/oauth2/token`, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body,
    });

    const tokenText = await tokenResponse.text();

    let tokens: Record<string, unknown>;

    try {
      tokens = JSON.parse(tokenText);
    } catch {
      console.error("Resposta inválida do token endpoint:", tokenText);
      return new Response("Resposta inválida do token endpoint", {
        status: 502,
      });
    }

    if (!tokenResponse.ok) {
      console.error("\nToken exchange falhou:", tokens);
      return new Response("Falha na troca do authorization code", {
        status: 502,
      });
    }

    console.log("\nTokens recebidos:", {
      token_type: tokens.token_type,
      expires_in: tokens.expires_in,
      scope: tokens.scope,
      has_access_token: Boolean(tokens.access_token),
      has_id_token: Boolean(tokens.id_token),
      has_refresh_token: Boolean(tokens.refresh_token),
    });

    const accessToken = tokens.access_token;

    if (typeof accessToken !== "string") {
      return new Response("Access token ausente", { status: 502 });
    }

    const userInfoResponse = await fetch(`${issuer}/oauth2/userinfo`, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    const userInfo = await userInfoResponse.text();

    console.log("\nUserInfo:", {
      status: userInfoResponse.status,
      body: userInfo,
    });

    if (!userInfoResponse.ok) {
      return new Response("Token emitido, mas UserInfo falhou", {
        status: 502,
      });
    }

    return new Response(
      "OAuth concluído! Authorization Code, tokens e UserInfo funcionaram.",
      {
        headers: { "Content-Type": "text/plain; charset=utf-8" },
      },
    );
  },
});
