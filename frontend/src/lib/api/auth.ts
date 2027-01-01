import { request } from "@/lib/api-client";

/**
 * Admin authentication.
 *
 * The session lives in an httpOnly cookie, so there is no token to store and
 * nothing to attach to requests — `withCredentials` on the Axios instance does
 * the work. The client discovers who it is by calling `/auth/me`.
 */

export type AdminRole = "OWNER" | "EDITOR";

export interface AdminIdentity {
  id: string;
  email: string;
  role: AdminRole;
}

export interface LoginInput {
  email: string;
  password: string;
}

export function login(input: LoginInput): Promise<{ admin: AdminIdentity }> {
  return request<{ admin: AdminIdentity }>({
    url: "/auth/login",
    method: "POST",
    data: input,
  });
}

export function logout(): Promise<{ signedOut: boolean }> {
  return request<{ signedOut: boolean }>({ url: "/auth/logout", method: "POST" });
}

export function logoutEverywhere(): Promise<{ signedOut: boolean }> {
  return request<{ signedOut: boolean }>({ url: "/auth/logout-all", method: "POST" });
}

export function fetchMe(): Promise<{ admin: AdminIdentity }> {
  return request<{ admin: AdminIdentity }>({ url: "/auth/me", method: "GET" });
}

export interface ChangePasswordInput {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

export function changePassword(
  input: ChangePasswordInput,
): Promise<{ passwordChanged: boolean; signedOut: boolean }> {
  return request<{ passwordChanged: boolean; signedOut: boolean }>({
    url: "/auth/password",
    method: "PATCH",
    data: input,
  });
}
