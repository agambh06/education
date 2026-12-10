import { Box, Button, Group, Paper, Stack, Text } from "@mantine/core";
import { EmptyState, ErrorState, LoadingState } from "../../components/ui/AsyncState";
import { PageHeader } from "../../components/ui/PageHeader";
import { commonStrings } from "../../shared/strings/common";
import type { Exam } from "../../types/domain";
import { parentStrings } from "./strings";
interface Props {
  exams: Exam[];
  loading: boolean;
  error: boolean;
  onRetry: () => void;
}

export function ExamsPage({ exams, loading, error, onRetry }: Props) {
  return (
    <Stack gap="lg">
      <PageHeader {...parentStrings.exams} />
      {loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState onRetry={onRetry} />
      ) : exams.length === 0 ? (
        <EmptyState>{commonStrings.noExams}</EmptyState>
      ) : (
        <Paper withBorder radius="md">
          {exams.map((exam) => (
            <Group
              key={exam.id}
              justify="space-between"
              p="lg"
              style={{ borderBottom: "1px solid var(--mantine-color-gray-2)" }}
            >
              <Group>
                <Box>
                  <Text c="dimmed" size="xs">
                    {exam.subject}
                  </Text>
                  <Text fw={700}>{exam.title}</Text>
                  {exam.teacher && (
                    <Text c="dimmed" size="sm">
                      {exam.teacher}
                    </Text>
                  )}
                </Box>
              </Group>
              <Button variant="light">{parentStrings.exams.materials}</Button>
            </Group>
          ))}
        </Paper>
      )}
    </Stack>
  );
}
