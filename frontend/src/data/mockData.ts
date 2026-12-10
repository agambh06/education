import type { Parent, SchoolClass, Student, Teacher } from "../types/domain";
export const currentParent: Parent = {
  id: "parent-1",
  firstName: "אגם",
  lastName: "כהן",
  role: "parent",
  email: "agam@example.com",
  initials: "אכ",
  studentIds: ["noa", "daniel"],
};
export const currentTeacher: Teacher = {
  id: "teacher-1",
  firstName: "יעל",
  lastName: "לוי",
  role: "teacher",
  email: "yael@example.com",
  initials: "יל",
  subject: "מתמטיקה",
  classIds: ["6a", "6b", "5a"],
};
export const students: Student[] = [
  { id: "noa", firstName: "נועה", lastName: "כהן", classId: "6a" },
  { id: "daniel", firstName: "דניאל", lastName: "כהן", classId: "3b" },
];
export const classes: SchoolClass[] = [
  { id: "6a", name: "מתמטיקה · כיתה ו׳1", studentCount: 28 },
  { id: "6b", name: "מתמטיקה · כיתה ו׳2", studentCount: 26 },
  { id: "5a", name: "סדנת מתמטיקה · כיתה ה׳", studentCount: 24 },
];
