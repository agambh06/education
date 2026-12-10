import { afterEach, describe, expect, it, vi } from "vitest";
import { envSchema } from "./env.js";

describe("environment validation", () => {
  const databaseUrl = "postgresql://test:test@localhost:5432/education_web_test";

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("allows the demo API to run without a database URL", () => {
    expect(envSchema.parse({})).toEqual({
      NODE_ENV: "development",
      PORT: 4000,
      CORS_ORIGIN: "http://localhost:5173",
      AUTH_COOKIE_SAME_SITE: "lax",
    });
  });

  it("defaults CORS to the deployed frontend in a production environment", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("CORS_ORIGIN", undefined);
    vi.resetModules();
    const { envSchema: productionSchema } = await import("./env.js");

    expect(productionSchema.parse({ NODE_ENV: "production" }).CORS_ORIGIN).toBe("https://education-8mju.vercel.app");
  });

  it("accepts a database URL and fills development defaults", () => {
    expect(envSchema.parse({ DATABASE_URL: databaseUrl })).toEqual({
      NODE_ENV: "development",
      PORT: 4000,
      DATABASE_URL: databaseUrl,
      CORS_ORIGIN: "http://localhost:5173",
      AUTH_COOKIE_SAME_SITE: "lax",
    });
  });

  it("normalizes a trailing slash from the CORS origin", () => {
    expect(envSchema.parse({ CORS_ORIGIN: "https://school.example/" }).CORS_ORIGIN).toBe("https://school.example");
  });

  it("coerces a configured port while preserving explicit environment values", () => {
    expect(
      envSchema.parse({
        NODE_ENV: "production",
        PORT: "4500",
        DATABASE_URL: databaseUrl,
        CORS_ORIGIN: "https://school.example",
      }),
    ).toEqual({
      NODE_ENV: "production",
      PORT: 4500,
      DATABASE_URL: databaseUrl,
      CORS_ORIGIN: "https://school.example",
      AUTH_COOKIE_SAME_SITE: "lax",
    });
  });

  it.each([
    { DATABASE_URL: "not-a-url" },
    { DATABASE_URL: databaseUrl, NODE_ENV: "staging" },
    { DATABASE_URL: databaseUrl, PORT: "0" },
    { DATABASE_URL: databaseUrl, PORT: "1.5" },
    { DATABASE_URL: databaseUrl, PORT: "invalid" },
    { DATABASE_URL: databaseUrl, CORS_ORIGIN: "invalid" },
    { NODE_ENV: "production", CORS_ORIGIN: "http://school.example" },
    { CORS_ORIGIN: "https://user:password@school.example" },
    { CORS_ORIGIN: "https://school.example/path" },
    { CORS_ORIGIN: "https://school.example?query" },
    { CORS_ORIGIN: "file:///home" },
    { CORS_ORIGIN: "*" },
  ])("rejects invalid configuration: %j", (configuration) => {
    expect(envSchema.safeParse(configuration).success).toBe(false);
  });
});
