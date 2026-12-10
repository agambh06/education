import { randomUUID } from "node:crypto";
import type { Prisma, PrismaClient } from "@prisma/client";
import type { NewPrepExam, PrepExam, PrepSession, PrepTopic } from "../types/exam-prep.js";
import { gradeAnswer, practiceQuestions } from "./practice-questions.js";

const topicFields = {
  orderBy: [{ position: "asc" }, { id: "asc" }],
  select: { id: true, name: true, source: { select: { id: true, text: true } } },
} satisfies Prisma.Exam$topicsArgs;

const examFields = {
  id: true,
  title: true,
  privateSubject: true,
  startsAt: true,
  topics: topicFields,
  studyPlans: {
    select: {
      sessions: {
        select: {
          id: true,
          startedAt: true,
          questions: {
            select: { topicId: true, attempt: { select: { correct: true, attemptedAt: true } } },
          },
        },
      },
    },
  },
} satisfies Prisma.ExamSelect;

type ExamRow = Prisma.ExamGetPayload<{ select: typeof examFields }>;

function toPrepExam(exam: ExamRow): PrepExam {
  if (!exam.privateSubject) throw new Error("Missing private subject");
  const topics = new Map<string, PrepTopic>();
  for (const { id, name, source } of exam.topics) {
    topics.set(id, { id, name, text: source?.text ?? null, attempted: 0, correct: 0, lastPracticedAt: null });
  }

  const history = exam.studyPlans
    .flatMap((plan) => plan.sessions)
    .sort((a, b) => b.startedAt.getTime() - a.startedAt.getTime())
    .map(({ id, startedAt, questions }) => {
      let correct = 0;
      let attempted = 0;
      let latest: string | null = null;
      for (const { topicId, attempt } of questions) {
        const topic = topics.get(topicId);
        if (!attempt || !topic) continue;
        attempted++;
        topic.attempted++;
        if (attempt.correct) {
          correct++;
          topic.correct++;
        }
        const at = attempt.attemptedAt.toISOString();
        if (!topic.lastPracticedAt || at > topic.lastPracticedAt) topic.lastPracticedAt = at;
        if (!latest || at > latest) latest = at;
      }
      return {
        id,
        startedAt: startedAt.toISOString(),
        completedAt: attempted === questions.length ? latest : null,
        total: questions.length,
        attempted,
        correct,
      };
    });

  return {
    id: exam.id,
    title: exam.title,
    subject: exam.privateSubject,
    date: exam.startsAt.toISOString().slice(0, 10),
    topics: [...topics.values()],
    history,
  };
}

export function createPrepService(prisma: PrismaClient, studentId: string, userId: string) {
  const ownedExam = { studentId, privateSubject: { not: null } };

  return {
    async listExams() {
      const rows = await prisma.exam.findMany({
        where: ownedExam,
        orderBy: [{ startsAt: "asc" }, { id: "asc" }],
        select: examFields,
      });
      return rows.map(toPrepExam);
    },

    async createExam(input: NewPrepExam) {
      const row = await prisma.exam.create({
        data: {
          studentId,
          title: input.title,
          privateSubject: input.subject,
          startsAt: new Date(input.date),
          topics: { create: input.topics.map((name, position) => ({ name, position })) },
          studyPlans: { create: { authorId: userId } },
        },
        select: examFields,
      });
      return toPrepExam(row);
    },

    async setSource(topicId: string, text: string | null) {
      return prisma.$transaction(async (tx) => {
        const topic = await tx.examTopic.findFirst({
          where: { id: topicId, exam: ownedExam },
          select: { id: true },
        });
        if (!topic) return false;
        // Replacing a source removes the old text and detaches old questions.
        // History retains their grades, never a copy of the pasted material.
        await tx.learningSource.deleteMany({ where: { topicId } });
        if (text !== null) await tx.learningSource.create({ data: { topicId, text } });
        return true;
      });
    },

    async startSession(examId: string): Promise<PrepSession | "no-questions" | null> {
      const plan = await prisma.studyPlan.findFirst({
        where: { examId, authorId: userId, exam: ownedExam },
        select: { id: true, exam: { select: { topics: topicFields } } },
      });
      if (!plan) return null;
      const { topics } = plan.exam;
      const templates = practiceQuestions(
        topics.map(({ id, name, source }) => ({ id, name, text: source?.text ?? null })),
      );
      if (!templates.length) return "no-questions";
      const questions = templates.map(({ topicId, prompt, options }) => ({
        id: randomUUID(),
        topicId,
        prompt,
        options,
      }));
      const session = await prisma.practiceSession.create({
        data: {
          studyPlanId: plan.id,
          questions: {
            create: templates.map(({ topicId, fromSource, correctIndex, explanation }, position) => ({
              id: questions[position].id,
              position,
              topicId,
              sourceId: fromSource ? topics.find((topic) => topic.id === topicId)?.source?.id : null,
              correctIndex,
              explanation,
            })),
          },
        },
        select: { id: true },
      });
      return { id: session.id, questions };
    },

    async answer(sessionId: string, questionId: string, answerIndex: number) {
      const question = await prisma.practiceQuestion.findFirst({
        where: { id: questionId, sessionId, session: { studyPlan: { authorId: userId, exam: ownedExam } } },
        select: { correctIndex: true, explanation: true },
      });
      if (!question) return null;
      const feedback = gradeAnswer(question, answerIndex);
      // A retry after a lost response must not inflate progress or change the first grade.
      const inserted = await prisma.practiceAttempt.createMany({
        data: [{ questionId, answerIndex, correct: feedback.correct }],
        skipDuplicates: true,
      });
      if (inserted.count === 1) return feedback;
      const attempt = await prisma.practiceAttempt.findUniqueOrThrow({
        where: { questionId },
        select: { answerIndex: true },
      });
      return attempt.answerIndex === answerIndex ? feedback : "already-answered";
    },
  };
}
