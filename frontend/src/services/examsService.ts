import type { Exam } from "../types/domain";
import { apiRequest } from "./apiClient";

export const examsService = {
  list: (filters: { classId?: string } = {}, signal?: AbortSignal) => {
    const query = new URLSearchParams(filters).toString();
    return apiRequest<Exam[]>(`/exams${query ? `?${query}` : ""}`, { signal });
  },
};
