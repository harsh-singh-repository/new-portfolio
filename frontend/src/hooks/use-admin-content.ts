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
import { revalidatePublicContent } from "@/lib/api/revalidate";
import { CACHE_TAGS, type CacheTag } from "@/lib/cache-tags";
import { queryKeys } from "@/lib/query-keys";

/**
 * Admin content hooks.
 *
 * On success each mutation invalidates the relevant admin queries, purges the
 * public cache tags it touched, and refreshes the router.
 *
 * The purge is part of this shared wrapper rather than something each mutation
 * remembers to do. That placement is the point: an earlier version of this
 * codebase cached the public reads, lost track of which mutations had to purge
 * what, and was reverted to `no-store` because a saved edit could stay
 * invisible on the live site. Routing every mutation through here means a new
 * one cannot be added without its purge — `tags` is required, so forgetting it
 * is a type error rather than a silent staleness bug.
 */

function useContentMutation<TInput, TResult>(
  mutationFn: (input: TInput) => Promise<TResult>,
  options: {
    // `readonly` throughout: the query-key factory returns `as const` tuples,
    // which do not satisfy a mutable `unknown[][]`.
    invalidate: readonly (readonly unknown[])[];
    /** Public cache tags this mutation makes stale. */
    tags: readonly CacheTag[];
  },
) {
  const queryClient = useQueryClient();
  const router = useRouter();

  return useMutation({
    mutationFn,
    onSuccess: async () => {
      // Purge before refreshing: `router.refresh()` re-renders the server
      // components, and doing that first would just re-read the stale cache.
      await revalidatePublicContent(options.tags);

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
    tags: [CACHE_TAGS.projects],
  });
}

export function useUpdateProject() {
  return useContentMutation<{ id: string; input: Partial<ProjectInput> }, unknown>(
    ({ id, input }) => updateAdminProject(id, input),
    { invalidate: PROJECT_KEYS, tags: [CACHE_TAGS.projects] },
  );
}

export function useDeleteProject() {
  return useContentMutation<string, unknown>(deleteAdminProject, {
    invalidate: PROJECT_KEYS,
    tags: [CACHE_TAGS.projects],
  });
}

export function useReorderProjects() {
  return useContentMutation<Array<{ id: string; position: number }>, unknown>(
    reorderAdminProjects,
    { invalidate: PROJECT_KEYS, tags: [CACHE_TAGS.projects] },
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
    tags: [CACHE_TAGS.profile],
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
      tags: [CACHE_TAGS.profile],
    },
  );
}
