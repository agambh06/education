import { Badge, Box, Button, Flex, Paper, Progress, Stack, Text, Title } from "@mantine/core";
import { IconHandStop } from "@tabler/icons-react";
import { assignmentDataStrings } from "../../components/assignments/strings";
import { PageHeader } from "../../components/ui/PageHeader";
import { EmptyState, ErrorState, LoadingState } from "../../components/ui/RequestState";
import { commonStrings } from "../../shared/strings/common";
import type { Assignment, Exam } from "../../types/domain";
import { studentStrings } from "./strings";

interface Props {
  assignments: Assignment[];
  assignmentsLoading: boolean;
  assignmentsError: string | null;
  onRetryAssignments?: () => void;
  exams: Exam[];
  examsLoading: boolean;
  examsError: boolean;
  onRetryExams?: () => void;
  onComplete: (id: string) => void;
  onPrepare: () => void;
}
export function StudentDashboardPage({
  assignments,
  assignmentsLoading,
  assignmentsError,
  onRetryAssignments,
  exams,
  examsLoading,
  examsError,
  onRetryExams,
  onComplete,
  onPrepare,
}: Props) {
  const completed = assignments.filter((item) => item.status === commonStrings.completed).length;
  return (
    <Stack miw={0}>
      <PageHeader
        eyebrow={studentStrings.eyebrow}
        title={studentStrings.title}
        titleIcon={<IconHandStop size={26} stroke={1.75} aria-hidden="true" />}
        action={<Button onClick={onPrepare}>{studentStrings.openPrep}</Button>}
        description={
          assignmentsLoading || assignmentsError
            ? undefined
            : studentStrings.completionSummary(completed, assignments.length)
        }
      />
      <Paper withBorder p={{ base: "md", sm: "lg" }}>
        <Title order={2} fz="h3">
          {studentStrings.taskHeading}
        </Title>
        <Stack mt="md">
          {assignmentsLoading && <LoadingState message={assignmentDataStrings.loading} />}
          {assignmentsError && <ErrorState message={assignmentsError} onRetry={onRetryAssignments} />}
          {!assignmentsLoading && !assignmentsError && assignments.length === 0 && (
            <EmptyState message={assignmentDataStrings.empty} />
          )}
          {assignments.map((item) => (
            <Flex
              key={item.id}
              direction={{ base: "column", xs: "row" }}
              align={{ base: "stretch", xs: "center" }}
              justify="space-between"
              gap="sm"
            >
              <Box miw={0}>
                <Badge color={item.status === commonStrings.completed ? "teal" : "blue"}>{item.subject}</Badge>
                <Text fw={700}>{item.title}</Text>
                <Text c="dimmed" size="sm">
                  {item.dueLabel}
                </Text>
              </Box>
              {item.status === commonStrings.toDo && (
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
          <EmptyState message={studentStrings.examsEmpty} />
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
    </Stack>
  );
}
