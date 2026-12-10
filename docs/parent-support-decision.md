# Parent support decision

## Decision

Treat parent participation as an optional support layer around the student-owned exam preparation flow. A parent may eventually offer a gentle reminder or encouragement for practice the student has chosen to do. The student remains in control of their study plan and practice.

This is a product proposal for validation, not a research-backed decision. Discovery issue [#34](https://github.com/agambh06/education/issues/34) is closed as not planned, and no interview findings are recorded here.

## Opt-in rules to validate

- A student can prepare independently; a school, class, or linked parent is not required.
- Parent support is off unless the student opts in. The student can decline or turn it off later.
- A parent suggestion is optional and can be ignored. It does not create, edit, reschedule, or complete a study task or plan.
- Any reminder should relate only to a student-selected practice intention. The student should control whether reminders are allowed and how often they may arrive.
- Before serving minors, confirm age-appropriate guardian consent, student agency, and privacy requirements.

These rules describe a candidate experience. They do not authorize building parent linking or notifications in this issue.

## Visibility and privacy boundaries

- Study plans, learning materials, practice attempts, answers, and detailed progress remain student-private by default.
- This proposal grants a parent no access to the student's study plan or practice history.
- Parent support is limited to an opt-in reminder or encouragement that the student has allowed. A future product decision must define the minimum information needed to deliver it.
- Parents cannot edit or complete student-owned study work.

## Scope boundaries

- Student study-plan and practice persistence belongs to [#31](https://github.com/agambh06/education/issues/31).
- Verified parent linking belongs to [#36](https://github.com/agambh06/education/issues/36), the read-only parent dashboard to [#37](https://github.com/agambh06/education/issues/37), and parent reminders/recommendations to [#38](https://github.com/agambh06/education/issues/38). This document does not redefine or duplicate those flows.
- This issue does not implement notification delivery or the legacy school-managed `ParentTask` flow. Do not create parent-authored tasks until discovery confirms their value.
- Existing `ParentTask`, `StudyPlan`, and `StudyTask` models remain candidates for future reuse; this decision does not require schema or application changes.

## Validation still needed

Validate whether students want parent reminders, what control they expect over timing and sharing, and where support starts to feel like surveillance. Record dissenting feedback and safeguarding concerns before treating this proposal as a product commitment.
