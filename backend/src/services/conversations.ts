import { randomUUID } from "node:crypto";
import { Prisma, type PrismaClient } from "@prisma/client";
import { prisma } from "../db.js";

const name = { id: true, firstName: true, lastName: true } as const;
const message = {
  id: true,
  conversationId: true,
  body: true,
  senderId: true,
  sender: { select: name },
  createdAt: true,
  readAt: true,
} as const;

export function createConversationsService(db: Pick<PrismaClient, "conversation">) {
  return {
    async list(userId: string) {
      return db.conversation.findMany({
        where: { members: { some: { userId } } },
        orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
        include: {
          members: { where: { userId: { not: userId } }, include: { user: { select: name } } },
          messages: { orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 1, select: message },
        },
      });
    },

    async messages(userId: string, id: string) {
      const conversation = await db.conversation.findUnique({
        where: { id, members: { some: { userId } } },
        select: { messages: { select: message, orderBy: [{ createdAt: "asc" }, { id: "asc" }] } },
      });
      return conversation?.messages ?? null;
    },

    async send(userId: string, id: string, body: string) {
      const messageId = randomUUID();
      try {
        // The membership check and nested write belong to the same database operation.
        const conversation = await db.conversation.update({
          where: { id, members: { some: { userId } } },
          data: {
            updatedAt: new Date(),
            messages: { create: { id: messageId, senderId: userId, body } },
          },
          select: { messages: { where: { id: messageId }, select: message } },
        });
        return conversation.messages[0];
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") return null;
        throw error;
      }
    },
  };
}

export const conversationsService = createConversationsService(prisma);
