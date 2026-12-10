import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { createApp } from "../app.js";
import { env } from "../config/env.js";

describe("API safeguards", () => {
  it("sets secure defaults and allows a credentialed preflight from the configured UI", async () => {
    const app = createApp();
    await request(app).get("/api/health")
      .expect("X-Content-Type-Options", "nosniff")
      .expect("Referrer-Policy", "no-referrer")
      .expect("Content-Security-Policy", /default-src/)
      .expect("Cache-Control", /no-store/)
      .expect((response) => expect(response.headers).not.toHaveProperty("x-powered-by"));
    await request(app).options("/api/prep/exams")
      .set("Origin", env.CORS_ORIGIN).set("Access-Control-Request-Method", "POST")
      .expect("Access-Control-Allow-Origin", env.CORS_ORIGIN)
      .expect("Access-Control-Allow-Credentials", "true").expect(204);
  });

  it.each(["https://untrusted.example", "null", env.CORS_ORIGIN + ".example"])(
    "blocks requests from %s before processing identity or data", async (origin) => {
      const resolveAuthenticatedUser = vi.fn(async () => null);
      const app = createApp({ resolveAuthenticatedUser });
      const result = await request(app).post("/api/prep/exams").set("Origin", origin).send({}).expect(403);
      expect(result.headers).not.toHaveProperty("access-control-allow-origin");
      expect(resolveAuthenticatedUser).not.toHaveBeenCalled();
    },
  );

  it("rejects oversized and malformed JSON safely before authentication", async () => {
    const app = createApp();
    await request(app).post("/api/auth/login").send({ password: "x".repeat(32768) }).expect(413, { message: "Invalid request" });
    await request(app).post("/api/auth/login").type("json").send('{"private":').expect(400, { message: "Invalid request" });
    await request(app).put("/api/prep/topics/t/source").send({ text: "א".repeat(5000) }).expect(401);
  });

  it("shares the sign-in and sign-up budget but keeps session recovery available", async () => {
    const app = createApp();
    for (let i = 0; i < 10; i++) {
      await request(app).post(i % 2 ? "/api/auth/login" : "/api/auth/register").send({}).expect(400);
    }
    await request(app).post("/api/auth/login").send({}).expect("Retry-After", /^\d+$/).expect(429);
    await request(app).get("/api/auth/me").expect(401);
    await request(app).get("/api/health").expect(200);
  });

  it("enforces a public request budget per client", async () => {
    const app = createApp();
    const first = await request(app).get("/api/health").expect(200);
    expect(first.headers.ratelimit).toMatch(/limit=180, remaining=179/);
    for (let i = 1; i < 180; i++) await request(app).get("/api/health").expect(200);
    await request(app).get("/api/health").expect(429).expect("Retry-After", /^\d+$/);
  }, 20_000);
});
