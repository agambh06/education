import { useState, type FormEvent } from "react";
import { Alert, Avatar, Box, Button, Group, Loader, Paper, SimpleGrid, Stack, Text, TextInput } from "@mantine/core";
import { IconPlus, IconSend } from "@tabler/icons-react";
import { PageHeader } from "../../components/ui/PageHeader";
import { useMessages } from "../../hooks/useMessages";
import { parentStrings } from "./strings";

function formatTime(value: string) {
  return new Date(value).toLocaleTimeString("he-IL", { hour: "2-digit", minute: "2-digit" });
}

export function MessagesPage({ userId }: { userId: string }) {
  const [draft, setDraft] = useState("");
  const { conversations, activeId, setActiveId, messages, loading, messagesLoading, sending, error, retry, send } =
    useMessages();
  const activeConversation = conversations.find((conversation) => conversation.id === activeId);
  const otherMember = activeConversation?.members[0]?.user;

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!draft.trim() || sending) return;
    void send(draft).then((sent) => {
      if (sent) setDraft("");
    });
  };

  return (
    <Stack miw={0}>
      <PageHeader
        eyebrow={parentStrings.messages.eyebrow}
        title={parentStrings.messages.title}
        description={parentStrings.messages.description}
        action={
          <Button leftSection={<IconPlus size={18} stroke={1.75} aria-hidden="true" />}>
            {parentStrings.messages.newMessage}
          </Button>
        }
      />
      {error && (
        <Alert color="red" title={parentStrings.messages.error}>
          <Button variant="subtle" size="xs" onClick={retry}>
            {parentStrings.messages.retry}
          </Button>
        </Alert>
      )}
      <Paper withBorder p="md">
        <SimpleGrid cols={{ base: 1, sm: 3 }} spacing="xl">
          <Stack>
            <TextInput placeholder={parentStrings.messages.search} aria-label={parentStrings.messages.search} />
            {loading ? (
              <Group justify="center" p="md">
                <Loader size="sm" />
                <Text>{parentStrings.messages.loading}</Text>
              </Group>
            ) : conversations.length === 0 ? (
              <Text c="dimmed" ta="center" p="md">
                {parentStrings.messages.empty}
              </Text>
            ) : (
              conversations.map((conversation) => {
                const member = conversation.members[0]?.user;
                const latestMessage = conversation.messages[0];
                const name = member ? `${member.firstName} ${member.lastName}` : "";
                return (
                  <Button
                    key={conversation.id}
                    variant={conversation.id === activeId ? "light" : "subtle"}
                    justify="flex-start"
                    h="auto"
                    py="sm"
                    onClick={() => setActiveId(conversation.id)}
                    aria-pressed={conversation.id === activeId}
                  >
                    <Group wrap="nowrap">
                      <Avatar color="blue" radius="xl">
                        {member ? `${member.firstName[0]}${member.lastName[0]}` : "?"}
                      </Avatar>
                      <Box ta="right" style={{ minWidth: 0 }}>
                        <Text fw={700} size="sm">
                          {name}
                        </Text>
                        <Text c="dimmed" size="xs" lineClamp={1}>
                          {latestMessage?.body ?? ""}
                        </Text>
                      </Box>
                    </Group>
                  </Button>
                );
              })
            )}
          </Stack>
          <Stack gap="md" style={{ gridColumn: "span 2" }}>
            {activeConversation && otherMember ? (
              <>
                <Group>
                  <Avatar color="blue" radius="xl">
                    {otherMember.firstName[0]}
                    {otherMember.lastName[0]}
                  </Avatar>
                  <Box>
                    <Text fw={700}>
                      {otherMember.firstName} {otherMember.lastName}
                    </Text>
                    <Text c="dimmed" size="xs">
                      {parentStrings.messages.conversationDetails}
                    </Text>
                  </Box>
                </Group>
                <Stack gap="sm" style={{ flex: 1 }}>
                  {messagesLoading ? (
                    <Group justify="center" p="md">
                      <Loader size="sm" />
                      <Text>{parentStrings.messages.loadingMessages}</Text>
                    </Group>
                  ) : messages.length === 0 ? (
                    <Text c="dimmed" ta="center" p="md">
                      {parentStrings.messages.emptyMessages}
                    </Text>
                  ) : (
                    messages.map((message) => {
                      const isCurrentUser = message.senderId === userId;
                      return (
                        <Paper
                          key={message.id}
                          bg={isCurrentUser ? "indigo.6" : "gray.1"}
                          c={isCurrentUser ? "white" : undefined}
                          p="sm"
                          radius="md"
                          maw={480}
                          ms={isCurrentUser ? "auto" : undefined}
                        >
                          <Text size="sm">{message.body}</Text>
                          <Text c={isCurrentUser ? "gray.2" : "dimmed"} size="xs" mt={4}>
                            {formatTime(message.createdAt)}
                          </Text>
                        </Paper>
                      );
                    })
                  )}
                </Stack>
              </>
            ) : (
              <Text c="dimmed" ta="center" p="md">
                {parentStrings.messages.noConversation}
              </Text>
            )}
            <form onSubmit={handleSubmit}>
              <Group mt="auto" wrap="nowrap">
                <TextInput
                  placeholder={parentStrings.messages.compose}
                  aria-label={parentStrings.messages.compose}
                  value={draft}
                  onChange={(event) => setDraft(event.currentTarget.value)}
                  style={{ flex: 1 }}
                  maxLength={5000}
                />
                <Button
                  type="submit"
                  aria-label={parentStrings.messages.send}
                  loading={sending}
                  disabled={!activeId || !draft.trim()}
                >
                  <IconSend size={18} stroke={1.75} aria-hidden="true" />
                </Button>
              </Group>
            </form>
          </Stack>
        </SimpleGrid>
      </Paper>
    </Stack>
  );
}
