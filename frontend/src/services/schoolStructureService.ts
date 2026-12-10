import type { SchoolClass, Student, Subject } from "../types/domain";
import { apiRequest } from "./apiClient";

export const schoolStructureService = {
  listStudents: () => apiRequest<Student[]>("/students"),
  listClasses: (signal?: AbortSignal) => apiRequest<SchoolClass[]>("/classes", { signal }),
  listSubjects: () => apiRequest<Subject[]>("/subjects"),
};
