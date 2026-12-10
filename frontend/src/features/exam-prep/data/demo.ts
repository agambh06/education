import {
  gradeAnswer,
  type PracticeQuestion,
  practiceQuestions,
} from "../../../../../backend/src/services/practice-questions";
import { ApiError } from "../../../services/apiClient";
import type { PrepExam, PrepService } from "../service";

// The demo lives only for the lifetime of this workspace. Never seed it with account data.
export function createPrepDemo(): PrepService {
  const exams: PrepExam[] = [];
  const questions = new Map<string, PracticeQuestion>();
  let nextId = 0;
  const id = () => String(++nextId);

  return {
    list: async () => structuredClone(exams),
    create: async (input) => {
      const exam: PrepExam = {
        ...input,
        id: id(),
        topics: input.topics.map((name) => ({
          id: id(),
          name,
          text: null,
          attempted: 0,
          correct: 0,
          lastPracticedAt: null,
        })),
        history: [],
      };
      exams.unshift(exam);
      return structuredClone(exam);
    },
    saveSource: async (topicId, text) => {
      const topic = exams.flatMap((exam) => exam.topics).find((topic) => topic.id === topicId);
      if (!topic) throw new ApiError(404);
      topic.text = text;
    },
    start: async (examId) => {
      const exam = exams.find((item) => item.id === examId);
      if (!exam) throw new ApiError(404);
      const items = practiceQuestions(exam.topics);
      if (!items.length) throw new ApiError(422);
      const sessionId = id();
      exam.history.unshift({
        id: sessionId,
        startedAt: new Date().toISOString(),
        completedAt: null,
        total: items.length,
        attempted: 0,
        correct: 0,
      });
      questions.clear();
      return {
        id: sessionId,
        questions: items.map((item) => {
          const questionId = id();
          questions.set(questionId, item);
          return { id: questionId, topicId: item.topicId, prompt: item.prompt, options: item.options };
        }),
      };
    },
    answer: async (sessionId, questionId, answerIndex) => {
      const question = questions.get(questionId);
      const exam = exams.find((item) => item.history[0]?.id === sessionId);
      const topic = exam?.topics.find((item) => item.id === question?.topicId);
      if (!question || !exam || !topic) throw new ApiError(404);
      const feedback = gradeAnswer(question, answerIndex);
      questions.delete(questionId);
      const history = exam.history[0];
      topic.lastPracticedAt = new Date().toISOString();
      topic.attempted++;
      history.attempted++;
      if (feedback.correct) {
        topic.correct++;
        history.correct++;
      }
      if (history.attempted === history.total) history.completedAt = topic.lastPracticedAt;
      return feedback;
    },
  };
}
