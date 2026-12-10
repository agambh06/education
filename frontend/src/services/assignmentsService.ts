import type { Assignment } from "../types/domain";
import { apiRequest } from "./apiClient";

export interface AssignmentApiRecord {
  id: string;
  title: string;
  subject: string;
  studentId: string;
  status: "TODO" | "COMPLETED" | "OVERDUE";
  dueAt: string;
}

export const assignmentsService = {
  list: (studentId?: string) =>
    apiRequest<AssignmentApiRecord[]>(`/assignments${studentId ? `?studentId=${encodeURIComponent(studentId)}` : ""}`),
  markComplete: (id: string) => apiRequest<AssignmentApiRecord>(`/assignments/${id}/complete`, { method: "PATCH" }),
};

export function toAssignment(record: AssignmentApiRecord): Assignment {
  const status = { TODO: "לביצוע", COMPLETED: "הושלם", OVERDUE: "באיחור" } as const;
  const dueDate = new Date(record.dueAt);
  return {
    ...record,
    dueLabel: Number.isNaN(dueDate.getTime())
      ? record.dueAt
      : new Intl.DateTimeFormat("he-IL", { dateStyle: "medium", timeStyle: "short" }).format(dueDate),
    status: status[record.status],
    tone: "blue",
  };
}
