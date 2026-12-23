import { DEVICE_CODE_GRANT_TYPE } from "@better-auth/oauth-provider";
import { createServerFn } from "@tanstack/react-start";
import { getRequestHeaders } from "@tanstack/react-start/server";
import { and, eq } from "drizzle-orm";
import { env } from "#/config";
import { db } from "#/db";
import { oauthClient, oauthClientResource } from "#/db/auth-schema";
import { auth } from "#/lib/auth";
import { isIdentityAdmin } from "#/lib/identity.admin.server";

const testClient = {
  name: "Fieldlink Identity OAuth Playground",
  redirectURI: "http://127.0.0.1:43117/callback",
};

const dashboardClient = {
  name: "LinkPTT Dashboard",
  redirectURI: "https://linkptt-dashboard.fieldlink.net.br/auth/callback",
};

const terminalClient = {
  name: "LinkPTT terminal",
  redirectURI: "https://linkptt-terminal.fieldlink.net.br/auth/callback",
};

const mobileClient = {
  name: "LinkPTT Mobile",
  redirectURI: "linkptt://oauth/callback",
};

const mobileScopes = [
  "openid",
  "profile",
  "email",
  "offline_access",
  "linkptt:access",
];

const fieldlinkWebClient = {
  name: "Fieldlink Web",
  redirectURIs: [
    "https://app.fieldlink.net.br/auth/callback",
    "http://localhost:3000/auth/callback",
  ],
  scopes: ["openid", "profile", "email", "offline_access", "fieldlink:access"],
  grantTypes: ["authorization_code", "refresh_token"],
};

function hasExactValues(
  actual: string[] | null | undefined,
  expected: string[],
) {
  if (!actual || actual.length !== expected.length) {
    return false;
  }
  return expected.every((v) => actual.includes(v));
}

async function requireIdentityAdmin() {
  const baseURL = process.env.BETTER_AUTH_URL;

  if (!baseURL) {
    throw new Error("BETTER_AUTH_URL environment variable is required");
  }

  const expectedOrigin = new URL(baseURL).origin;
  const headers = getRequestHeaders();

  const origin = headers.get("origin");

  if (!origin || origin !== expectedOrigin) {
    throw new Error("Forbidden origin");
  }

  const session = await auth.api.getSession({ headers });

  if (!session || !isIdentityAdmin(session.user.id)) {
    throw new Error("Forbidden: identity administrator required");
  }

  return { headers, session };
}

export const getOAuthAdminAccess = createServerFn({
  method: "GET",
}).handler(async () => {
  const headers = getRequestHeaders();
  const session = await auth.api.getSession({ headers });

  return Boolean(session && isIdentityAdmin(session.user.id));
});

export const createLocalOAuthTestClient = createServerFn({
  method: "POST",
}).handler(async () => {
  const { headers, session } = await requireIdentityAdmin();

  const linkpttResource = process.env.LINKPTT_RESOURCE;

  if (!linkpttResource) {
    throw new Error("LINKPTT_RESOURCE environment variable is required");
  }

  // Evita criar cópias do cliente quando a operação é repetida.
  const [existing] = await db
    .select({
      clientId: oauthClient.clientId,
      disabled: oauthClient.disabled,
    })
    .from(oauthClient)
    .where(
      and(
        eq(oauthClient.userId, session.user.id),
        eq(oauthClient.name, testClient.name),
      ),
    )
    .limit(1);

  if (existing) {
    if (existing.disabled) {
      throw new Error(
        "The existing test client is disabled. Re-enable it before continuing.",
      );
    }

    return {
      clientId: existing.clientId,
      redirectURI: testClient.redirectURI,
      reused: true,
    };
  }

  const client = await auth.api.adminCreateOAuthClient({
    headers,
    body: {
      client_name: testClient.name,

      redirect_uris: [testClient.redirectURI],

      token_endpoint_auth_method: "none",
      application_type: "native",

      grant_types: ["authorization_code", "refresh_token"],

      response_types: ["code"],

      scope: [
        "openid",
        "profile",
        "email",
        "offline_access",
        "linkptt:access",
      ].join(" "),

      resources: [linkpttResource],

      require_pkce: true,
    },
  });

  return {
    clientId: client.client_id,
    redirectURI: testClient.redirectURI,
    reused: false,
  };
});

