import { oauthProviderClient } from "@better-auth/oauth-provider/client";
import { createClientOnlyFn } from "@tanstack/react-start";
import { createAuthClient } from "better-auth/react";

export const authClient = createAuthClient({
  plugins: [oauthProviderClient()],
});

export const getAuthClient = createClientOnlyFn(async () => {
  const { authClient } = await import("./auth.client");

  return authClient;
});
