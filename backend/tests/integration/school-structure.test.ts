import { randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { afterAll, expect, inject, it } from "vitest";
import { createParentLinksService } from "../../src/services/parent-links.js";
import { createSchoolStructureService } from "../../src/services/school-structure.js";

const db = new PrismaClient({ datasourceUrl: inject("testDatabaseUrl") });
afterAll(() => db.$disconnect());

it("scopes real classes, subjects and students to school roles and current verified links", async () => {
  const now = new Date();
  const addUser = (role: "STUDENT" | "TEACHER" | "PARENT" | "ADMIN") =>
    db.user.create({
      data: {
        email: `${randomUUID()}@school-scope.example.test`,
        firstName: "Synthetic",
        lastName: role,
        role,
        accountVerifiedAt: now,
      },
    });
  const [learner, other, teacher, otherTeacher, parent, admin] = await Promise.all([
    addUser("STUDENT"),
    addUser("STUDENT"),
    addUser("TEACHER"),
    addUser("TEACHER"),
    addUser("PARENT"),
    addUser("ADMIN"),
  ]);
  const year = await db.schoolYear.create({ data: { name: "Coverage audit year", startsOn: now, endsOn: now } });
  const classes = await Promise.all(
    ["Cedar", "Pine"].map((name) => db.class.create({ data: { name, schoolYearId: year.id } })),
  );
  const [cedar, pine] = classes;
  const [history, music] = await Promise.all(
    ["Coverage history", "Coverage music"].map((name) => db.subject.create({ data: { name } })),
  );
  await db.teachingAssignment.createMany({
    data: [
      { classId: cedar.id, subjectId: history.id, teacherId: teacher.id },
      { classId: pine.id, subjectId: music.id, teacherId: otherTeacher.id },
    ],
  });
  const student = await db.student.create({
    data: {
      userId: learner.id,
      classId: cedar.id,
      firstName: "Cedar",
      lastName: "Learner",
      parentLinkConsentRequirement: "SELF_CONSENT",
    },
  });
  const otherStudent = await db.student.create({
    data: { userId: other.id, classId: pine.id, firstName: "Pine", lastName: "Learner" },
  });
  const school = createSchoolStructureService(db);
  const teacherScope = { userId: teacher.id, role: "TEACHER" } as const;
  const studentScope = { userId: learner.id, role: "STUDENT", studentId: student.id } as const;
  const parentScope = { userId: parent.id, role: "PARENT" } as const;
  const adminScope = { userId: admin.id, role: "ADMIN" } as const;

  expect(await school.listClasses(teacherScope, year.id)).toEqual([{ id: cedar.id, name: "Cedar", studentCount: 1 }]);
  expect(await school.listStudents(teacherScope, pine.id)).toEqual([]);
  expect(await school.listStudents(teacherScope, cedar.id)).toEqual([
    { id: student.id, firstName: "Cedar", lastName: "Learner", classId: cedar.id },
  ]);
  expect(await school.listSubjects(teacherScope, cedar.id)).toEqual([{ id: history.id, name: history.name }]);
  expect(await school.listSubjects(teacherScope, pine.id)).toEqual([]);
  expect(await school.listStudents(studentScope, pine.id)).toEqual([]);
  expect(await school.listSubjects(studentScope)).toEqual([{ id: history.id, name: history.name }]);
  expect(await school.listClasses({ userId: other.id, role: "STUDENT" })).toEqual([]);
  expect(await school.listClasses(adminScope, year.id)).toHaveLength(2);
  expect(await school.listSubjects(adminScope, pine.id)).toEqual([{ id: music.id, name: music.name }]);
  expect(await school.listStudents(adminScope, pine.id)).toMatchObject([{ id: otherStudent.id }]);

  const links = createParentLinksService(db);
  const { token } = await links.createInvitation(learner.id);
  const pending = await links.requestLink(parent.id, token);
  expect(await school.listStudents(parentScope)).toEqual([]);
  await links.approve(learner.id, pending.id, true);
  expect(await school.listClasses(parentScope, year.id)).toMatchObject([{ id: cedar.id }]);
  expect(await school.listSubjects(parentScope, cedar.id)).toEqual([{ id: history.id, name: history.name }]);
  expect(await school.listStudents(parentScope, pine.id)).toEqual([]);
  await links.revoke(learner.id, pending.id);
  expect(await school.listClasses(parentScope, year.id)).toEqual([]);
  expect(await school.listSubjects(parentScope, cedar.id)).toEqual([]);
});
