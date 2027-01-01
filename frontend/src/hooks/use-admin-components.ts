"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";

import {
  createAdminComponent,
  deleteAdminComponent,
  fetchAdminComponents,
  updateAdminComponent,
  type ComponentInput,
} from "@/lib/api/admin-components";
import { queryKeys } from "@/lib/query-keys";

const KEY = [...queryKeys.components.all, "admin"] as const;

export function useAdminComponents() {
  return useQuery({
    queryKey: KEY,
    queryFn: fetchAdminComponents,
    staleTime: 30_000,
  });
}

function useComponentMutation<TInput, TResult>(mutationFn: (input: TInput) => Promise<TResult>) {
  const queryClient = useQueryClient();
  const router = useRouter();

  return useMutation({
    mutationFn,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: KEY }),
        queryClient.invalidateQueries({ queryKey: queryKeys.admin.overview() }),
      ]);
      router.refresh();
    },
  });
}

export function useCreateComponent() {
  return useComponentMutation<ComponentInput, unknown>(createAdminComponent);
}

export function useUpdateComponent() {
  return useComponentMutation<{ id: string; input: Partial<ComponentInput> }, unknown>(
    ({ id, input }) => updateAdminComponent(id, input),
  );
}

export function useDeleteComponent() {
  return useComponentMutation<string, unknown>(deleteAdminComponent);
}
