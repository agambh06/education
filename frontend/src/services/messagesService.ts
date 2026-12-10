import type { Conversation, ConversationMessage } from "../types/domain";
import { apiRequest } from "./apiClient";

export const messagesService = {
  listConversations: () => apiRequest<Conversation[]>("/messages/conversations"),
  listMessages: (conversationId: string) =>
    apiRequest<ConversationMessage[]>(`/messages/conversations/${encodeURIComponent(conversationId)}/messages`),
  send: (conversationId: string, body: string) =>
    apiRequest<ConversationMessage>(`/messages/conversations/${encodeURIComponent(conversationId)}/messages`, {
      method: "POST",
      body: JSON.stringify({ body }),
    }),
};
