import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import {
  oauthDeviceAuthorization,
  oauthProvider,
} from "@better-auth/oauth-provider";
import { betterAuth } from "better-auth";
import { jwt } from "better-auth/plugins";
import { tanstackStartCookies } from "better-auth/tanstack-start";
import { env } from "#/config";
import { db } from "../db";
import { isIdentityAdmin } from "./identity.admin.server";

const secret = env.BETTER_AUTH_SECRET; //process.env.BETTER_AUTH_SECRET;
const baseURL = env.BETTER_AUTH_URL; //process.env.BETTER_AUTH_URL;
const linkpttResource = env.LINKPTT_RESOURCE; //process.env.LINKPTT_RESOURCE;
const fieldlinkResource = env.FIELDLINK_RESOURCE;

if (!linkpttResource) {
  throw new Error("LINKPTT_RESOURCE environment variable is required");
}

if (!secret || secret.length < 32) {
  throw new Error("BETTER_AUTH_SECRET must contain at least 32 characters");
}

if (!baseURL) {
  throw new Error("BETTER_AUTH_URL environment variable is required");
}

const trustedOrigins =
  process.env.NODE_ENV === "development"
    ? [baseURL, "http://localhost:3000"]
    : [baseURL];

const issuer = new URL("/api/auth", baseURL).toString();

export const auth = betterAuth({
  appName: "Fieldlink Identity",

  baseURL,
  secret,
  trustedOrigins,

  onAPIError: {
    errorURL: "/auth/error",
  },

  database: drizzleAdapter(db, {
    provider: "pg",
    schemaName: "auth",
  }),

  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    maxPasswordLength: 128,
  },
  disabledPaths: ["/token"],
  plugins: [
    jwt({
      jwt: {
        issuer,
      },
      disableSettingJwtHeader: true,
    }),
    oauthProvider({
      loginPage: "/sign-in",
      consentPage: "/consents",
      requireOpenId: true,
      scopes: [
        "openid",
        "profile",
        "email",
        "offline_access",
        "linkptt:access",
        "fieldlink:access",
      ],

      // allowInsecureRedirectUri: (url) =>
      //   env.NODE_ENV === "DEVELOPMENT" &&
      //   url.protocol === "http:" &&
      //   url.origin === "http://localhost:3000" &&
      //   url.pathname === "/auth/callback",
      allowInsecureRedirectUri: (url) =>
        url.protocol === "http:" &&
        url.origin === "http://localhost:3000" &&
        url.pathname === "/auth/callback" &&
        url.search === "" &&
        url.hash === "",

      resources: [
        linkpttResource,
        {
          identifier: fieldlinkResource,
          name: "Fieldlink API",
          allowedScopes: [
            "openid",
            "profile",
            "email",
            "offline_access",
            "fieldlink:access",
          ],
          accessTokenTtl: 300,
        },
      ],

      // Clientes serão cadastrados administrativamente.
      allowDynamicClientRegistration: false,
      allowUnauthenticatedClientRegistration: false,

      // Não habilitamos Client Credentials neste primeiro momento.
      grantTypes: ["authorization_code", "refresh_token"],

      clientPrivileges: ({ user }) => {
        if (!user) {
          return false;
        }
        return isIdentityAdmin(user.id);
      },
    }),
    oauthDeviceAuthorization({ verificationUri: "/device" }),
    tanstackStartCookies(),
  ],
});
