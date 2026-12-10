export interface NewPrepExam {
  title: string;
  subject: string;
  date: string;
  topics: string[];
}

export interface PrepTopic {
  id: string;
  name: string;
  text: string | null;
  attempted: number;
  correct: number;
  lastPracticedAt: string | null;
}

export interface PrepHistory {
  id: string;
  startedAt: string;
  completedAt: string | null;
  correct: number;
  attempted: number;
  total: number;
}

export interface PrepExam extends Omit<NewPrepExam, "topics"> {
  id: string;
  topics: PrepTopic[];
  history: PrepHistory[];
}

export interface PrepQuestion {
  id: string;
  topicId: string;
  prompt: string;
  options: string[];
}

export interface PrepSession {
  id: string;
  questions: PrepQuestion[];
}
