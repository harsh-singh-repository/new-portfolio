import { cookies } from "next/headers";

import type { AdminIdentity } from "@/lib/api/auth";
import { serverFetch } from "@/lib/server-api";

/**
 * Resolve the signed-in admin on the server.
 *
 * The session cookie is httpOnly, so the only way to know who the visitor is
 * — on the server or the client — is to ask the API. This forwards the
 * incoming cookie to `/auth/me` and returns null for anything other than a
 * valid session.
 *
 * Verification happens on the backend, against the database. The frontend
 * never decodes or trusts the token itself, so a forged or expired cookie
 * cannot talk its way past this.
 */
export async function getServerAdmin(): Promise<AdminIdentity | null> {
  const cookieStore = await cookies();
  const header = cookieStore.toString();

  // No cookies at all: skip the round trip.
  if (!header) return null;

  try {
    const { admin } = await serverFetch<{ admin: AdminIdentity }>("/auth/me", {
      cookie: header,
      // Per-session, so it must never be cached.
      noStore: true,
    });
    return admin;
  } catch {
    // 401, a network failure, or an API that is down. In every case the
    // visitor is not authenticated as far as this request is concerned.
    return null;
  }
}
