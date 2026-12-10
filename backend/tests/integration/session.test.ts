import { createHash, randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import request from "supertest";
import { afterAll, beforeAll, expect, inject, it, vi } from "vitest";

const prisma = new PrismaClient({ datasourceUrl: inject("testDatabaseUrl") });
let createApp: typeof import("../../src/app.js").createApp;

beforeAll(async () => {
  vi.doMock("../../src/db.js", () => ({ prisma }));
  ({ createApp } = await import("../../src/app.js"));
});

afterAll(async () => {
  vi.doUnmock("../../src/db.js");
  await prisma.$disconnect();
});

it("restores private practice after sign-in, revokes on logout and handles concurrent expiry", async () => {
  const app = createApp();
  const browser = request.agent(app);
  const login = { email: `${randomUUID()}@session.example.test`, password: "synthetic-study-pass" };
  const signup = await browser.post("/api/auth/register").send({
    ...login, firstName: "Demo", lastName: "Student", role: "STUDENT",
  }).expect(201);
  expect(signup.body.user).not.toHaveProperty("passwordHash");
  const profile = await prisma.student.findUniqueOrThrow({ where: { userId: signup.body.user.id } });
  expect(profile.classId).toBeNull();
  const cookie = signup.headers["set-cookie"][0].split(";")[0];
  const tokenHash = createHash("sha256").update(cookie.slice(cookie.indexOf("=") + 1)).digest("hex");
  expect(await prisma.session.findUnique({ where: { tokenHash } })).toMatchObject({ userId: profile.userId });
  const exam = { title: "תרגול", subject: "חשבון", date: "2099-01-05", topics: ["שברים"] };
  const created = await browser.post("/api/prep/exams").send(exam).expect(201);
  const session = await browser.post(`/api/prep/exams/${created.body.id}/sessions`).send({}).expect(201);
  await browser.post(`/api/prep/sessions/${session.body.id}/attempts`)
    .send({ questionId: session.body.questions[0].id, answerIndex: 1 }).expect(200);
  await browser.post("/api/auth/logout").expect("Set-Cookie", /Max-Age=0/).expect(204);
  await request(app).get("/api/prep/exams").set("Cookie", cookie).expect(401);
  await browser.post("/api/auth/login").send({ ...login, password: "incorrect" }).expect(401);
  const fresh = request.agent(createApp());
  await fresh.post("/api/auth/login").send(login).expect(200);
  await fresh.get("/api/auth/me").expect(200, signup.body);
  const restored = await fresh.get("/api/prep/exams").expect(200);
  expect(restored.body[0].topics[0]).toMatchObject({ attempted: 1, correct: 1 });
  await prisma.session.updateMany({ where: { userId: signup.body.user.id }, data: { expiresAt: new Date(0) } });
  await Promise.all([fresh.get("/api/auth/me").expect(401), fresh.get("/api/prep/exams").expect(401)]);
  expect(await prisma.session.count({ where: { userId: signup.body.user.id } })).toBe(0);
});

it("denies parent access and prevents unauthenticated notification reads", async () => {
  const browser = request.agent(createApp());
  await browser.get("/api/notifications").expect(401);
  await browser.post("/api/auth/register").send({
    email: `${randomUUID()}@session.example.test`, password: "synthetic-parent", firstName: "Demo", lastName: "Parent",
  }).expect(201);
  await browser.get("/api/prep/exams").expect(403);
  const notifications = await browser.get("/api/notifications").expect(200);
  expect(notifications.body).toEqual([expect.objectContaining({ type: "ASSIGNMENT", readAt: null })]);
});
