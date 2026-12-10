import { useCallback, useEffect, useMemo, useState } from "react";
import { assignmentDataStrings } from "../components/assignments/strings";
import { ALL_STUDENTS_ID } from "../constants/app";
import { assignmentsService } from "../services/assignmentsService";
import { commonStrings } from "../shared/strings/common";
import type { Assignment, AssignmentStatus } from "../types/domain";

export function useAssignments(
  selectedStudentId: string,
  filter: "הכול" | AssignmentStatus,
  selectedStudentName?: string,
) {
  const [items, setItems] = useState<Assignment[]>([]);
  const [fetchState, setFetchState] = useState<{ key: number; status: "ready" | "error" } | null>(null);
  const [requestKey, setRequestKey] = useState(0);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    assignmentsService
      .list()
      .then((assignments) => {
        if (!active) return;
        setItems(assignments);
        setFetchState({ key: requestKey, status: "ready" });
      })
      .catch(() => {
        if (active) setFetchState({ key: requestKey, status: "error" });
      });
    return () => {
      active = false;
    };
  }, [requestKey]);

  const loading = fetchState?.key !== requestKey;
  const error =
    fetchState?.key === requestKey && fetchState.status === "error" ? assignmentDataStrings.loadError : actionError;
  const reload = useCallback(() => {
    setActionError(null);
    setRequestKey((key) => key + 1);
  }, []);
  const visibleItems = useMemo(
    () =>
      items.filter(
        (item) =>
          (selectedStudentId === ALL_STUDENTS_ID ||
            item.studentId === selectedStudentId ||
            (selectedStudentName !== undefined && item.studentName.startsWith(selectedStudentName))) &&
          (filter === commonStrings.all || item.status === filter),
      ),
    [items, selectedStudentId, selectedStudentName, filter],
  );
  const complete = async (id: string) => {
    setActionError(null);
    try {
      const updated = await assignmentsService.markComplete(id);
      setItems((current) => current.map((item) => (item.id === id ? updated : item)));
      return true;
    } catch {
      setActionError(assignmentDataStrings.completeError);
      return false;
    }
  };

  return { visibleItems, complete, loading, error, reload };
}
