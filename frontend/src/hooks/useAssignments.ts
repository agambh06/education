import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { assignmentDataStrings } from "../components/assignments/strings";
import { ALL_STUDENTS_ID } from "../constants/app";
import { ApiError } from "../services/apiClient";
import { assignmentsService } from "../services/assignmentsService";
import type { AuthUser } from "../services/authService";
import { commonStrings } from "../shared/strings/common";
import type { Assignment, AssignmentStatus } from "../types/domain";

export function useAssignments(
  user: AuthUser,
  selectedStudentId: string,
  filter: "הכול" | AssignmentStatus,
  selectedStudentName?: string,
) {
  const client = useQueryClient();
  const queryKey = ["assignments", user.id, user.role] as const;
  const query = useQuery({
    queryKey,
    queryFn: ({ signal }) => assignmentsService.list(signal),
    enabled: user.role === "STUDENT" || user.role === "PARENT",
    retry: false,
  });
  const completion = useMutation({
    mutationFn: assignmentsService.markComplete,
    retry: false,
    onSuccess: async (updated) => {
      await client.cancelQueries({ queryKey });
      client.setQueryData<Assignment[]>(queryKey, (current) =>
        current?.map((item) => (item.id === updated.id ? updated : item)),
      );
    },
  });

  const failure = query.error ?? completion.error;
  const denied = failure instanceof ApiError && [401, 403].includes(failure.status);
  const items = query.isError || denied ? [] : (query.data ?? []);
  const visibleItems = items.filter(
    (item) =>
      (selectedStudentId === ALL_STUDENTS_ID ||
        item.studentId === selectedStudentId ||
        (selectedStudentName !== undefined && item.studentName.startsWith(selectedStudentName))) &&
      (filter === commonStrings.all || item.status === filter),
  );

  const complete = async (id: string) => {
    try {
      await completion.mutateAsync(id);
      return true;
    } catch {
      return false;
    }
  };

  const reload = () => {
    completion.reset();
    void query.refetch();
  };

  return {
    visibleItems,
    complete,
    loading: query.isLoading,
    error: denied
      ? assignmentDataStrings.denied
      : query.isError
        ? assignmentDataStrings.loadError
        : completion.isError
          ? assignmentDataStrings.completeError
          : null,
    reload: denied ? undefined : reload,
  };
}
