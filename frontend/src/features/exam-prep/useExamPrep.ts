import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useId, useState } from "react";
import { createPrepDemo } from "./data/demo";
import { type PrepExam, type PrepSession, prepService } from "./service";

export function useExamPrep(userId: string, demo: boolean) {
  const client = useQueryClient();
  const workspaceId = useId();
  const [service] = useState(() => (demo ? createPrepDemo() : prepService));
  const [selectedId, setSelectedId] = useState<string>();
  const [adding, setAdding] = useState(false);
  const [session, setSession] = useState<PrepSession>();
  const [showProgress, setShowProgress] = useState(false);
  const queryKey = ["exam-prep", "student", userId, demo ? workspaceId : "account"] as const;
  const exams = useQuery({
    queryKey,
    queryFn: ({ signal }) => service.list(signal),
    retry: false,
    gcTime: 0,
    staleTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const refresh = () => client.invalidateQueries({ queryKey, exact: true });
  const start = useMutation({
    mutationFn: service.start,
    retry: false,
    gcTime: 0,
    onSuccess: setSession,
  });
  const select = (id: string) => {
    start.reset();
    setSelectedId(id);
    setShowProgress(false);
    setAdding(false);
  };
  const onCreated = async (exam: PrepExam) => {
    await refresh();
    select(exam.id);
  };
  const exitSession = (progress: boolean) => {
    start.reset();
    setSession(undefined);
    setShowProgress(progress);
    void refresh();
  };
  return {
    service,
    exams,
    refresh,
    start,
    session,
    exitSession,
    exam: exams.data?.find((item) => item.id === selectedId) ?? exams.data?.[0],
    select,
    onCreated,
    adding,
    setAdding,
    showProgress,
    setShowProgress,
  };
}
