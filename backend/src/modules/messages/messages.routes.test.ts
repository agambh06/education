import type { Express } from "express";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

const prismaMocks = vi.hoisted(() => ({ conversationMemberFindUnique: vi.fn() }));

vi.mock("../../db.js", () => ({
  prisma: { conversationMember: { findUnique: prismaMocks.conversationMemberFindUnique } },
}));

describe("messages API", () => {
  let app: Express;
  let messagesService: typeof import("./messages.service.js").messagesService;

  beforeEach(async () => {
    vi.resetModules();
    vi.clearAllMocks();
    const { createApp } = await import("../../app.js");
    app = createApp({ resolveAuthenticatedUser: async () => ({ userId: "current-user", role: "PARENT" }) });
    ({ messagesService } = await import("./messages.service.js"));
  });

  it("lists only the conversations returned for the authenticated user", async () => {
    const conversations = [{ id: "conversation-1", members: [], messages: [] }];
    vi.spyOn(messagesService, "listConversations").mockResolvedValue(conversations as never);

    const response = await request(app).get("/api/messages/conversations").expect(200);

    expect(messagesService.listConversations).toHaveBeenCalledWith("current-user");
    expect(response.body).toEqual(conversations);
  });

  it("does not return messages when the authenticated user is not a conversation member", async () => {
    prismaMocks.conversationMemberFindUnique.mockResolvedValue(null);
    const getMessages = vi.spyOn(messagesService, "getMessages");

    await request(app).get("/api/messages/conversations/secret/messages").expect(404, {
      message: "Conversation not found",
    });

    expect(getMessages).not.toHaveBeenCalled();
  });

  it("loads messages for a conversation the authenticated user belongs to", async () => {
    prismaMocks.conversationMemberFindUnique.mockResolvedValue({ conversationId: "conversation-1" });
    const messages = [{ id: "message-1", body: "Hello" }];
    vi.spyOn(messagesService, "getMessages").mockResolvedValue(messages as never);

    const response = await request(app).get("/api/messages/conversations/conversation-1/messages").expect(200);

    expect(messagesService.getMessages).toHaveBeenCalledWith("conversation-1", "current-user");
    expect(response.body).toEqual(messages);
  });

  it("rejects blank message bodies", async () => {
    const sendMessage = vi.spyOn(messagesService, "sendMessage");

    await request(app)
      .post("/api/messages/conversations/conversation-1/messages")
      .send({ body: "  " })
      .expect(400);

    expect(sendMessage).not.toHaveBeenCalled();
  });

  it("persists a message for a member and hides non-member conversations", async () => {
    const message = { id: "message-1", conversationId: "conversation-1", senderId: "current-user", body: "Hello" };
    const sendMessage = vi.spyOn(messagesService, "sendMessage").mockResolvedValue(message as never);

    const response = await request(app)
      .post("/api/messages/conversations/conversation-1/messages")
      .send({ body: "Hello" })
      .expect(201);

    expect(sendMessage).toHaveBeenCalledWith("conversation-1", "current-user", "Hello");
    expect(response.body).toEqual(message);

    sendMessage.mockResolvedValue(null as never);
    await request(app)
      .post("/api/messages/conversations/secret/messages")
      .send({ body: "Hello" })
      .expect(404, { message: "Conversation not found" });
  });

  it("requires an authenticated session", async () => {
    const { createApp } = await import("../../app.js");
    const unauthenticatedApp = createApp({ resolveAuthenticatedUser: async () => null });

    await request(unauthenticatedApp).get("/api/messages/conversations").expect(401);
  });
});
