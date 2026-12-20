import {
  oauthDeviceAuthorizationClient,
  oauthProviderClient,
} from "@better-auth/oauth-provider/client";
import { createClientOnlyFn } from "@tanstack/react-start";
import { createAuthClient } from "better-auth/react";

export const authClient = createAuthClient({
  plugins: [oauthProviderClient(), oauthDeviceAuthorizationClient()],
});

export const getAuthClient = createClientOnlyFn(() => authClient);
