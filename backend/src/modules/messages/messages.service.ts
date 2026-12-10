import { prisma } from "../../db.js";

const messageInclude = {
  sender: { select: { id: true, firstName: true, lastName: true } },
} as const;

export const messagesService = {
  listConversations: (userId: string) =>
    prisma.conversation.findMany({
      where: { members: { some: { userId } } },
      include: {
        members: { where: { userId: { not: userId } }, include: { user: { select: { id: true, firstName: true, lastName: true } } } },
        messages: { orderBy: { createdAt: "desc" }, take: 1, include: messageInclude },
      },
      orderBy: { updatedAt: "desc" },
    }),
  getMessages: (conversationId: string, userId: string) =>
    prisma.message.findMany({
      where: { conversationId, conversation: { members: { some: { userId } } } },
      include: messageInclude,
      orderBy: { createdAt: "asc" },
    }),
  sendMessage: (conversationId: string, userId: string, body: string) =>
    prisma.$transaction(async (transaction) => {
      const membership = await transaction.conversationMember.findUnique({
        where: { conversationId_userId: { conversationId, userId } },
        select: { conversationId: true },
      });
      if (!membership) return null;
      const message = await transaction.message.create({
        data: { conversationId, senderId: userId, body },
        include: messageInclude,
      });
      await transaction.conversation.update({ where: { id: conversationId }, data: { updatedAt: message.createdAt } });
      return message;
    }),
};
