import express, { type ErrorRequestHandler } from "express";
import { protectApi } from "./middleware/security.js";
import { prisma } from "./db.js";
import { assignmentsRouter } from "./routes/assignments.js";
import { requireAuth, resolveAuthenticatedUser, resolveAuthenticatedUserId } from "./middleware/auth.js";
import { authRouter } from "./routes/auth.js";
import { conversationsRouter } from "./routes/conversations.js";
import { createPrepRouter } from "./routes/prep.js";
import { examsRouter } from "./routes/exams.js";
import { createSchoolStructureRouter } from "./routes/school-structure.js";
import { createLearningRemindersRouter } from "./routes/learning-reminders.js";
import { LearningReminderPreferencesService } from "./services/learning-reminders.js";
import { learningReminderPreferenceStore } from "./stores/learning-reminders.js";
import { notificationsRouter } from "./routes/notifications.js";
import { createParentLinksRouter, type ParentLinksOptions } from "./routes/parent-links.js";
import { healthRouter } from "./routes/health.js";

type AppOptions =
  | ParentLinksOptions
  | { parentLinksOptions?: ParentLinksOptions; resolveAuthenticatedUser?: typeof resolveAuthenticatedUser };

export function createApp(options: AppOptions = {}) {
  const app = express();
  const resolveUser =
    "resolveAuthenticatedUser" in options
      ? (options.resolveAuthenticatedUser ?? resolveAuthenticatedUser)
      : resolveAuthenticatedUser;
  const parentLinksOptions: ParentLinksOptions | undefined =
    "parentLinksOptions" in options ? options.parentLinksOptions : "prisma" in options ? options : undefined;
  const resolveUserId = async (request: express.Request) => (await resolveUser(request))?.userId ?? null;

  protectApi(app);
  app.use(express.json({ limit: "32kb" }));
  app.use("/api/health", healthRouter);
  app.use("/api/auth", authRouter);
  app.use("/api/messages/conversations", requireAuth(resolveUser), conversationsRouter);
  app.use("/api/prep", requireAuth(resolveUser), createPrepRouter(prisma));
  app.use("/api/assignments", requireAuth(resolveUser), assignmentsRouter);
  app.use("/api/notifications", requireAuth(resolveUser), notificationsRouter);
  app.use("/api/exams", requireAuth(resolveUser), examsRouter);
  app.use(
    "/api/parent-reminders",
    createLearningRemindersRouter({
      service: new LearningReminderPreferencesService(learningReminderPreferenceStore),
      resolveSession: resolveUser,
    }),
  );
  app.use(
    "/api/parent-links",
    createParentLinksRouter(
      parentLinksOptions ?? {
        prisma,
        resolveUserId: "resolveAuthenticatedUser" in options ? resolveUserId : resolveAuthenticatedUserId,
      },
    ),
  );
  app.use("/api", createSchoolStructureRouter(resolveUser));
  app.use("/api", (_request, response) => {
    response.status(404).json({ message: "API route not found" });
  });

  const handleError: ErrorRequestHandler = (error: unknown, request, response, _next) => {
    const status =
      typeof error === "object" &&
      error !== null &&
      "status" in error &&
      typeof error.status === "number" &&
      error.status >= 400 &&
      error.status < 500
        ? error.status
        : 500;

    if (status >= 500) {
      // Preserve request tracing without logging Prisma arguments, messages, or pasted material.
      const schoolRead = ["/api/classes", "/api/students", "/api/subjects"].includes(request.path);
      const message = schoolRead && error instanceof Error && error.name === "Error"
        ? error.message.replace(/(postgres(?:ql)?:\/\/)[^@\s]+@/gi, "$1[redacted]@")
        : "Internal server error";
      console.error("Unhandled API request error", {
        method: request.method,
        path: schoolRead ? request.path : request.route?.path ?? "/api",
        requestId: request.get("x-vercel-id"),
        errorName: error instanceof Error ? error.name : "UnknownError",
        errorMessage: message,
      });
    }
    response.status(status).json({ message: status < 500 ? "Invalid request" : "Internal server error" });
  };

  app.use(handleError);
  return app;
}

export const app = createApp();
