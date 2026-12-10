import type { PracticeFeedback } from "../../../../backend/src/services/practice-questions";
import type { NewPrepExam, PrepExam, PrepSession } from "../../../../backend/src/types/exam-prep";
import { apiRequest } from "../../services/apiClient";

export type {
  NewPrepExam,
  PrepExam,
  PrepQuestion,
  PrepSession,
  PrepTopic,
} from "../../../../backend/src/types/exam-prep";
export type { PracticeFeedback };

export const prepService = {
  list: (signal: AbortSignal) => apiRequest<PrepExam[]>("/prep/exams", { signal }),
  create: (input: NewPrepExam) => apiRequest<PrepExam>("/prep/exams", { method: "POST", body: JSON.stringify(input) }),
  saveSource: (topicId: string, text: string | null) =>
    apiRequest<void>(
      `/prep/topics/${encodeURIComponent(topicId)}/source`,
      text === null ? { method: "DELETE" } : { method: "PUT", body: JSON.stringify({ text }) },
    ),
  start: (examId: string) =>
    apiRequest<PrepSession>(`/prep/exams/${encodeURIComponent(examId)}/sessions`, { method: "POST", body: "{}" }),
  answer: (sessionId: string, questionId: string, answerIndex: number) =>
    apiRequest<PracticeFeedback>(`/prep/sessions/${encodeURIComponent(sessionId)}/attempts`, {
      method: "POST",
      body: JSON.stringify({ questionId, answerIndex }),
    }),
};

export type PrepService = typeof prepService;
