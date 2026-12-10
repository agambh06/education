-- Retain all school references and their restrictive foreign keys. Independent
-- exams use a private label so student text never enters the school catalogue.
ALTER TABLE "Exam"
  ALTER COLUMN "classId" DROP NOT NULL,
  ALTER COLUMN "subjectId" DROP NOT NULL,
  ALTER COLUMN "teacherId" DROP NOT NULL,
  ADD COLUMN "privateSubject" TEXT,
  ADD CONSTRAINT "Exam_context_check" CHECK (
    ("privateSubject" IS NULL AND "classId" IS NOT NULL AND "teacherId" IS NOT NULL AND "subjectId" IS NOT NULL)
    OR
    ("privateSubject" IS NOT NULL AND "classId" IS NULL AND "teacherId" IS NULL AND "subjectId" IS NULL)
  );

ALTER TABLE "ExamTopic" ADD COLUMN "position" INTEGER NOT NULL DEFAULT 0;

CREATE TABLE "LearningSource" (
  "id" TEXT PRIMARY KEY,
  "topicId" TEXT NOT NULL UNIQUE REFERENCES "ExamTopic"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "text" TEXT NOT NULL CHECK (char_length("text") BETWEEN 1 AND 5000),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE "PracticeSession" (
  "id" TEXT PRIMARY KEY,
  "studyPlanId" TEXT NOT NULL REFERENCES "StudyPlan"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "PracticeSession_studyPlanId_startedAt_idx" ON "PracticeSession"("studyPlanId", "startedAt");

CREATE TABLE "PracticeQuestion" (
  "id" TEXT PRIMARY KEY,
  "sessionId" TEXT NOT NULL REFERENCES "PracticeSession"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "topicId" TEXT NOT NULL REFERENCES "ExamTopic"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "sourceId" TEXT REFERENCES "LearningSource"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  "position" INTEGER NOT NULL,
  "correctIndex" INTEGER NOT NULL CHECK ("correctIndex" BETWEEN 0 AND 2),
  "explanation" TEXT NOT NULL,
  UNIQUE ("sessionId", "position")
);
CREATE INDEX "PracticeQuestion_topicId_idx" ON "PracticeQuestion"("topicId");
CREATE INDEX "PracticeQuestion_sourceId_idx" ON "PracticeQuestion"("sourceId");

CREATE TABLE "PracticeAttempt" (
  "questionId" TEXT PRIMARY KEY REFERENCES "PracticeQuestion"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "answerIndex" INTEGER NOT NULL CHECK ("answerIndex" BETWEEN 0 AND 2),
  "correct" BOOLEAN NOT NULL,
  "attemptedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
