import { Avatar, Box, Button, Flex, Group, Paper, Stack, Text, TextInput, UnstyledButton } from "@mantine/core";
import { IconSend } from "@tabler/icons-react";
import { useState } from "react";
import { PageHeader } from "../../components/ui/PageHeader";
import { EmptyState, ErrorState, LoadingState } from "../../components/ui/RequestState";
import { useConversations, useMessages } from "../../hooks/useMessages";
import type { AuthUser } from "../../services/authService";
import type { Conversation, ConversationMessage } from "../../types/domain";
import { parentStrings } from "./strings";

const strings = parentStrings.messages;
const dateFormat = new Intl.DateTimeFormat("he-IL", { dateStyle: "short", timeStyle: "short" });
const fullName = ({ firstName, lastName }: ConversationMessage["sender"]) => `${firstName} ${lastName}`;
const title = (conversation: Conversation) =>
  conversation.members.map(({ user }) => fullName(user)).join(", ") || strings.unnamed;

export function MessagesPage({ user }: { user: AuthUser }) {
  const conversations = useConversations(user);

  return (
    <Stack miw={0}>
      <PageHeader {...strings} />
      {conversations.isPending ? (
        <LoadingState message={strings.loading} />
      ) : conversations.isError ? (
        <ErrorState message={strings.error} onRetry={() => void conversations.refetch()} />
      ) : conversations.data.length === 0 ? (
        <EmptyState message={strings.empty} />
      ) : (
        <ConversationList key={`${user.id}:${user.role}`} user={user} conversations={conversations.data} />
      )}
    </Stack>
  );
}

function ConversationList({ user, conversations }: { user: AuthUser; conversations: Conversation[] }) {
  const [selected, setSelected] = useState<string>();
  const [search, setSearch] = useState("");
  const filter = search.trim().toLowerCase();
  const results = conversations.filter(
    (item) => title(item).toLowerCase().includes(filter) || item.messages[0]?.body.toLowerCase().includes(filter),
  );
  const active = results.find((item) => item.id === selected) ?? results[0];

  return (
    <Paper withBorder p="md">
      <Flex gap="lg" direction={{ base: "column", sm: "row" }}>
        <Stack miw={0} w={{ base: "100%", sm: "34%" }} gap="xs">
          <TextInput
            type="search"
            placeholder={strings.search}
            aria-label={strings.search}
            value={search}
            onChange={(event) => setSearch(event.currentTarget.value)}
          />
          {!results.length && <EmptyState message={strings.noResults} />}
          {results.map((item) => (
            <UnstyledButton
              key={item.id}
              onClick={() => setSelected(item.id)}
              aria-pressed={item.id === active?.id}
              bg={item.id === active?.id ? "var(--mantine-color-indigo-light)" : undefined}
              p="sm"
            >
              <Group wrap="nowrap">
                <Avatar name={title(item)} color="blue" radius="xl" aria-hidden="true" />
                <Box miw={0}>
                  <Text fw={700} size="sm" lineClamp={2}>
                    {title(item)}
                  </Text>
                  <Text c="dimmed" size="xs" lineClamp={1}>
                    {item.messages[0]?.body}
                  </Text>
                </Box>
              </Group>
            </UnstyledButton>
          ))}
        </Stack>
        {active && <MessageThread key={active.id} user={user} conversation={active} />}
      </Flex>
    </Paper>
  );
}

function MessageThread({ user, conversation }: { user: AuthUser; conversation: Conversation }) {
  const [draft, setDraft] = useState("");
  const { messages, send, denied, retry } = useMessages(user, conversation.id);
  if (denied) return <ErrorState message={strings.noAccess} onRetry={retry} />;
  if (messages.isPending) return <LoadingState message={strings.loadingMessages} />;
  if (messages.isError) return <ErrorState message={strings.messagesError} onRetry={retry} />;

  return (
    <Stack flex={1} miw={0} style={{ overflowWrap: "anywhere" }}>
      <Text fw={700}>{title(conversation)}</Text>
      <Stack gap="sm" role="log" aria-label={title(conversation)}>
        {!messages.data.length && <EmptyState message={strings.emptyMessages} />}
        {messages.data.map((item) => {
          const own = item.senderId === user.id;
          return (
            <Paper
              key={item.id}
              bg={own ? "indigo.7" : "var(--mantine-color-default-hover)"}
              c={own ? "white" : undefined}
              p="sm"
              radius="md"
              maw="90%"
              style={{ alignSelf: own ? "flex-end" : "flex-start" }}
            >
              <Text fw={700} size="xs">
                {fullName(item.sender)}
              </Text>
              <Text size="sm" style={{ whiteSpace: "pre-wrap" }}>
                {item.body}
              </Text>
              <Text size="xs" mt={4}>
                {dateFormat.format(new Date(item.createdAt))}
              </Text>
            </Paper>
          );
        })}
      </Stack>
      {send.isError && <ErrorState message={strings.sendError} />}
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (!draft.trim() || send.isPending) return;
          send.mutate(draft.trim(), { onSuccess: () => setDraft("") });
        }}
      >
        <Group wrap="nowrap" gap="xs">
          <TextInput
            aria-label={strings.compose}
            placeholder={strings.compose}
            maxLength={5000}
            value={draft}
            disabled={send.isPending}
            onChange={(event) => setDraft(event.currentTarget.value)}
            flex={1}
            miw={0}
          />
          <Button type="submit" loading={send.isPending} disabled={!draft.trim()} aria-label={strings.send}>
            <IconSend size={18} stroke={1.75} aria-hidden="true" />
          </Button>
        </Group>
      </form>
    </Stack>
  );
}
