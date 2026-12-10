import "dotenv/config";
import { z } from "zod";

export const envSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    PORT: z.coerce.number().int().positive().default(4000),
    DATABASE_URL: z.string().url().optional(),
    CORS_ORIGIN: z
      .string()
      .url()
      .refine((value) => {
        const url = URL.parse(value);
        return url && ["http:", "https:"].includes(url.protocol) && url.origin === value.replace(/\/+$/, "");
      }, "Expected a single HTTP(S) origin without credentials, path, query, or fragment")
      .transform((origin) => new URL(origin).origin)
      .optional(),
    AUTH_COOKIE_SAME_SITE: z.enum(["lax", "none"]).default("lax"),
  })
  .refine(
    (config) => config.NODE_ENV !== "production" || !config.CORS_ORIGIN || config.CORS_ORIGIN.startsWith("https://"),
    {
      path: ["CORS_ORIGIN"],
      message: "Production requires an HTTPS origin",
    },
  )
  .transform((config) => ({
    ...config,
    CORS_ORIGIN:
      config.CORS_ORIGIN ??
      (config.NODE_ENV === "production" ? "https://education-8mju.vercel.app" : "http://localhost:5173"),
  }));

export const env = envSchema.parse(process.env);
