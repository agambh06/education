import type { Exam } from "../types/domain";
import { apiRequest } from "./apiClient";

export interface ExamApiRecord {
  id: string;
  title: string;
  subject: string;
  studentId: string;
  classId: string;
  published: boolean;
  topics: string[];
  studyTasks: { id: string; title: string; scheduledFor: string; durationMins: number; completed: boolean }[];
}

export const examsService = {
  async list(studentId?: string) {
    const records = await apiRequest<ExamApiRecord[]>(
      `/exams${studentId ? `?studentId=${encodeURIComponent(studentId)}` : ""}`,
    );
    return records.filter((exam) => exam.published);
  },
};

export function toExam(record: ExamApiRecord): Exam {
  return { id: record.id, title: record.title, subject: record.subject, studentId: record.studentId };
}
