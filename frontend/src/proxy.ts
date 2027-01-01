import { NextResponse, type NextRequest } from "next/server";

/**
 * Optimistic auth gate for the dashboard.
 *
 * App Router renders a layout and its page *in parallel*, so a `redirect()`
 * in the layout does not stop the page from executing — its markup still ends
 * up serialized into the redirect response. Redirecting here, before any
 * rendering starts, is what actually prevents that.
 *
 * This is deliberately only a presence check on the session cookie. It does
 * not verify the token: that requires the signing secret and a database
 * lookup, neither of which belong in a function that runs on every request.
 * Verification stays in the dashboard layout (`getServerAdmin`) and, decisively,
 * in the API itself — which authenticates every `/api/admin/*` call regardless
 * of what the frontend believes.
 *
 * So: a forged cookie gets past this and is rejected a few milliseconds later.
 * That is the intended division of labour — cheap filter here, real
 * enforcement where the data lives.
 */

const SESSION_COOKIE = process.env.NEXT_PUBLIC_SESSION_COOKIE_NAME ?? "hks_admin_session";

export function proxy(request: NextRequest) {
  const hasSession = request.cookies.has(SESSION_COOKIE);

  if (hasSession) {
    return NextResponse.next();
  }

  const loginUrl = new URL("/admin/login", request.url);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  // Everything under /admin except the login page itself, which has to stay
  // reachable while signed out.
  matcher: ["/admin", "/admin/((?!login).*)"],
};
