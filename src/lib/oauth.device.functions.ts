import { DEVICE_CODE_GRANT_TYPE } from "@better-auth/oauth-provider";
import { createServerFn } from "@tanstack/react-start";
import { eq } from "drizzle-orm";

import { env } from "#/config";
import { db } from "#/db";
import { oauthClient, oauthClientResource } from "#/db/auth-schema";

const mobileScopes = [
  "openid",
  "profile",
  "email",
  "offline_access",
  "linkptt:access",
];

export const getRecognizedDeviceClient = createServerFn({
  method: "GET",
})
  .validator((input: unknown): { clientId: string } => {
    if (
      typeof input !== "object" ||
      input === null ||
      !("clientId" in input) ||
      typeof input.clientId !== "string" ||
      input.clientId.length === 0 ||
      input.clientId.length > 256
    ) {
      throw new Error("Invalid OAuth client identifier");
    }

    return { clientId: input.clientId };
  })
  .handler(async ({ data }) => {
    const [client] = await db
      .select({
        name: oauthClient.name,
        disabled: oauthClient.disabled,
        applicationType: oauthClient.applicationType,
        tokenEndpointAuthMethod: oauthClient.tokenEndpointAuthMethod,
        grantTypes: oauthClient.grantTypes,
        scopes: oauthClient.scopes,
      })
      .from(oauthClient)
      .where(eq(oauthClient.clientId, data.clientId))
      .limit(1);

    if (
      !client ||
      client.disabled ||
      client.name !== "LinkPTT Mobile" ||
      client.applicationType !== "native" ||
      client.tokenEndpointAuthMethod !== "none" ||
      !client.grantTypes?.includes(DEVICE_CODE_GRANT_TYPE) ||
      !client.grantTypes?.includes("refresh_token") ||
      !mobileScopes.every((scope) => client.scopes?.includes(scope))
    ) {
      return null;
    }

    const resources = await db
      .select({
        resourceId: oauthClientResource.resourceId,
      })
      .from(oauthClientResource)
      .where(eq(oauthClientResource.clientId, data.clientId));

    if (
      !resources.some(
        (resource) => resource.resourceId === env.LINKPTT_RESOURCE,
      )
    ) {
      return null;
    }

    return {
      name: "LinkPTT Mobile",
    };
  });
