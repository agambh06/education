import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../db.js";
import { messagesService } from "./messages.service.js";

export const messagesRouter = Router();
const sendMessageSchema = z.object({ body: z.string().trim().min(1).max(5000) });

messagesRouter.get("/conversations", async (_request, response, next) => {
  try {
    return response.json(await messagesService.listConversations(response.locals.principal.userId as string));
  } catch (error) {
    return next(error);
  }
});

messagesRouter.get("/conversations/:conversationId/messages", async (request, response, next) => {
  try {
    const userId = response.locals.principal.userId as string;
    const conversation = await prisma.conversationMember.findUnique({
      where: { conversationId_userId: { conversationId: request.params.conversationId, userId } },
      select: { conversationId: true },
    });
    if (!conversation) return response.status(404).json({ message: "Conversation not found" });
    return response.json(await messagesService.getMessages(conversation.conversationId, userId));
  } catch (error) {
    return next(error);
  }
});

messagesRouter.post("/conversations/:conversationId/messages", async (request, response, next) => {
  const parsed = sendMessageSchema.safeParse(request.body);
  if (!parsed.success) return response.status(400).json({ message: "Message body must contain 1 to 5000 characters" });
  try {
    const message = await messagesService.sendMessage(
      request.params.conversationId,
      response.locals.principal.userId as string,
      parsed.data.body,
    );
    if (!message) return response.status(404).json({ message: "Conversation not found" });
    return response.status(201).json(message);
  } catch (error) {
    return next(error);
  }
});
