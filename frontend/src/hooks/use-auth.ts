"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";

import {
  changePassword,
  fetchMe,
  login,
  logout,
  logoutEverywhere,
  type AdminIdentity,
} from "@/lib/api/auth";
import { ApiError } from "@/lib/api-error";
import { queryKeys } from "@/lib/query-keys";

/**
 * Current admin identity.
 *
 * `retry: false` matters here: a 401 is the normal answer for a signed-out
 * visitor, and retrying it only delays showing the login form.
 */
export function useMe(initialData?: AdminIdentity) {
  return useQuery({
    queryKey: queryKeys.auth.me(),
    queryFn: async () => (await fetchMe()).admin,
    ...(initialData ? { initialData } : {}),
    retry: false,
    staleTime: 5 * 60_000,
    refetchOnWindowFocus: true,
  });
}

export function useLogin() {
  const queryClient = useQueryClient();
  const router = useRouter();

  return useMutation({
    mutationFn: login,
    onSuccess: ({ admin }) => {
      queryClient.setQueryData(queryKeys.auth.me(), admin);
      // The dashboard guard runs on the server and reads the cookie, so the
      // route tree has to be refreshed rather than just navigated to.
      router.refresh();
    },
  });
}

/** Clear every cached query on sign-out, not just the identity. */
function useSignOutMutation(mutationFn: () => Promise<{ signedOut: boolean }>) {
  const queryClient = useQueryClient();
  const router = useRouter();

  return useMutation({
    mutationFn,
    onSettled: () => {
      // Admin data must not survive into the next session in this tab —
      // including anything an unauthenticated visitor should never see.
      queryClient.clear();
      router.replace("/admin/login");
      router.refresh();
    },
  });
}

export function useLogout() {
  return useSignOutMutation(logout);
}

export function useLogoutEverywhere() {
  return useSignOutMutation(logoutEverywhere);
}

export function useChangePassword() {
  const queryClient = useQueryClient();
  const router = useRouter();

  return useMutation({
    mutationFn: changePassword,
    onSuccess: () => {
      // A password change revokes every session including this one.
      queryClient.clear();
      router.replace("/admin/login?reason=password-changed");
      router.refresh();
    },
  });
}

/** Field-level messages from a validation error, keyed by field name. */
export function fieldErrors(error: unknown): Record<string, string> {
  if (!(error instanceof ApiError) || !error.details) return {};

  return Object.fromEntries(
    error.details.map((detail) => [detail.path.replace(/^body\./, ""), detail.message]),
  );
}
