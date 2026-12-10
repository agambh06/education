import type { PrismaClient } from "@prisma/client";
import { type Response, Router } from "express";
import { z } from "zod";
import { getPrincipal } from "../auth/authorization.js";
import { prepLimits, prepToday } from "../services/practice-questions.js";
import { createPrepService } from "../services/prep.js";

const textField = (max: number) =>
  z
    .string()
    .max(max)
    .trim()
    .min(1)
    .refine((text) => !text.includes("\0"));
const newExam = z
  .object({
    title: textField(prepLimits.title),
    subject: textField(prepLimits.subject),
    date: z
      .string()
      .date()
      .refine((date) => date >= prepToday()),
    topics: z
      .array(textField(prepLimits.topic))
      .min(1)
      .max(prepLimits.topics)
      .refine((topics) => new Set(topics.map((name) => name.toLowerCase())).size === topics.length),
  })
  .strict();
const source = z.object({ text: textField(prepLimits.text) }).strict();
const start = z.object({}).strict();
const answer = z.object({ questionId: z.string().uuid(), answerIndex: z.number().int().min(0).max(2) }).strict();

type PrepResponse = Response<unknown, { prep: ReturnType<typeof createPrepService> }>;
const invalid = (response: PrepResponse) => response.status(400).json({ message: "Invalid preparation data" });
const missing = (response: PrepResponse) => response.status(404).json({ message: "Preparation record not found" });

export function createPrepRouter(prisma: PrismaClient) {
  const router = Router();
  router.use((_request, response: PrepResponse, next) => {
    const principal = getPrincipal(response);
    if (principal?.role !== "STUDENT" || !principal.studentId) {
      return response.status(403).json({ message: "Student access required" });
    }
    response.locals.prep = createPrepService(prisma, principal.studentId, principal.userId);
    return next();
  });

  router.get("/exams", async (_request, response: PrepResponse) => {
    return response.json(await response.locals.prep.listExams());
  });

  router.post("/exams", async (request, response: PrepResponse) => {
    const parsed = newExam.safeParse(request.body);
    if (!parsed.success) return invalid(response);
    return response.status(201).json(await response.locals.prep.createExam(parsed.data));
  });

  router.put("/topics/:topicId/source", async (request, response: PrepResponse) => {
    const parsed = source.safeParse(request.body);
    if (!parsed.success) return invalid(response);
    const saved = await response.locals.prep.setSource(request.params.topicId, parsed.data.text);
    return saved ? response.sendStatus(204) : missing(response);
  });

  router.delete("/topics/:topicId/source", async (request, response: PrepResponse) => {
    const removed = await response.locals.prep.setSource(request.params.topicId, null);
    return removed ? response.sendStatus(204) : missing(response);
  });

  router.post("/exams/:examId/sessions", async (request, response: PrepResponse) => {
    if (!start.safeParse(request.body ?? {}).success) return invalid(response);
    const session = await response.locals.prep.startSession(request.params.examId);
    if (!session) return missing(response);
    if (session === "no-questions") return response.status(422).json({ message: "No eligible practice questions" });
    return response.status(201).json(session);
  });

  router.post("/sessions/:sessionId/attempts", async (request, response: PrepResponse) => {
    const parsed = answer.safeParse(request.body);
    if (!parsed.success) return invalid(response);
    const { questionId, answerIndex } = parsed.data;
    const feedback = await response.locals.prep.answer(request.params.sessionId, questionId, answerIndex);
    if (!feedback) return missing(response);
    if (feedback === "already-answered") return response.status(409).json({ message: "Question already answered" });
    return response.json(feedback);
  });

  return router;
}
