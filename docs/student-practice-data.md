# Student practice data

Student preparation uses the existing exam and study plan records. A student can
start with an account and a profile, with no class, school, teacher or parent.
The browser sends learning text only to the application API. The deterministic
practice flow makes no requests to an AI provider.

## Ownership and relationships

```mermaid
erDiagram
    User |o--o| Student : identifies
    Class |o--o{ Student : enrolls
    User ||--o{ ParentStudent : requests
    Student ||--o{ ParentStudent : approves
    Student ||--o{ Exam : owns
    Class |o--o{ Exam : schedules
    Exam ||--o{ ExamTopic : covers
    Exam ||--o{ StudyPlan : has
    User ||--o{ StudyPlan : authors
    ExamTopic ||--o| LearningSource : contains
    StudyPlan ||--o{ PracticeSession : records
    PracticeSession ||--|{ PracticeQuestion : presents
    ExamTopic ||--o{ PracticeQuestion : assesses
    LearningSource |o--o{ PracticeQuestion : supplies
    PracticeQuestion ||--o| PracticeAttempt : receives
```

The session middleware resolves the account role and its unique `Student.userId`
binding. Only `STUDENT` accounts with a profile may enter `/api/prep`. Queries
scope independent exams to that profile. Starting sessions and answering
questions also require the account to be the study plan's author. Requests
cannot choose an owner or submit a grade. Missing records and records owned
by another student produce the same 404 response.

The [parent linking lifecycle](../backend/docs/parent-linking.md) maintains a
unique parent/student pair with pending, verified and revoked states. The
verification and revocation timestamps and actor IDs record who made each
decision. A student/status index supports lookups. A verified relationship,
even with both sharing flags enabled, grants no access to this API. Any parent
summary must use a separate consent-checked aggregate projection. Keep
student text, prompts, selected answers and raw activity private.

## API

All paths below are relative to `/api/prep`. The [response types](../backend/src/types/exam-prep.ts)
are shared with the frontend.

| Method and path | Input | Successful result |
| --- | --- | --- |
| `GET /exams` | Session cookie | Owned exams with topics, current text, counts, last activity and session history |
| `POST /exams` | `title`, `subject`, `date`, `topics` | 201 with the exam, ordered topics and an empty history |
| `PUT /topics/:topicId/source` | `text` | 204 after saving or replacing the topic's text |
| `DELETE /topics/:topicId/source` | No body | 204 after removing any saved text |
| `POST /exams/:examId/sessions` | Empty object | 201 with a fresh session and questions without answer keys |
| `POST /sessions/:sessionId/attempts` | `questionId`, zero-based `answerIndex` | Correctness, expected index and explanation |

The title is limited to 120 characters, subject and each topic to 80, and
plain text to 5,000. Exams require 1–12 distinct, nonblank topics. Dates use
`YYYY-MM-DD` and must be today or later in Asia/Jerusalem. Storage uses UTC
midnight to preserve the selected calendar date. The API returns 400 for
invalid input, 401 for missing authentication and 403 for an ineligible role.

The [question bank](../backend/src/services/practice-questions.ts) matches five
Hebrew topic names. A topic with at least three distinct words of pasted
material also yields an exact-word recall question. If no topic qualifies,
starting a session returns 422 and writes nothing. Personal text stays in one
source record per topic. Replacement or removal deletes that record and
clears old question references. Question rows store position, topic, scoring
key and a general explanation. They do not duplicate pasted text in prompts
or options.

Each start creates fresh question IDs. An attempt's primary key is its
session-specific question ID. Retrying an identical submission returns the
same feedback. Changing a submitted answer returns 409. A restart preserves
earlier attempts and unanswered questions. History counts submitted answers
across sessions and derives completion from the final answer timestamp only
when every question was answered. A topic with no attempts remains unassessed.
The evidence measures practice performance only. It cannot predict an exam grade.

## Migration and synthetic checks

Apply `20261210000000_independent_exam_practice` through the
[existing deployment procedure](../backend/prisma/README.md). Back up the
database and rehearse on a disposable copy before rollout. The migration
keeps the existing school foreign keys, all rows and their identities. A
database constraint requires either all three school references or a private
subject with none of those references. School subjects remain separate from
student-entered labels. Legacy exam topics receive position zero, with ID
as a stable tie breaker. In-memory demo records remain separate. No links
are granted and no demo identity is assigned to an account.

For rollback, revert the application first and retain the additive schema.
Restoring mandatory school columns requires exporting and deliberately
migrating independent records first. Do not reset a populated database.

Run `npm --prefix backend test` for request validation, authorization and
grading. For PostgreSQL, set `TEST_DATABASE_URL` to a disposable local database
named `education_web_test` and run `npm run test:integration`. The test runner
creates and removes randomly named schemas. The [practice fixtures](../backend/tests/integration/prep.test.ts)
create independent students and a linked synthetic parent. They exercise
cross-account denial, repeated sessions, reconnection, source deletion and
progress. The [migration rehearsal](../backend/tests/integration/parent-links-migration.test.ts)
checks that existing school exams and topics survive the upgrade.
