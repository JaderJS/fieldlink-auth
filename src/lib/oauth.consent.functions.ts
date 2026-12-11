import { verifyOAuthQueryParams } from "@better-auth/oauth-provider";
import { createServerFn } from "@tanstack/react-start";
import { getRequestHeaders } from "@tanstack/react-start/server";

import { auth } from "#/lib/auth";

interface ConsentInput {
  search: string;
}

export const getOAuthConsentDetails = createServerFn({
  method: "GET",
})
  .validator((input: unknown): ConsentInput => {
    if (
      typeof input !== "object" ||
      input === null ||
      !("search" in input) ||
      typeof input.search !== "string" ||
      input.search.length > 8192
    ) {
      throw new Error("Invalid OAuth request");
    }

    return { search: input.search };
  })
  .handler(async ({ data }) => {

    const rawSearch = data.search.startsWith("?")
      ? data.search.slice(1)
      : data.search;

    const params = new URLSearchParams(rawSearch);

    // O TanStack pode transformar os ba_param repetidos em um array JSON.
    // Precisamos recuperar a representação original esperada pelo Better Auth.
    const baParamValues = params.getAll("ba_param");

    let signedParameterNames: string[];

    try {
      if (
        baParamValues.length === 1 &&
        baParamValues[0].trimStart().startsWith("[")
      ) {
        const parsed: unknown = JSON.parse(baParamValues[0]);

        if (
          !Array.isArray(parsed) ||
          !parsed.every(
            (item): item is string => typeof item === "string",
          )
        ) {
          throw new Error("Invalid ba_param");
        }

        signedParameterNames = parsed;
      } else {
        // Compatibilidade com a representação original:
        // ba_param=client_id&ba_param=exp&...
        signedParameterNames = baParamValues;
      }

      if (signedParameterNames.length === 0) {
        throw new Error("Missing ba_param");
      }
    } catch {
      return {
        status: "invalid" as const,
        message: "A lista de parâmetros assinados é inválida.",
      };
    }

    // Reconstrói os ba_param como parâmetros individuais.
    const restoredParams = new URLSearchParams(params);

    restoredParams.delete("ba_param");

    for (const parameterName of signedParameterNames) {
      restoredParams.append("ba_param", parameterName);
    }

    // Reproduz a mesma seleção utilizada por buildSignedOAuthQuery
    // na implementação do Better Auth 1.7.30.
    const signedKeys = new Set(signedParameterNames);

    const signedParams = new URLSearchParams();

    for (const [key, value] of restoredParams.entries()) {
      if (
        key === "sig" ||
        key === "ba_param" ||
        signedKeys.has(key)
      ) {
        signedParams.append(key, value);
      }
    }

    const signedQuery = signedParams.toString();

    const { secretConfig } = await auth.$context;

    const signatureValid = await verifyOAuthQueryParams(
      signedQuery,
      secretConfig as string,
    );

    const reconstructedParams = new URLSearchParams(signedQuery);

    console.info("[OAUTH CONSENT VALIDATION]", {
      baParamCount: reconstructedParams.getAll("ba_param").length,
      baParamValues: reconstructedParams.getAll("ba_param"),
      hasSignature: reconstructedParams.has("sig"),
      hasExpiration: reconstructedParams.has("exp"),
      signatureValid,
    });

    if (!signatureValid) {
      return {
        status: "invalid" as const,
        message: "A assinatura da solicitação OAuth não é válida.",
      };
    }


    const verifiedParams = new URLSearchParams(signedQuery);

    const clientId = verifiedParams.get("client_id");
    const redirectUri = verifiedParams.get("redirect_uri");

    if (!clientId || !redirectUri) {
      return {
        status: "invalid" as const,
        message: "A solicitação não contém os dados necessários.",
      };
    }

    const headers = getRequestHeaders();

    const session = await auth.api.getSession({ headers });

    if (!session) {
      return {
        status: "invalid" as const,
        message:
          "Sua sessão não está autenticada. Inicie novamente o acesso pela aplicação.",
      };
    }

    try {
      // Além da assinatura, valida que o cliente existe e está habilitado.
      const client = await auth.api.getOAuthClientPublic({
        query: {
          client_id: clientId,
        },
        headers,
      });

      let redirectDestination = redirectUri;

      try {
        const destination = new URL(redirectUri);
        redirectDestination = destination.host || redirectUri;
      } catch {
        // Aplicações nativas podem utilizar esquemas sem hostname.
      }

      const scopes = (verifiedParams.get("scope") ?? "")
        .split(/\s+/)
        .filter(Boolean);

      return {
        status: "ready" as const,

        client: {
          id: client.client_id,
          name: client.client_name ?? "Aplicação sem nome",
          uri: client.client_uri ?? null,
        },

        redirectDestination,
        scopes,
      };
    } catch {
      return {
        status: "invalid" as const,
        message: "Não foi possível validar a aplicação solicitante.",
      };
    }
  });
