import { useEffect, useMemo, useState } from "react";
import { ALL_STUDENTS_ID } from "../constants/app";
import { commonStrings } from "../shared/strings/common";
import type { Assignment, AssignmentStatus } from "../types/domain";
import { assignmentsService, toAssignment } from "../services/assignmentsService";

export function useAssignments(selectedStudentId: string, filter: "הכול" | AssignmentStatus) {
  const [items, setItems] = useState<Assignment[]>([]);
  const [fetchState, setFetchState] = useState<{ key: string; status: "loading" | "loaded" | "error" } | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const studentId = selectedStudentId === ALL_STUDENTS_ID ? undefined : selectedStudentId;
  useEffect(() => {
    let active = true;
    assignmentsService
      .list(studentId)
      .then((records) => {
        if (!active) return;
        setItems(records.map(toAssignment));
        setFetchState({ key: selectedStudentId, status: "loaded" });
      })
      .catch(() => {
        if (active) setFetchState({ key: selectedStudentId, status: "error" });
      });
    return () => {
      active = false;
    };
  }, [selectedStudentId, studentId, retryCount]);
  const loading = fetchState?.key !== selectedStudentId || fetchState.status === "loading";
  const error = fetchState?.key === selectedStudentId && fetchState.status === "error";
  const retry = () => {
    setFetchState({ key: selectedStudentId, status: "loading" });
    setRetryCount((current) => current + 1);
  };
  const visibleItems = useMemo(
    () =>
      items.filter(
        (item) =>
          (selectedStudentId === ALL_STUDENTS_ID || item.studentId === selectedStudentId) &&
          (filter === commonStrings.all || item.status === filter),
      ),
    [items, selectedStudentId, filter],
  );
  const complete = async (id: string): Promise<boolean> => {
    try {
      const updated = toAssignment(await assignmentsService.markComplete(id));
      setItems((current) => current.map((item) => (item.id === id ? updated : item)));
      return true;
    } catch {
      setFetchState({ key: selectedStudentId, status: "error" });
      return false;
    }
  };
  return { visibleItems, complete, loading, error, retry };
}
