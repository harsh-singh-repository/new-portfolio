"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";

import {
  createAdminBlog,
  deleteAdminBlog,
  fetchAdminBlogs,
  fetchAdminTags,
  updateAdminBlog,
  type BlogInput,
} from "@/lib/api/admin-blogs";
import { revalidatePublicContent } from "@/lib/api/revalidate";
import { CACHE_TAGS } from "@/lib/cache-tags";
import { queryKeys } from "@/lib/query-keys";

const BLOG_KEY = [...queryKeys.blogs.all, "admin"] as const;
const TAG_KEY = [...queryKeys.blogs.all, "admin", "tags"] as const;

export function useAdminBlogs() {
  return useQuery({
    queryKey: BLOG_KEY,
    queryFn: fetchAdminBlogs,
    staleTime: 30_000,
  });
}

export function useAdminTags() {
  return useQuery({
    queryKey: TAG_KEY,
    queryFn: fetchAdminTags,
    staleTime: 60_000,
  });
}

/**
 * Shared post-mutation handling.
 *
 * Invalidates the admin lists, purges the public blog cache so the edit is
 * live on the next request, and refreshes the router. Every blog mutation goes
 * through here, which is what keeps the purge from being forgotten.
 */
function useBlogMutation<TInput, TResult>(mutationFn: (input: TInput) => Promise<TResult>) {
  const queryClient = useQueryClient();
  const router = useRouter();

  return useMutation({
    mutationFn,
    onSuccess: async () => {
      // Before `router.refresh()`, which would otherwise re-read stale data.
      await revalidatePublicContent([CACHE_TAGS.blogs]);

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: BLOG_KEY }),
        queryClient.invalidateQueries({ queryKey: TAG_KEY }),
        queryClient.invalidateQueries({ queryKey: queryKeys.admin.overview() }),
      ]);
      router.refresh();
    },
  });
}

export function useCreateBlog() {
  return useBlogMutation<BlogInput, unknown>(createAdminBlog);
}

export function useUpdateBlog() {
  return useBlogMutation<{ id: string; input: Partial<BlogInput> }, unknown>(({ id, input }) =>
    updateAdminBlog(id, input),
  );
}

export function useDeleteBlog() {
  return useBlogMutation<string, unknown>(deleteAdminBlog);
}
