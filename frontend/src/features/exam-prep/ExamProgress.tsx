import { Alert, Badge, Box, Group, Paper, Stack, Text, Title } from "@mantine/core";
import { EmptyState } from "../../components/ui/RequestState";
import type { PrepExam, PrepTopic } from "./service";
import { prepStrings } from "./strings";

const strings = prepStrings.progress;
const dateTime = new Intl.DateTimeFormat("he-IL", { dateStyle: "medium", timeStyle: "short" });

function weakestTopics(topics: PrepTopic[]) {
  const withMistakes = topics.filter((topic) => topic.correct < topic.attempted);
  const minimum = Math.min(...withMistakes.map((topic) => topic.correct / topic.attempted));
  return withMistakes.filter((topic) => topic.correct / topic.attempted === minimum).map((topic) => topic.name);
}

function Evidence({ topic }: { topic: PrepTopic }) {
  if (!topic.attempted)
    return (
      <Badge color="gray" variant="light">
        {strings.noAttempts}
      </Badge>
    );
  if (topic.attempted < 3)
    return (
      <Text size="sm" c="dimmed">
        {strings.limited}
      </Text>
    );
  const mostlyCorrect = topic.correct > topic.attempted / 2;
  return (
    <Badge color={mostlyCorrect ? "teal" : "orange"} variant="light">
      {mostlyCorrect ? strings.strong : strings.revisit}
    </Badge>
  );
}

export function ExamProgress({ exam }: { exam: PrepExam }) {
  const review = weakestTopics(exam.topics);
  return (
    <Stack gap="md">
      <Title order={2} fz="h3">
        {strings.title}
      </Title>
      <Text c="dimmed" size="sm">
        {strings.description}
      </Text>
      {review.length > 0 && <Alert color="orange">{strings.recommendation(review)}</Alert>}
      {exam.topics.map((topic) => (
        <Paper component="section" aria-label={topic.name} withBorder key={topic.id} p="md">
          <Group justify="space-between">
            <Box miw={0}>
              <Title order={3} fz="md">
                {topic.name}
              </Title>
              {topic.attempted > 0 && <Text>{prepStrings.practice.score(topic.correct, topic.attempted)}</Text>}
              {topic.lastPracticedAt && (
                <Text size="sm" c="dimmed">
                  {strings.last(dateTime.format(new Date(topic.lastPracticedAt)))}
                </Text>
              )}
            </Box>
            <Evidence topic={topic} />
          </Group>
        </Paper>
      ))}
      <Title order={2} fz="h3">
        {strings.history}
      </Title>
      {exam.history.length === 0 && <EmptyState message={strings.noSessions} />}
      {exam.history.map((session) => (
        <Group key={session.id} justify="space-between">
          <Text fw={600}>{dateTime.format(new Date(session.startedAt))}</Text>
          <Text size="sm">
            {session.completedAt ? strings.finished : strings.partial(session.attempted, session.total)}
          </Text>
          {session.attempted > 0 && <Text>{prepStrings.practice.score(session.correct, session.attempted)}</Text>}
        </Group>
      ))}
    </Stack>
  );
}
