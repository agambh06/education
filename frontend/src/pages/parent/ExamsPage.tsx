import { Badge, Box, Group, Paper, Stack, Text } from "@mantine/core";
import { EmptyState, ErrorState, LoadingState } from "../../components/ui/AsyncState";
import { PageHeader } from "../../components/ui/PageHeader";
import type { Exam } from "../../types/domain";
import { parentStrings } from "./strings";

interface Props {
  exams: Exam[];
  loading: boolean;
  error: boolean;
  retry?: () => void;
}

export function ExamsPage({ exams, loading, error, retry }: Props) {
  const strings = parentStrings.exams;
  return (
    <Stack gap="lg" miw={0}>
      <PageHeader {...strings} />
      {loading ? (
        <LoadingState message={strings.loading} />
      ) : error ? (
        <ErrorState title={strings.title} message={strings.error} onRetry={retry} />
      ) : exams.length === 0 ? (
        <EmptyState>{strings.empty}</EmptyState>
      ) : (
        <Paper withBorder radius="md">
          {exams.map((exam) => (
            <Group
              key={exam.id}
              justify="space-between"
              p="lg"
              wrap="nowrap"
              style={{ borderBottom: "1px solid var(--mantine-color-gray-2)" }}
            >
              <Group wrap="nowrap">
                <Badge variant="light">{exam.subject}</Badge>
                <Box>
                  <Text fw={700}>{exam.title}</Text>
                  {exam.classId && (
                    <Text c="dimmed" size="sm">
                      {strings.class} {exam.classId}
                    </Text>
                  )}
                </Box>
              </Group>
            </Group>
          ))}
        </Paper>
      )}
    </Stack>
  );
}
