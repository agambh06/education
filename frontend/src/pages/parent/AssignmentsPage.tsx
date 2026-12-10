import { Button, SimpleGrid, Tabs } from "@mantine/core";
import { IconDownload } from "@tabler/icons-react";
import { AssignmentCard } from "../../components/assignments/AssignmentCard";
import { assignmentDataStrings } from "../../components/assignments/strings";
import { PageHeader } from "../../components/ui/PageHeader";
import { EmptyState, ErrorState, LoadingState } from "../../components/ui/AsyncState";
import { commonStrings } from "../../shared/strings/common";
import type { Assignment, AssignmentStatus } from "../../types/domain";
import { parentStrings } from "./strings";

interface Props {
  assignments: Assignment[];
  filter: "הכול" | AssignmentStatus;
  onFilterChange: (filter: "הכול" | AssignmentStatus) => void;
  onComplete: (id: string) => void;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}

export function AssignmentsPage({ assignments, filter, onFilterChange, onComplete, loading, error, onRetry }: Props) {
  return (
    <>
      <PageHeader
        eyebrow={parentStrings.assignments.eyebrow}
        title={parentStrings.assignments.title}
        description={parentStrings.assignments.description}
        action={
          <Button leftSection={<IconDownload size={18} stroke={1.75} aria-hidden="true" />}>
            {parentStrings.assignments.download}
          </Button>
        }
      />
      <Tabs
        value={filter}
        onChange={(value) => onFilterChange((value ?? commonStrings.all) as "הכול" | AssignmentStatus)}
        mb="lg"
      >
        <Tabs.List>
          <Tabs.Tab value={commonStrings.all}>{commonStrings.all}</Tabs.Tab>
          <Tabs.Tab value={commonStrings.toDo}>{commonStrings.toDo}</Tabs.Tab>
          <Tabs.Tab value={commonStrings.completed}>{commonStrings.completed}</Tabs.Tab>
          <Tabs.Tab value={commonStrings.overdue}>{commonStrings.overdue}</Tabs.Tab>
        </Tabs.List>
      </Tabs>
      {loading ? (
        <LoadingState message={assignmentDataStrings.loading} />
      ) : error ? (
        <ErrorState title={commonStrings.loadError} message={error} onRetry={onRetry} />
      ) : assignments.length === 0 ? (
        <EmptyState>{assignmentDataStrings.empty}</EmptyState>
      ) : (
        <SimpleGrid cols={{ base: 1, sm: 2, xl: 3 }}>
          {assignments.map((assignment) => (
            <AssignmentCard
              key={assignment.id}
              assignment={assignment}
              studentName={assignment.studentName}
              onComplete={onComplete}
            />
          ))}
        </SimpleGrid>
      )}
    </>
  );
}
