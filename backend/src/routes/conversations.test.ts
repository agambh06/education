import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { createApp } from "../app.js";
import { conversationsService } from "../services/conversations.js";

const app = createApp({ resolveAuthenticatedUser: async () => ({ userId: "me", role: "PARENT" }) });
const listPath = "/api/messages/conversations";
const path = `${listPath}/chat/messages`;
const message = {
  id: "m1",
  senderId: "me",
  sender: { id: "me", firstName: "Test", lastName: "Parent" },
  conversationId: "chat",
  readAt: null,
  body: "שלום",
  createdAt: new Date("2026-11-20T19:00:00Z"),
};

describe("conversation API", () => {
  it("requires authentication for every operation", async () => {
    const anonymous = createApp({ resolveAuthenticatedUser: async () => null });
    await request(anonymous).get(listPath).expect(401);
    await request(anonymous).get(path).expect(401);
    await request(anonymous).post(path).send({ body: "hello" }).expect(401);
  });

  it("scopes lists and thread reads to the server principal and serializes timestamps", async () => {
    const list = vi.spyOn(conversationsService, "list").mockResolvedValue([]);
    const messages = vi.spyOn(conversationsService, "messages").mockResolvedValue([message]);
    await request(app).get(listPath).query({ userId: "other" }).expect(200, []);
    expect(list).toHaveBeenCalledWith("me");
    await request(app)
      .get(path)
      .query({ userId: "other" })
      .expect(200, [{ ...message, createdAt: message.createdAt.toISOString() }]);
    expect(messages).toHaveBeenCalledWith("me", "chat");
  });

  it("trims the text and sends as the signed-in user", async () => {
    const send = vi.spyOn(conversationsService, "send").mockResolvedValue(message);
    const result = await request(app).post(path).send({ body: " שלום " }).expect(201);
    expect(result.body).toMatchObject({ body: message.body, senderId: "me" });
    expect(send).toHaveBeenCalledWith("me", "chat", message.body);
  });

  it.each([{}, { body: 3 }, { body: " " }, { body: "x".repeat(5001) }, { body: "hello", senderId: "other" }])(
    "rejects invalid text or a supplied sender before writing",
    async (input) => {
      const send = vi.spyOn(conversationsService, "send");
      await request(app).post(path).send(input).expect(400);
      expect(send).not.toHaveBeenCalled();
    },
  );

  it("does not distinguish non-membership from a missing thread", async () => {
    vi.spyOn(conversationsService, "messages").mockResolvedValue(null);
    vi.spyOn(conversationsService, "send").mockResolvedValue(null);
    const denied = await request(app).get(path).expect(404);
    await request(app).post(path).send({ body: "hello" }).expect(404, denied.body);
  });

  it("does not leak database errors", async () => {
    vi.spyOn(conversationsService, "list").mockRejectedValue(new Error("private details"));
    await request(app).get(listPath).expect(500, { message: "Internal server error" });
  });
});
