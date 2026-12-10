import { randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import express from "express";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, inject, it } from "vitest";
import type { AuthenticatedPrincipal } from "../../src/auth/authorization.js";
import { requireAuth } from "../../src/middleware/auth.js";
import { createPrepRouter } from "../../src/routes/prep.js";
import type { PrepExam, PrepSession } from "../../src/types/exam-prep.js";

const datasourceUrl = inject("testDatabaseUrl");
const prisma = new PrismaClient({ datasourceUrl });
const names = { firstName: "Synthetic", lastName: "Learner" };
const examInput = { title: "תרגול", date: "2099-04-15", subject: "מתמטיקה", topics: ["שברים", "משוואות"] };
let owner: AuthenticatedPrincipal;
let other: AuthenticatedPrincipal;
let parent: AuthenticatedPrincipal;

async function student(): Promise<AuthenticatedPrincipal> {
  const user = await prisma.user.create({
    data: {
      ...names,
      email: `${randomUUID()}@exam.example.test`,
      role: "STUDENT",
      studentProfile: { create: names },
    },
    include: { studentProfile: true },
  });
  if (!user.studentProfile || user.studentProfile.classId !== null) throw new Error("Expected independent student");
  return { userId: user.id, studentId: user.studentProfile.id, role: user.role };
}

function api(principal: AuthenticatedPrincipal, db = prisma) {
  const app = express();
  app.use(
    express.json(),
    requireAuth(async () => principal),
    createPrepRouter(db),
  );
  return request(app);
}

beforeAll(async () => {
  [owner, other] = await Promise.all([student(), student()]);
  const account = await prisma.user.create({
    data: { ...names, email: `${randomUUID()}@exam.example.test`, role: "PARENT" },
  });
  parent = { userId: account.id, role: account.role };
  if (!owner.studentId) throw new Error("Missing own student profile");
  await prisma.parentStudent.create({
    data: {
      parentId: parent.userId,
      studentId: owner.studentId,
      status: "VERIFIED",
      verifiedAt: new Date(),
      verifiedById: owner.userId,
      examsShared: true,
      activityShared: true,
    },
  });
});

beforeEach(async () => {
  await prisma.exam.deleteMany({ where: { student: { userId: owner.userId } } });
});

afterAll(async () => {
  try {
    const userIds = [owner, other, parent].filter(Boolean).map((value) => value.userId);
    await prisma.exam.deleteMany({ where: { student: { userId: { in: userIds } } } });
    await prisma.student.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
  } finally {
    await prisma.$disconnect();
  }
});

