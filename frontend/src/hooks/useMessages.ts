import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError } from "../services/apiClient";
import type { AuthUser } from "../services/authService";
import { messagesService } from "../services/messagesService";
import type { Conversation, ConversationMessage } from "../types/domain";

const key = (user: AuthUser) => ["messages", user.id, user.role] as const;
export function useConversations(user: AuthUser) {
  return useQuery({
    queryKey: key(user),
    queryFn: ({ signal }) => messagesService.listConversations(signal),
    retry: false,
    gcTime: 0,
  });
}
export function useMessages(user: AuthUser, id: string) {
  const client = useQueryClient();
  const listKey = key(user);
  const threadKey = [...listKey, id] as const;
  const messages = useQuery({
    queryKey: threadKey,
    queryFn: ({ signal }) => messagesService.listMessages(id, signal),
    retry: false,
    gcTime: 0,
  });
  const send = useMutation({
    mutationFn: (body: string) => messagesService.send(id, body),
    retry: false,
    onSuccess: async (message) => {
      await Promise.all([
        client.cancelQueries({ queryKey: listKey, exact: true }),
        client.cancelQueries({ queryKey: threadKey, exact: true }),
      ]);
      client.setQueryData<ConversationMessage[]>(threadKey, (old) =>
        old?.some(({ id: existing }) => existing === message.id) ? old : [...(old ?? []), message],
      );
      client.setQueryData<Conversation[]>(listKey, (old) =>
        old
          ?.map((item) => (item.id === id ? { ...item, updatedAt: message.createdAt, messages: [message] } : item))
          .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
      );
    },
  });
  const failure = messages.error ?? send.error;
  const denied = failure instanceof ApiError && [401, 403, 404].includes(failure.status);
  const retry = () => {
    send.reset();
    if (denied) void client.invalidateQueries({ queryKey: listKey, exact: true });
    else void messages.refetch();
  };
  return { messages, send, denied, retry };
}