export const createLinkPTTDashboardOAuthClient = createServerFn({
  method: "POST",
}).handler(async () => {
  const { headers } = await requireIdentityAdmin();

  const linkpttResource = env.LINKPTT_RESOURCE;

  const [existing] = await db
    .select({
      clientId: oauthClient.clientId,
      disabled: oauthClient.disabled,
      applicationType: oauthClient.applicationType,
      tokenEndpointAuthMethod: oauthClient.tokenEndpointAuthMethod,
      redirectUris: oauthClient.redirectUris,
    })
    .from(oauthClient)
    .where(eq(oauthClient.name, dashboardClient.name))
    .limit(1);

  if (existing) {
    if (existing.disabled) {
      throw new Error(
        "O cliente existente está desabilitado. Reative-o ou remova-o antes de continuar.",
      );
    }

    const validClient =
      existing.applicationType === "web" &&
      existing.tokenEndpointAuthMethod === "client_secret_basic" &&
      existing.redirectUris.includes(dashboardClient.redirectURI);

    if (!validClient) {
      throw new Error(
        "Já existe um cliente com esse nome, mas sua configuração é diferente.",
      );
    }

    return {
      clientId: existing.clientId,
      clientSecret: null,
      redirectURI: dashboardClient.redirectURI,
      reused: true,
    };
  }

  const client = await auth.api.adminCreateOAuthClient({
    headers,
    body: {
      client_name: dashboardClient.name,
      redirect_uris: [dashboardClient.redirectURI],
      token_endpoint_auth_method: "client_secret_basic",
      application_type: "web",
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
      scope: [
        "openid",
        "profile",
        "email",
        "offline_access",
        "linkptt:access",
      ].join(" "),
      resources: [linkpttResource],
      require_pkce: true,
    },
  });

  return {
    clientId: client.client_id,
    clientSecret: client.client_secret ?? null,
    redirectURI: dashboardClient.redirectURI,
    reused: false,
  };
});

export const createLinkPTTTerminalOAuthClient = createServerFn({
  method: "POST",
}).handler(async () => {
  const { headers } = await requireIdentityAdmin();

  const linkpttResource = env.LINKPTT_RESOURCE;

  const [existing] = await db
    .select({
      clientId: oauthClient.clientId,
      disabled: oauthClient.disabled,
      applicationType: oauthClient.applicationType,
      tokenEndpointAuthMethod: oauthClient.tokenEndpointAuthMethod,
      redirectUris: oauthClient.redirectUris,
    })
    .from(oauthClient)
    .where(eq(oauthClient.name, terminalClient.name))
    .limit(1);

  if (existing) {
    if (existing.disabled) {
      throw new Error("O cliente Terminal existente está desabilitado.");
    }

    const validClient =
      existing.applicationType === "web" &&
      existing.tokenEndpointAuthMethod === "client_secret_basic" &&
      existing.redirectUris.includes(terminalClient.redirectURI);

    if (!validClient) {
      throw new Error(
        "Já existe um cliente Terminal com configuração diferente.",
      );
    }

    return {
      clientId: existing.clientId,
      clientSecret: null,
      redirectURI: terminalClient.redirectURI,
      reused: true,
    };
  }

  const client = await auth.api.adminCreateOAuthClient({
    headers,
    body: {
      client_name: terminalClient.name,
      redirect_uris: [terminalClient.redirectURI],
      token_endpoint_auth_method: "client_secret_basic",
      application_type: "web",
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
      scope: [
        "openid",
        "profile",
        "email",
        "offline_access",
        "linkptt:access",
      ].join(" "),
      resources: [linkpttResource],
      require_pkce: true,
    },
  });

  return {
    clientId: client.client_id,
    clientSecret: client.client_secret ?? null,
    redirectURI: terminalClient.redirectURI,
    reused: false,
  };
});

