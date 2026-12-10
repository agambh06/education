import { useEffect, useState } from "react";
import { ALL_STUDENTS_ID } from "../constants/app";
import { examsService, toExam } from "../services/examsService";
import type { Exam } from "../types/domain";

export function useExams(selectedStudentId: string) {
  const [items, setItems] = useState<Exam[]>([]);
  const [fetchState, setFetchState] = useState<{ key: string; status: "loading" | "loaded" | "error" } | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const studentId = selectedStudentId === ALL_STUDENTS_ID ? undefined : selectedStudentId;
  useEffect(() => {
    let active = true;
    examsService
      .list(studentId)
      .then((records) => {
        if (!active) return;
        setItems(records.map(toExam));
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
  return { items, loading, error, retry };
}
