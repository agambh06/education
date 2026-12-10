import { Badge, Box, Button, Flex, Paper, Progress, SimpleGrid, Stack, Text, Title } from "@mantine/core";
import { IconHandStop } from "@tabler/icons-react";
import { PageHeader } from "../../components/ui/PageHeader";
import { EmptyState, ErrorState, LoadingState } from "../../components/ui/AsyncState";
import { commonStrings } from "../../shared/strings/common";
import type { Assignment, Exam } from "../../types/domain";
import { studentStrings } from "./strings";

interface Props {
  assignments: Assignment[];
  exams: Exam[];
  examsLoading: boolean;
  examsError: boolean;
  assignmentsLoading: boolean;
  assignmentsError: string | null;
  onRetryAssignments: () => void;
  onRetryExams: () => void;
  onComplete: (id: string) => void;
}
export function StudentDashboardPage({
  assignments,
  exams,
  examsLoading,
  examsError,
  assignmentsLoading,
  assignmentsError,
  onRetryAssignments,
  onRetryExams,
  onComplete,
}: Props) {
  const completed = assignments.filter((item) => item.status === commonStrings.completed).length;
  return (
    <Stack miw={0}>
      <PageHeader
        eyebrow={studentStrings.eyebrow}
        title={studentStrings.title}
        titleIcon={<IconHandStop size={26} stroke={1.75} aria-hidden="true" />}
        description={studentStrings.completionSummary(completed, assignments.length)}
      />
      <Paper withBorder p={{ base: "md", sm: "lg" }}>
        <Title order={2} fz="h3">
          {studentStrings.taskHeading}
        </Title>
        {assignmentsLoading ? (
          <LoadingState />
        ) : assignmentsError ? (
          <ErrorState message={assignmentsError} onRetry={onRetryAssignments} />
        ) : assignments.length === 0 ? (
          <EmptyState>{commonStrings.noAssignments}</EmptyState>
        ) : (
          <Stack mt="md">
            {assignments.map((item) => (
              <Flex
                key={item.id}
                direction={{ base: "column", xs: "row" }}
                align={{ base: "stretch", xs: "center" }}
                justify="space-between"
                gap="sm"
              >
                <Box miw={0}>
                  <Badge color={item.status === "הושלם" ? "teal" : "blue"}>{item.subject}</Badge>
                  <Text fw={700}>{item.title}</Text>
                  <Text c="dimmed" size="sm">
                    {item.dueLabel}
                  </Text>
                </Box>
                {item.status === "לביצוע" && (
                  <Button
                    variant="light"
                    mih={{ base: 44, sm: 36 }}
                    style={{ flexShrink: 0 }}
                    onClick={() => onComplete(item.id)}
                  >
                    {commonStrings.done}
                  </Button>
                )}
              </Flex>
            ))}
          </Stack>
        )}
      </Paper>
      <SimpleGrid cols={{ base: 1, sm: 2 }}>
        <Paper withBorder p={{ base: "md", sm: "lg" }} miw={0}>
          <Title order={2} fz="h3">
            {studentStrings.parentTaskHeading}
          </Title>
          <Text fw={700} mt="md">
            {studentStrings.parentTask}
          </Text>
          <Text c="dimmed" size="sm">
            היום · 18:00 · 20 דקות
          </Text>
          <Button variant="light" mt="md" mih={{ base: 44, sm: 36 }} w={{ base: "100%", xs: "auto" }}>
            {commonStrings.done}
          </Button>
        </Paper>
        <Paper withBorder p={{ base: "md", sm: "lg" }} miw={0}>
          <Title order={2} fz="h3">
            {studentStrings.upcomingExams}
          </Title>
          {examsLoading ? (
            <LoadingState message={studentStrings.examsLoading} />
          ) : examsError ? (
            <ErrorState message={studentStrings.examsError} onRetry={onRetryExams} />
          ) : exams.length === 0 ? (
            <EmptyState>{studentStrings.examsEmpty}</EmptyState>
          ) : (
            exams.slice(0, 1).map((exam) => {
              const preparationPercent = exam.studyTasks.length
                ? Math.round((exam.studyTasks.filter((task) => task.completed).length / exam.studyTasks.length) * 100)
                : 0;
              return (
                <Stack key={exam.id} mt="md">
                  <Text fw={700}>
                    {exam.subject}: {exam.title}
                  </Text>
                  <Progress value={preparationPercent} />
                  <Text c="dimmed" size="sm">
                    {studentStrings.preparation(preparationPercent)}
                  </Text>
                </Stack>
              );
            })
          )}
        </Paper>
      </SimpleGrid>
    </Stack>
  );
}