export const createLinkPTTMobileOAuthClient = createServerFn({
  method: "POST",
}).handler(async () => {
  const { headers } = await requireIdentityAdmin();

  const linkpttResource = env.LINKPTT_RESOURCE;

  const [existing] = await db
    .select({
      clientId: oauthClient.clientId,
      disabled: oauthClient.disabled,
      applicationType: oauthClient.applicationType,
      tokenEndpointAuthMethod: oauthClient.tokenEndpointAuthMethod,
      redirectUris: oauthClient.redirectUris,
      grantTypes: oauthClient.grantTypes,
      scopes: oauthClient.scopes,
    })
    .from(oauthClient)
    .where(eq(oauthClient.name, mobileClient.name))
    .limit(1);

  if (existing) {
    if (existing.disabled) {
      throw new Error("O cliente LinkPTT Mobile está desabilitado.");
    }

    const registeredResources = await db
      .select({
        resourceId: oauthClientResource.resourceId,
      })
      .from(oauthClientResource)
      .where(eq(oauthClientResource.clientId, existing.clientId));

    const validClient =
      existing.applicationType === "native" &&
      existing.tokenEndpointAuthMethod === "none" &&
      existing.redirectUris.includes(mobileClient.redirectURI) &&
      [DEVICE_CODE_GRANT_TYPE, "refresh_token"].every((grant) =>
        existing.grantTypes?.includes(grant),
      ) &&
      mobileScopes.every((scope) => existing.scopes?.includes(scope)) &&
      registeredResources.some(
        (resource) => resource.resourceId === linkpttResource,
      );

    if (!validClient) {
      throw new Error(
        "Já existe um cliente LinkPTT Mobile com configuração diferente.",
      );
    }

    return {
      clientId: existing.clientId,
      reused: true,
    };
  }

  const client = await auth.api.adminCreateOAuthClient({
    headers,
    body: {
      client_name: mobileClient.name,
      redirect_uris: [mobileClient.redirectURI],
      token_endpoint_auth_method: "none",
      application_type: "native",
      grant_types: [DEVICE_CODE_GRANT_TYPE, "refresh_token"],
      scope: mobileScopes.join(" "),
      resources: [linkpttResource],
    },
  });

  return {
    clientId: client.client_id,
    reused: false,
  };
});

export const createFieldlinkWebOAuthClient = createServerFn({
  method: "POST",
}).handler(async () => {
  const { headers } = await requireIdentityAdmin();

  const fieldlinkResource = env.FIELDLINK_RESOURCE;

  const [existing] = await db
    .select({
      clientId: oauthClient.clientId,
      disabled: oauthClient.disabled,
      applicationType: oauthClient.applicationType,
      tokenEndpointAuthMethod: oauthClient.tokenEndpointAuthMethod,
      redirectUris: oauthClient.redirectUris,
      grantTypes: oauthClient.grantTypes,
      responseTypes: oauthClient.responseTypes,
      scopes: oauthClient.scopes,
      requirePKCE: oauthClient.requirePKCE,
    })
    .from(oauthClient)
    .where(eq(oauthClient.name, fieldlinkWebClient.name))
    .limit(1);

  if (existing) {
    if (existing.disabled) {
      throw new Error("O cliente Fieldlink Web está desabilitado");
    }

    const registeredResources = await db
      .select({ resourceId: oauthClientResource.resourceId })
      .from(oauthClientResource)
      .where(eq(oauthClientResource.clientId, existing.clientId));

    const validClient =
      existing.applicationType === "web" &&
      existing.tokenEndpointAuthMethod === "client_secret_basic" &&
      existing.requirePKCE === true &&
      hasExactValues(existing.redirectUris, fieldlinkWebClient.redirectURIs) &&
      hasExactValues(existing.grantTypes, fieldlinkWebClient.grantTypes) &&
      hasExactValues(existing.responseTypes, ["code"]) &&
      hasExactValues(existing.scopes, fieldlinkWebClient.scopes) &&
      registeredResources.length === 1 &&
      registeredResources[0]?.resourceId === fieldlinkResource;

    if (!validClient) {
      throw new Error(
        "Já existe um cliente fieldlink web com configuração diferente.",
      );
    }

    return {
      clientId: existing.clientId,
      clientSecret: null,
      requirectURIs: fieldlinkWebClient.redirectURIs,
      reused: true,
    };
  }

  const client = await auth.api.adminCreateOAuthClient({
    headers,
    body: {
      client_name: fieldlinkWebClient.name,
      redirect_uris: fieldlinkWebClient.redirectURIs,
      token_endpoint_auth_method: "client_secret_basic",
      application_type: "web",
      grant_types: fieldlinkWebClient.grantTypes,
      response_types: ["code"],
      scope: fieldlinkWebClient.scopes.join(" "),
      resources: [fieldlinkResource],
      require_pkce: true,
    },
  });

  return {
    clientId: client.client_id,
    clientSecret: client.client_secret ?? null,
    redirectURIs: fieldlinkWebClient.redirectURIs,
    reused: false,
  };
});
