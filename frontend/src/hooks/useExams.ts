import { useQuery } from "@tanstack/react-query";
import type { AuthUser } from "../services/authService";
import { examsService } from "../services/examsService";

export function useExams(user: AuthUser) {
  const enabled = user.role === "STUDENT";
  const query = useQuery({
    queryKey: ["exams", user.id, user.role],
    queryFn: ({ signal }) => examsService.list({}, signal),
    enabled,
    retry: false,
  });

  return {
    exams: query.isError ? [] : (query.data ?? []),
    loading: query.isLoading,
    error: !enabled || query.isError,
    onRetry: enabled ? () => void query.refetch() : undefined,
  };
}
