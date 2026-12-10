import { describe, expect, it, vi } from "vitest";
import { gradeAnswer, practiceQuestions, prepToday } from "./practice-questions.js";

describe("deterministic practice", () => {
  it("uses the local school date even before midnight UTC", () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date("2026-01-01T22:30:00Z"));
      expect(prepToday()).toBe("2026-01-02");
    } finally {
      vi.useRealTimers();
    }
  });

  it("grades each curated question with exactly one correct option and a Hebrew explanation", () => {
    const names = ["כוכבי לכת", "סיבוב כדור הארץ", "מערכת השמש", "שברים", "אחוזים"];
    const topics = names.map((name) => ({ id: name, name, text: null }));
    const questions = practiceQuestions(topics);
    expect(questions.map(({ topicId }) => topicId)).toEqual(names);
    expect(questions).toEqual(practiceQuestions(topics));
    for (const question of questions) {
      expect(new Set(question.options).size).toBe(3);
      const grades = question.options.map((_, index) => gradeAnswer(question, index));
      expect(grades.filter((result) => result.correct)).toHaveLength(1);
      expect(grades[question.correctIndex]).toMatchObject({
        correct: true,
        explanation: expect.stringMatching(/[א-ת]/),
      });
    }
  });

  it("tests exact source wording and never invents an assessment from an unsupported topic", () => {
    const source = "סלע נוצר בתהליך טבעי";
    const questions = practiceQuestions([
      { id: "one", name: "גאולוגיה", text: source },
      { id: "two", name: "מקורות", text: "מילה מילה! שתי מילה" },
      { id: "three", name: "היסטוריה", text: null },
    ]);
    expect(questions).toHaveLength(1);
    const [question] = questions;
    expect(question).toMatchObject({ topicId: "one", fromSource: true });
    expect(question.prompt.replace("____", question.options[question.correctIndex])).toContain(source);
    expect(question.explanation).not.toContain(source);
  });
});
