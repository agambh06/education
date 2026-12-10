// Shared with the local demo. Keep this module free of server dependencies.
export const prepLimits = { title: 120, subject: 80, topic: 80, topics: 12, text: 5000 } as const;

export function prepToday() {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Jerusalem" }).format(new Date());
}

export interface PracticeQuestion {
  topicId: string;
  fromSource?: boolean;
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface PracticeFeedback {
  correct: boolean;
  correctIndex: number;
  explanation: string;
}

type QuestionTemplate = Omit<PracticeQuestion, "topicId">;

const curated = new Map<string, QuestionTemplate>([
  [
    "כוכבי לכת",
    {
      prompt: "איזה כוכב לכת הוא הקרוב ביותר לשמש?",
      options: ["נוגה", "כוכב חמה", "מאדים"],
      correctIndex: 1,
      explanation: "כוכב חמה הוא הראשון בסדר כוכבי הלכת מהשמש. אחריו נמצאים נוגה וכדור הארץ.",
    },
  ],
  [
    "סיבוב כדור הארץ",
    {
      prompt: "מה גורם לחילופי היום והלילה בכדור הארץ?",
      options: ["סיבוב כדור הארץ סביב צירו", "הקפת כדור הארץ סביב השמש", "תנועת הירח"],
      correctIndex: 0,
      explanation: "בסיבוב סביב הציר, כל אזור פונה לסירוגין אל השמש ואז הרחק ממנה.",
    },
  ],
  [
    "מערכת השמש",
    {
      prompt: "מה מחזיק את כוכבי הלכת במסלולם סביב השמש?",
      options: ["אור השמש", "הרוח הסולארית", "כוח הכבידה של השמש"],
      correctIndex: 2,
      explanation: "כוח הכבידה של השמש משנה את כיוון תנועתם של כוכבי הלכת וכך שומר אותם במסלול.",
    },
  ],
  [
    "שברים",
    {
      prompt: "איזה שבר שווה לחצי?",
      options: ["שתי חמישיות", "שלוש שישיות", "שלושה רבעים"],
      correctIndex: 1,
      explanation: "כשמחלקים את המונה ואת המכנה של שלוש שישיות בשלוש מקבלים חצי.",
    },
  ],
  [
    "אחוזים",
    {
      prompt: "כמה הם עשרים וחמישה אחוזים מתוך שמונים?",
      options: ["20", "25", "40"],
      correctIndex: 0,
      explanation: "עשרים וחמישה אחוזים הם רבע. שמונים לחלק לארבע הם עשרים.",
    },
  ],
]);

function missingWord(text: string): QuestionTemplate | undefined {
  // Ask for the original wording only. Do not infer facts from arbitrary pasted material.
  const words = new Map<string, number>();
  for (const match of text.matchAll(/[\p{L}\p{N}][\p{L}\p{M}\p{N}]*/gu)) {
    if (!words.has(match[0])) words.set(match[0], match.index);
    if (words.size === 3) break;
  }
  if (words.size < 3) return;
  const options = [...words.keys()];
  const answer = options.reduce((longest, word) => (word.length > longest.length ? word : longest));
  const start = words.get(answer) ?? 0;
  const before = text.slice(Math.max(0, start - 90), start);
  const after = text.slice(start + answer.length, start + answer.length + 90);
  return {
    prompt: `איזו מילה חסרה בקטע שהוספת? ״${before}____${after}״`,
    options,
    correctIndex: options.indexOf(answer),
    explanation: "התשובה משלימה את הנוסח המקורי של הקטע מחומר הלימוד שלך.",
  };
}

export function practiceQuestions(
  topics: readonly { id: string; name: string; text: string | null }[],
): PracticeQuestion[] {
  const questions: PracticeQuestion[] = [];
  for (const topic of topics) {
    const fromText = topic.text && missingWord(topic.text);
    if (fromText) questions.push({ topicId: topic.id, fromSource: true, ...fromText });
    const template = curated.get(topic.name.trim());
    if (template) questions.push({ topicId: topic.id, ...template });
  }
  return questions;
}

export function gradeAnswer(
  { correctIndex, explanation }: Pick<PracticeQuestion, "correctIndex" | "explanation">,
  answerIndex: number,
): PracticeFeedback {
  return { correct: answerIndex === correctIndex, correctIndex, explanation };
}
