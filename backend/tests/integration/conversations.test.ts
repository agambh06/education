import { PrismaClient } from "@prisma/client";
import { afterAll, expect, inject, it } from "vitest";
import { createConversationsService } from "../../src/services/conversations.js";

const db = new PrismaClient({ datasourceUrl: inject("testDatabaseUrl") });
afterAll(() => db.$disconnect());

it("persists messages, limits projections to members and immediately respects removal", async () => {
  const service = createConversationsService(db);
  const [parent, teacher, outsider] = await Promise.all(
    ["parent", "teacher", "outsider"].map((firstName) =>
      db.user.create({
        data: {
          firstName,
          lastName: "Synthetic",
          role: firstName === "teacher" ? "TEACHER" : "PARENT",
          email: `messages-${firstName}@example.test`,
        },
      }),
    ),
  );
  const { id } = await db.conversation.create({
    data: { members: { create: [{ userId: parent.id }, { userId: teacher.id }] } },
  });
  expect(await service.messages(parent.id, id)).toEqual([]);
  expect(await service.list(outsider.id)).toEqual([]);
  expect(await service.messages(outsider.id, id)).toBeNull();
  expect(await service.send(outsider.id, id, "forbidden")).toBeNull();
  expect(await service.messages(parent.id, "missing")).toBeNull();
  expect(await service.send(parent.id, "missing", "forbidden")).toBeNull();
  const sent = await service.send(parent.id, id, "שלום");
  expect(sent).toMatchObject({ body: "שלום", senderId: parent.id, sender: { firstName: "parent" } });
  expect(await createConversationsService(db).messages(teacher.id, id)).toEqual([sent]);
  const [conversation] = await service.list(teacher.id);
  expect(conversation.members).toEqual([
    {
      conversationId: id,
      userId: parent.id,
      user: { id: parent.id, firstName: "parent", lastName: "Synthetic" },
    },
  ]);
  expect(conversation.messages).toEqual([sent]);
  await db.conversationMember.delete({ where: { conversationId_userId: { conversationId: id, userId: parent.id } } });
  expect(await service.list(parent.id)).toEqual([]);
  expect(await service.messages(parent.id, id)).toBeNull();
  expect(await service.send(parent.id, id, "forbidden")).toBeNull();
  expect(await db.message.count({ where: { conversationId: id } })).toBe(1);
});
