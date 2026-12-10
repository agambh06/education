import { randomUUID } from "node:crypto";
import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { createApp } from "../app.js";
import type { AuthenticatedPrincipal } from "../auth/authorization.js";
import { prisma } from "../db.js";
import { prepLimits, prepToday } from "../services/practice-questions.js";

const path = "/api/prep";
const identity: AuthenticatedPrincipal = { role: "STUDENT", userId: "account", studentId: "owner" };
const as = (principal: AuthenticatedPrincipal | null) =>
  request(createApp({ resolveAuthenticatedUser: async () => principal }));
const validExam = { title: "חזרה", subject: "מתמטיקה", date: prepToday(), topics: ["שברים"] };

describe("student exam preparation API boundary", () => {
  it("requires an authenticated student with their own student profile", async () => {
    await as(null).get(`${path}/exams`).expect(401);
    for (const role of ["PARENT", "TEACHER", "ADMIN", "STUDENT"] as const) {
      const client = as({ role, userId: "other" });
      await client.get(`${path}/exams`).expect(403);
      await client.post(`${path}/exams`).send(validExam).expect(403);
      await client.delete(`${path}/topics/topic/source`).expect(403);
      await client.post(`${path}/sessions/session/attempts`).send({}).expect(403);
    }
  });

  it.each([
    { title: " " },
    { title: "a".repeat(prepLimits.title + 1) },
    { subject: "a".repeat(prepLimits.subject + 1) },
    { subject: "\u0000" },
    { date: "2028-02-31" },
    { date: "2000-01-01" },
    { topics: [] },
    { topics: ["history", " History "] },
    { topics: [" "] },
    { topics: Array.from({ length: prepLimits.topics + 1 }, (_, i) => String(i)) },
    { studentId: "forged" },
    { classId: "forged" },
  ])("rejects an invalid or overposted exam %j", async (fields) => {
    await as(identity)
      .post(`${path}/exams`)
      .send({ ...validExam, ...fields })
      .expect(400);
  });

  it("rejects invalid material, forged grades, and attempts to delegate session ownership", async () => {
    const client = as(identity);
    for (const text of [" ", "\u0000", "א".repeat(prepLimits.text + 1)]) {
      await client
        .put(`${path}/topics/topic/source`)
        .send({ text })
        .expect(400, { message: "Invalid preparation data" });
    }
    for (const fields of [{ answerIndex: -1 }, { answerIndex: 3 }, { answerIndex: 0.5 }, { correct: true }]) {
      await client
        .post(`${path}/sessions/session/attempts`)
        .send({ questionId: randomUUID(), answerIndex: 1, ...fields })
        .expect(400);
    }
    await client.post(`${path}/exams/exam/sessions`).send({ studentId: "forged" }).expect(400);
  });

  it("filters by the authenticated profile and does not leak a database error", async () => {
    const find = vi.spyOn(prisma.exam, "findMany").mockRejectedValueOnce(new Error("private database detail"));
    await as(identity).get(`${path}/exams?studentId=other`).expect(500, { message: "Internal server error" });
    expect(find).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { studentId: "owner", privateSubject: { not: null } },
      }),
    );
  });
});
