"use client";

import { useQuery } from "@tanstack/react-query";
import { getProjectUsers } from "@/actions/users";

export function useProjectUsers(projectId: string) {
  const { data = [], isLoading, error } = useQuery({
    queryKey: ["project-users", projectId],
    queryFn: async () => {
      if (!projectId) return [] as Array<{ id: string; name: string; email: string }>;
      return await getProjectUsers(projectId, true);
    },
    enabled: !!projectId,
    staleTime: 0,
    gcTime: 0,
    refetchOnMount: true,
  });

  return { users: data, isLoading, error };
}
