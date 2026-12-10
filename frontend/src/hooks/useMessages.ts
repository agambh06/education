import { useCallback, useEffect, useState } from "react";
import type { Conversation, ConversationMessage } from "../types/domain";
import { messagesService } from "../services/messagesService";

export function useMessages() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ConversationMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadedConversationId, setLoadedConversationId] = useState<string | null>(null);
  const [messagesRefreshKey, setMessagesRefreshKey] = useState(0);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const items = await messagesService.listConversations();
      setConversations(items);
      setActiveId((current) =>
        current && items.some((item) => item.id === current) ? current : (items[0]?.id ?? null),
      );
      setError(false);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const load = async () => {
      try {
        const items = await messagesService.listConversations();
        setConversations(items);
        setActiveId(items[0]?.id ?? null);
      } catch {
        setError(true);
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, []);
  useEffect(() => {
    if (!activeId) {
      return;
    }
    let active = true;
    messagesService
      .listMessages(activeId)
      .then((items) => {
        if (active) {
          setMessages(items);
          setError(false);
        }
      })
      .catch(() => {
        if (active) setError(true);
      })
      .finally(() => {
        if (active) setLoadedConversationId(activeId);
      });
    return () => {
      active = false;
    };
  }, [activeId, messagesRefreshKey]);

  const retry = () => {
    setLoadedConversationId(null);
    setMessagesRefreshKey((current) => current + 1);
    void refresh();
  };

  const send = async (body: string): Promise<boolean> => {
    if (!activeId || !body.trim()) return false;
    setSending(true);
    setError(false);
    try {
      const message = await messagesService.send(activeId, body.trim());
      setMessages((current) => [...current, message]);
      setConversations((current) =>
        current
          .map((conversation) =>
            conversation.id === activeId
              ? { ...conversation, updatedAt: message.createdAt, messages: [message] }
              : conversation,
          )
          .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
      );
      return true;
    } catch {
      setError(true);
      return false;
    } finally {
      setSending(false);
    }
  };

  const messagesLoading = Boolean(activeId && loadedConversationId !== activeId);
  return { conversations, activeId, setActiveId, messages, loading, messagesLoading, sending, error, retry, send };
}
