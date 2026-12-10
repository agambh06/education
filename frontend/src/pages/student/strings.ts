export const studentStrings = {
  eyebrow: "משימות ומבחנים",
  title: "היום שלי",
  openPrep: "התחלת הכנה למבחן",
  completionSummary: (completed: number, total: number) =>
    `${completed} מתוך ${total} משימות הושלמו — ממשיכים בקצב שלך.`,
  taskHeading: "מה עושים היום?",
  taskSubheading: "צעדים קטנים שמקרבים אותך למטרה.",
  upcomingExams: "מבחנים קרובים",
  examsLoading: "טוען מבחנים...",
  examsError: "לא ניתן לטעון את המבחנים כרגע.",
  examsEmpty: "אין מבחנים קרובים.",
  preparation: (percentage: number) => `התקדמות בהכנה: ${percentage}%`,
} as const;
