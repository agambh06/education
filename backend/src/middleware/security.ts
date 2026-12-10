import cors from "cors";
import type { Express } from "express";
import { rateLimit } from "express-rate-limit";
import helmet from "helmet";
import { env } from "../config/env.js";

function perMinute(limit: number) {
  return rateLimit({
    windowMs: 60_000,
    limit,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    message: { message: "Too many requests. Please try again later." },
  });
}

export function protectApi(app: Express) {
  // Vercel overwrites X-Forwarded-For. Direct deployments trust only the socket.
  if (process.env.VERCEL === "1") app.set("trust proxy", 1);
  app.use(helmet({ strictTransportSecurity: env.NODE_ENV === "production" }));
  app.use("/api", (_request, response, next) => {
    response.set("Cache-Control", "private, no-store");
    next();
  });
  app.use("/api", perMinute(180));
  // CORS alone only hides responses. Reject disallowed origins before cookie-backed writes.
  app.use("/api", (request, response, next) => {
    const origin = request.get("Origin");
    response.vary("Origin");
    if (origin !== undefined && origin !== env.CORS_ORIGIN) {
      return response.status(403).json({ message: "Origin not allowed" });
    }
    next();
  });
  app.use("/api", cors({ origin: env.CORS_ORIGIN, credentials: true }));
  app.use(["/api/auth/login", "/api/auth/register"], perMinute(10));
}
