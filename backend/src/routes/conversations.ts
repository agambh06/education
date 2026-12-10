import { Router } from "express";
import { z } from "zod";
import { getPrincipal } from "../auth/authorization.js";
import { conversationsService } from "../services/conversations.js";

export const conversationsRouter = Router();
const messageInput = z.object({ body: z.string().trim().min(1).max(5000) }).strict();
const notFound = { message: "Conversation not found" };

conversationsRouter.get("/", async (_request, response) => {
  const principal = getPrincipal(response);
  if (!principal) return response.sendStatus(401);
  return response.json(await conversationsService.list(principal.userId));
});

conversationsRouter.get("/:id/messages", async (request, response) => {
  const principal = getPrincipal(response);
  if (!principal) return response.sendStatus(401);
  const messages = await conversationsService.messages(principal.userId, request.params.id);
  if (!messages) return response.status(404).json(notFound);
  return response.json(messages);
});

conversationsRouter.post("/:id/messages", async (request, response) => {
  const principal = getPrincipal(response);
  if (!principal) return response.sendStatus(401);
  const input = messageInput.safeParse(request.body);
  if (!input.success) return response.status(400).json({ message: "Message body must contain 1 to 5000 characters" });
  const message = await conversationsService.send(principal.userId, request.params.id, input.data.body);
  if (!message) return response.status(404).json(notFound);
  return response.status(201).json(message);
});
