import { useEffect, useState } from "react";
import { examsService } from "../services/examsService";
import type { Exam } from "../types/domain";

export function useExams(enabled: boolean) {
  const [exams, setExams] = useState<Exam[]>([]);
  const [loadState, setLoadState] = useState<{ key: number; status: "loading" | "ready" | "error" } | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const requestKey = Number(enabled) + retryCount * 2;

  useEffect(() => {
    let active = true;
    if (!enabled)
      return () => {
        active = false;
      };
    examsService
      .list()
      .then((items) => {
        if (!active) return;
        setExams(items);
        setLoadState({ key: requestKey, status: "ready" });
      })
      .catch(() => {
        if (active) setLoadState({ key: requestKey, status: "error" });
      });
    return () => {
      active = false;
    };
  }, [enabled, requestKey]);

  const loading = enabled && (loadState?.key !== requestKey || loadState.status === "loading");
  const error = !enabled || (loadState?.key === requestKey && loadState.status === "error");
  const retry = () => {
    if (!enabled) return;
    setLoadState({ key: requestKey, status: "loading" });
    setRetryCount((count) => count + 1);
  };

  return { exams, loading, error, retry };
}
