import type { Conversation, ConversationMessage } from "../types/domain";
import { apiRequest } from "./apiClient";

export const messagesService = {
  listConversations: (signal?: AbortSignal) => apiRequest<Conversation[]>("/messages/conversations", { signal }),
  listMessages: (conversationId: string, signal?: AbortSignal) =>
    apiRequest<ConversationMessage[]>(`/messages/conversations/${encodeURIComponent(conversationId)}/messages`, {
      signal,
    }),
  send: (conversationId: string, body: string) =>
    apiRequest<ConversationMessage>(`/messages/conversations/${encodeURIComponent(conversationId)}/messages`, {
      method: "POST",
      body: JSON.stringify({ body }),
    }),
};
