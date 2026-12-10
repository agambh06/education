import { useQuery } from "@tanstack/react-query";
import type { AuthUser } from "../services/authService";
import { schoolStructureService } from "../services/schoolStructureService";

export function useSchoolStructure(user: AuthUser) {
  return useQuery({
    queryKey: ["classes", user.id, user.role],
    queryFn: ({ signal }) => schoolStructureService.listClasses(signal),
    enabled: user.role === "TEACHER",
    retry: false,
  });
}