describe("independent practice with real PostgreSQL storage", () => {
  it("persists attempts over restarts, counts unanswered items correctly, and retains both sessions", async () => {
    const client = api(owner);
    const exam: PrepExam = (await client.post("/exams").send(examInput).expect(201)).body;
    expect(exam).toMatchObject({
      subject: examInput.subject,
      date: examInput.date,
      history: [],
      topics: examInput.topics.map((name) => ({ name, attempted: 0, correct: 0, lastPracticedAt: null })),
    });
    const url = `/exams/${exam.id}/sessions`;
    const first: PrepSession = (await client.post(url).send({}).expect(201)).body;
    expect(first.questions).toHaveLength(1);
    expect(first.questions[0]).not.toHaveProperty("correctIndex");
    expect(first.questions[0]).not.toHaveProperty("explanation");
    const submit = `/sessions/${first.id}/attempts`;
    const incorrect = { questionId: first.questions[0].id, answerIndex: 0 };
    const [feedback, retry] = await Promise.all([
      client.post(submit).send(incorrect).expect(200),
      client.post(submit).send(incorrect).expect(200),
    ]);
    expect(feedback.body).toMatchObject({ correct: false, correctIndex: 1 });
    expect(retry.body).toEqual(feedback.body);
    await client
      .post(submit)
      .send({ ...incorrect, answerIndex: 1 })
      .expect(409);

    const sourcePath = `/topics/${exam.topics[1].id}/source`;
    const text = "משוואה מכילה שני אגפים";
    await client.put(sourcePath).send({ text }).expect(204);
    const second: PrepSession = (await client.post(url).send({}).expect(201)).body;
    expect(second.questions).toHaveLength(2);
    const secondPath = `/sessions/${second.id}/attempts`;
    await client.post(secondPath).send(incorrect).expect(404);
    await client.post(secondPath).send({ questionId: second.questions[0].id, answerIndex: 1 }).expect(200);

    const fresh = new PrismaClient({ datasourceUrl });
    try {
      const result = await api(owner, fresh).get("/exams").expect(200);
      expect(result.body).toMatchObject([
        {
          id: exam.id,
          topics: [
            { attempted: 2, correct: 1, lastPracticedAt: expect.any(String) },
            { text, attempted: 0, lastPracticedAt: null },
          ],
          history: [
            { id: second.id, total: 2, attempted: 1, correct: 1, completedAt: null },
            { id: first.id, total: 1, attempted: 1, correct: 0, completedAt: expect.any(String) },
          ],
        },
      ]);
    } finally {
      await fresh.$disconnect();
    }
    const sourceQuestion = second.questions[1];
    await client.post(secondPath).send({ questionId: sourceQuestion.id, answerIndex: 0 }).expect(200);
    const snapshot = await prisma.practiceQuestion.findUniqueOrThrow({ where: { id: sourceQuestion.id } });
    expect(snapshot.sourceId).toEqual(expect.any(String));
    await client.put(sourcePath).send({ text: "קטע חדש ושונה" }).expect(204);
    expect((await client.get("/exams")).body[0].topics[1].text).toBe("קטע חדש ושונה");
    await client.delete(sourcePath).expect(204);
    await client.delete(sourcePath).expect(204);
    expect(await prisma.learningSource.count({ where: { topicId: sourceQuestion.topicId } })).toBe(0);
    expect(
      await prisma.practiceQuestion.findUnique({ where: { id: sourceQuestion.id }, include: { attempt: true } }),
    ).toMatchObject({ sourceId: null, attempt: { answerIndex: 0 } });
    const updated = (await client.get("/exams").expect(200)).body[0];
    expect(updated.topics[1]).toMatchObject({ text: null, attempted: 1 });
    expect(updated.history[0]).toMatchObject({ attempted: 2, completedAt: expect.any(String) });
  });

  it("hides all records from another learner and denies even a verified parent with sharing enabled", async () => {
    const exam: PrepExam = (await api(owner).post("/exams").send(examInput).expect(201)).body;
    const start = `/exams/${exam.id}/sessions`;
    const session: PrepSession = (await api(owner).post(start).send({}).expect(201)).body;
    const material = `/topics/${exam.topics[0].id}/source`;
    const attempts = `/sessions/${session.id}/attempts`;
    await api(other).get(`/exams?studentId=${owner.studentId}`).expect(200, []);
    await api(parent).get("/exams").expect(403);
    for (const [actor, status] of [
      [other, 404],
      [parent, 403],
    ] as const) {
      const client = api(actor);
      await client.put(material).send({ text: "unauthorized change" }).expect(status);
      await client.delete(material).expect(status);
      await client.post(start).send({}).expect(status);
      await client.post(attempts).send({ questionId: session.questions[0].id, answerIndex: 1 }).expect(status);
    }
    const unchanged = (await api(owner).get("/exams")).body[0];
    expect(unchanged.topics[0]).toMatchObject({ text: null, attempted: 0 });
    expect(unchanged.history).toHaveLength(1);
  });

  it("does not create empty practice sessions or persist invalid inputs", async () => {
    const client = api(owner);
    await client
      .post("/exams")
      .send({ ...examInput, studentId: other.studentId })
      .expect(400);
    const exam: PrepExam = (
      await client
        .post("/exams")
        .send({ ...examInput, topics: ["מקורות"] })
        .expect(201)
    ).body;
    await client
      .put(`/topics/${exam.topics[0].id}/source`)
      .send({ text: "א".repeat(5001) })
      .expect(400);
    await client.post(`/exams/${exam.id}/sessions`).send({}).expect(422);
    await client.get("/exams").expect(200, [exam]);
  });
});
