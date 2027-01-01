"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";

import {
  createAdminProject,
  deleteAdminProject,
  fetchAdminProfile,
  fetchAdminProjects,
  fetchAdminSocialLinks,
  reorderAdminProjects,
  saveAdminSocialLinks,
  updateAdminProfile,
  updateAdminProject,
  type ProfileInput,
  type ProjectInput,
} from "@/lib/api/admin-content";
import { queryKeys } from "@/lib/query-keys";

/**
 * Admin content hooks.
 *
 * On success each mutation invalidates the relevant admin queries and
 * refreshes the router.
 *
 * No public-cache invalidation step is needed: the public pages read their
 * content with `no-store`, so a saved change is visible on the next request
 * with nothing to flush. An earlier version cached those reads and called a
 * Server Action to purge them — it meant a saved edit could still be invisible
 * on the live site, which is the worst outcome a CMS can produce.
 */

function useContentMutation<TInput, TResult>(
  mutationFn: (input: TInput) => Promise<TResult>,
  options: {
    // `readonly` throughout: the query-key factory returns `as const` tuples,
    // which do not satisfy a mutable `unknown[][]`.
    invalidate: readonly (readonly unknown[])[];
  },
) {
  const queryClient = useQueryClient();
  const router = useRouter();

  return useMutation({
    mutationFn,
    onSuccess: async () => {
      await Promise.all(
        options.invalidate.map((queryKey) => queryClient.invalidateQueries({ queryKey })),
      );
      router.refresh();
    },
  });
}

// --- Projects --------------------------------------------------------------

export function useAdminProjects() {
  return useQuery({
    queryKey: [...queryKeys.projects.all, "admin"],
    queryFn: fetchAdminProjects,
    staleTime: 30_000,
  });
}

const PROJECT_KEYS = [[...queryKeys.projects.all, "admin"], queryKeys.admin.overview()] as const;

export function useCreateProject() {
  return useContentMutation<ProjectInput, unknown>(createAdminProject, {
    invalidate: PROJECT_KEYS,
  });
}

export function useUpdateProject() {
  return useContentMutation<{ id: string; input: Partial<ProjectInput> }, unknown>(
    ({ id, input }) => updateAdminProject(id, input),
    { invalidate: PROJECT_KEYS },
  );
}

export function useDeleteProject() {
  return useContentMutation<string, unknown>(deleteAdminProject, {
    invalidate: PROJECT_KEYS,
  });
}

export function useReorderProjects() {
  return useContentMutation<Array<{ id: string; position: number }>, unknown>(
    reorderAdminProjects,
    { invalidate: PROJECT_KEYS },
  );
}

// --- Profile ---------------------------------------------------------------

export function useAdminProfile() {
  return useQuery({
    queryKey: [...queryKeys.profile.all, "admin"],
    queryFn: fetchAdminProfile,
    staleTime: 30_000,
  });
}

export function useUpdateProfile() {
  return useContentMutation<ProfileInput, unknown>(updateAdminProfile, {
    invalidate: [[...queryKeys.profile.all, "admin"], queryKeys.admin.overview()],
  });
}

// --- Social links ----------------------------------------------------------

export function useAdminSocialLinks() {
  return useQuery({
    queryKey: [...queryKeys.socialLinks.all, "admin"],
    queryFn: fetchAdminSocialLinks,
    staleTime: 30_000,
  });
}

export function useSaveSocialLinks() {
  return useContentMutation<Parameters<typeof saveAdminSocialLinks>[0], unknown>(
    saveAdminSocialLinks,
    {
      invalidate: [[...queryKeys.socialLinks.all, "admin"], queryKeys.admin.overview()],
    },
  );
}
