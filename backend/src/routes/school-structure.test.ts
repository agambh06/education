import { createHash, scryptSync } from "node:crypto";
import type { Express } from "express";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

const prismaMock = vi.hoisted(() => ({
  student: { findMany: vi.fn() },
  parentStudent: { findMany: vi.fn() },
  class: { findMany: vi.fn() },
  user: { findUnique: vi.fn() },
  session: { create: vi.fn(), findUnique: vi.fn() },
}));
vi.mock("../db.js", () => ({ prisma: prismaMock }));

const loginPassword = "correct horse battery staple";
const salt = Buffer.from("00112233445566778899aabbccddeeff", "hex");
const passwordHash = `${salt.toString("hex")}:${scryptSync(loginPassword, salt, 64).toString("hex")}`;

describe("school structure routes", () => {
  let app: Express;

  beforeEach(async () => {
    vi.resetModules();
    prismaMock.student.findMany
      .mockReset()
      .mockResolvedValue([{ id: "student-1", firstName: "Noa", lastName: "Cohen", classId: "class-1" }]);
    prismaMock.parentStudent.findMany.mockReset().mockResolvedValue([]);
    prismaMock.class.findMany.mockReset().mockResolvedValue([]);
    prismaMock.user.findUnique.mockReset().mockResolvedValue({
      id: "parent-user",
      email: "parent@example.com",
      firstName: "Dana",
      lastName: "Levi",
      role: "PARENT",
      passwordHash,
    });
    prismaMock.session.create.mockReset().mockResolvedValue({ id: "session-1" });
    prismaMock.session.findUnique.mockReset().mockResolvedValue({
      id: "session-1",
      userId: "parent-user",
      expiresAt: new Date(Date.now() + 60_000),
      user: { role: "PARENT", studentProfile: null },
    });
    const { createApp } = await import("../app.js");
    app = createApp({
      resolveAuthenticatedUser: async () => ({ userId: "student-user", role: "STUDENT", studentId: "student-1" }),
    });
  });

  it("authenticates school structure reads and returns the requester's scoped data", async () => {
    await request(app)
      .get("/api/students")
      .expect("Cache-Control", "private, no-store")
      .expect(200, [{ id: "student-1", firstName: "Noa", lastName: "Cohen", classId: "class-1" }]);

    expect(prismaMock.student.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: { in: ["student-1"] } } }),
    );
  });

  it("keeps the real login session cookie valid for both student and class reads", async () => {
    prismaMock.student.findMany.mockResolvedValue([]);
    const { createApp } = await import("../app.js");
    const authenticatedApp = createApp();
    const login = await request(authenticatedApp)
      .post("/api/auth/login")
      .send({ email: " PARENT@Example.com ", password: loginPassword })
      .expect(200);
    const cookie = login.headers["set-cookie"];
    expect(cookie).toBeDefined();
    expect(login.body.user).toMatchObject({ id: "parent-user", role: "PARENT" });

    const sessionToken = cookie?.[0]?.match(/education_session=([^;]+)/)?.[1];
    expect(sessionToken).toBeDefined();
    const studentsRequest = request(authenticatedApp)
      .get("/api/students")
      .set("Cookie", cookie ?? []);
    const classesRequest = request(authenticatedApp)
      .get("/api/classes")
      .set("Cookie", cookie ?? []);
    const [students, classes] = await Promise.all([studentsRequest, classesRequest]);

    expect(students.status).toBe(200);
    expect(students.headers["cache-control"]).toBe("private, no-store");
    expect(students.body).toEqual([]);
    expect(classes.status).toBe(200);
    expect(classes.headers["cache-control"]).toBe("private, no-store");
    expect(classes.body).toEqual([]);
    expect(prismaMock.parentStudent.findMany).toHaveBeenCalledWith({
      where: { parentId: "parent-user", status: "VERIFIED" },
      select: { studentId: true },
    });
    expect(prismaMock.session.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tokenHash: createHash("sha256")
            .update(sessionToken ?? "")
            .digest("hex"),
        },
      }),
    );
  });

  it("logs server failures with the request path and request id without changing the public error", async () => {
    prismaMock.class.findMany.mockRejectedValue(new Error("database relation unavailable"));
    const logger = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const { createApp } = await import("../app.js");
    const appWithParent = createApp({
      resolveAuthenticatedUser: async () => ({ userId: "parent-user", role: "PARENT" }),
    });

    await request(appWithParent)
      .get("/api/classes")
      .set("x-vercel-id", "iad1::test-request")
      .expect(500, { message: "Internal server error" });

    expect(logger).toHaveBeenCalledWith("Unhandled API request error", {
      method: "GET",
      path: "/api/classes",
      requestId: "iad1::test-request",
      errorName: "Error",
      errorMessage: "database relation unavailable",
    });
    logger.mockRestore();
  });

  it("rejects unauthenticated school structure reads", async () => {
    const { createApp } = await import("../app.js");
    const unauthenticatedApp = createApp({ resolveAuthenticatedUser: async () => null });

    await request(unauthenticatedApp).get("/api/students").expect(401, { message: "Authentication required" });
    expect(prismaMock.student.findMany).not.toHaveBeenCalled();
  });

  it.each([
    ["/api/students", { classId: " " }],
    ["/api/classes", { schoolYearId: ["one", "two"] }],
    ["/api/subjects", { userId: "another-account" }],
  ])("rejects malformed filters for %s before touching data", async (url, query) => {
    const result = await request(app).get(url).query(query).expect(400);
    expect(result.body.error.code).toBe("INVALID_QUERY");
    expect(prismaMock.student.findMany).not.toHaveBeenCalled();
    expect(prismaMock.class.findMany).not.toHaveBeenCalled();
  });

  it("keeps unknown API paths as 404 responses without running school structure auth", async () => {
    const resolveAuthenticatedUser = vi.fn(async () => null);
    const { createApp } = await import("../app.js");
    const appWithoutUser = createApp({ resolveAuthenticatedUser });

    await request(appWithoutUser).get("/api/missing").expect(404, { message: "API route not found" });
    expect(resolveAuthenticatedUser).not.toHaveBeenCalled();
  });
});
