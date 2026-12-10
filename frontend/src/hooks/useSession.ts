import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError } from "../services/apiClient";
import { type AuthUser, authService } from "../services/authService";

const sessionKey = ["session"] as const;

export function useSession() {
  const client = useQueryClient();
  const session = useQuery({
    queryKey: sessionKey,
    queryFn: async ({ signal }) => {
      try {
        return (await authService.current(signal)).user;
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) return null;
        throw error;
      }
    },
    staleTime: Infinity,
    retry: false,
  });
  const setUser = (user: AuthUser | null) => {
    client.removeQueries({ predicate: (query) => query.queryKey[0] !== sessionKey[0] });
    client.setQueryData(sessionKey, user);
  };
  const logout = useMutation({
    mutationFn: authService.logout,
    retry: false,
    onSuccess: () => setUser(null),
  });

  return { session, setUser, logout };
}
