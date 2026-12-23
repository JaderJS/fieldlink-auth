import z from "zod";

const env = z
  .object({
    LINKPTT_RESOURCE: z.url(),
    FIELDLINK_RESOURCE: z.url(),

    NODE_ENV: z
      .enum(["development", "production"])
      .transform((arg) => arg.toUpperCase())
      .default("PRODUCTION"),
    IDENTITY_ADMIN_USER_IDS: z.string().nullish(),
    BETTER_AUTH_URL: z.url(),
    BETTER_AUTH_SECRET: z.string().min(12),
    DATABASE_URL: z.url().startsWith("postgres"),
  })
  .parse(process.env);

export { env };
