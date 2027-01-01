import { refreshAccessToken, SpotifyAuthError } from "@/api/integrations/spotify/spotify.client";
import type { SpotifyTokenResponse } from "@/api/integrations/spotify/spotify.types";
import { logger } from "@/config/logger";
import { encryptSecret, tryDecryptSecret } from "@/lib/crypto";
import { prisma } from "@/lib/prisma";
import { ApiError } from "@/utils/api-error";

/**
 * Spotify token lifecycle.
 *
 * Tokens live in the `Integration` row, encrypted at rest. The access token
 * expires hourly and is refreshed automatically; the refresh token is
 * long-lived and is the thing that actually must not leak.
 *
 * Nothing here is ever returned to a controller — callers receive data derived
 * from an API call, never the credential used to make it.
 */

const PROVIDER = "SPOTIFY" as const;

/**
 * Refresh this long before actual expiry.
 *
 * Without the margin, a token that passes the check and then expires during
 * the request produces a spurious 401 and a wasted round trip.
 */
const EXPIRY_MARGIN_MS = 60_000;

/**
 * In-flight refresh, shared across concurrent callers.
 *
 * Spotify may rotate the refresh token when one is used. Two simultaneous
 * refreshes could therefore race and persist the loser's token, leaving the
 * stored value invalid. One refresh at a time removes that entirely.
 */
let refreshInFlight: Promise<string> | null = null;

export interface SpotifyConnectionState {
  connected: boolean;
  status: "NOT_CONFIGURED" | "CONNECTED" | "ERROR";
  accountLabel: string | null;
  lastSyncedAt: Date | null;
  lastError: string | null;
  /** Scopes the stored grant actually carries, as granted by Spotify. */
  scopes: string[];
}

/** Spotify returns the granted scopes as one space-separated string. */
function parseScopes(scope: string | null | undefined): string[] {
  return scope ? scope.split(/\s+/).filter(Boolean) : [];
}

export async function getConnectionState(): Promise<SpotifyConnectionState> {
  const row = await prisma.integration.findUnique({ where: { provider: PROVIDER } });

  return {
    connected: Boolean(row?.refreshToken) && row?.status === "CONNECTED",
    status: row?.status ?? "NOT_CONFIGURED",
    accountLabel: row?.accountLabel ?? null,
    lastSyncedAt: row?.lastSyncedAt ?? null,
    // The stored message can name an upstream failure; it is only ever shown
    // in the dashboard, never on a public endpoint.
    lastError: row?.lastError ?? null,
    scopes: parseScopes(row?.scope),
  };
}

/**
 * Scopes on the stored grant.
 *
 * Read separately from `getConnectionState` because the player endpoint needs
 * only this, on every poll. Spotify never widens an existing grant on refresh,
 * so a token issued before the control scopes were added keeps serving reads
 * and 403s on every command — this is how that is reported as "reconnect"
 * rather than as a failure.
 */
export async function getGrantedScopes(): Promise<string[]> {
  const row = await prisma.integration.findUnique({
    where: { provider: PROVIDER },
    select: { scope: true, refreshToken: true },
  });

  if (!row?.refreshToken) return [];
  return parseScopes(row.scope);
}

/** Persist the result of an authorization or refresh. */
export async function storeTokens(
  tokens: SpotifyTokenResponse,
  options: { accountLabel?: string | null } = {},
): Promise<void> {
  const expiresAt = new Date(Date.now() + tokens.expires_in * 1000);

  const data = {
    status: "CONNECTED" as const,
    accessToken: encryptSecret(tokens.access_token),
    tokenExpiresAt: expiresAt,
    scope: tokens.scope ?? null,
    lastError: null,
    lastSyncedAt: new Date(),
    // Spotify omits refresh_token on refresh when it is unchanged, so only
    // overwrite when a new one actually arrives.
    ...(tokens.refresh_token ? { refreshToken: encryptSecret(tokens.refresh_token) } : {}),
    ...(options.accountLabel !== undefined ? { accountLabel: options.accountLabel } : {}),
  };

  await prisma.integration.upsert({
    where: { provider: PROVIDER },
    create: { provider: PROVIDER, ...data },
    update: data,
  });
}

/**
 * Record a transient upstream failure.
 *
 * Deliberately does NOT touch `status`. A rate limit, a timeout or a brief
 * Spotify outage says nothing about whether the stored credentials are still
 * valid — and flipping to ERROR on a single bad request left the integration
 * permanently reporting "not connected", despite a perfectly good refresh
 * token sitting in the row, until it was repaired by hand.
 *
 * Credentials that are genuinely dead go through `invalidateConnection`,
 * which is the only path that sets ERROR.
 */
export async function markError(message: string): Promise<void> {
  await prisma.integration.updateMany({
    where: {
      provider: PROVIDER,
    },
    data: {
      lastError: message.slice(0, 500),
    },
  });
}

/**
 * Clear stored credentials and require re-authorization.
 *
 * Called when Spotify rejects the refresh token outright — typically because
 * Harsh revoked app access, or the account password changed.
 */
export async function invalidateConnection(reason: string): Promise<void> {
  logger.warn({ reason }, "Spotify connection invalidated; re-authorization required");

  await prisma.integration.updateMany({
    where: { provider: PROVIDER },
    data: {
      status: "ERROR",
      accessToken: null,
      refreshToken: null,
      tokenExpiresAt: null,
      lastError: `${reason} Re-authorize at /api/integrations/spotify/auth.`,
    },
  });
}

export async function disconnect(): Promise<void> {
  await prisma.integration.updateMany({
    where: { provider: PROVIDER },
    data: {
      status: "NOT_CONFIGURED",
      accessToken: null,
      refreshToken: null,
      tokenExpiresAt: null,
      scope: null,
      accountLabel: null,
      lastError: null,
    },
  });
}

/**
 * A usable access token, refreshing first if necessary.
 *
 * Throws `ApiError.notConfigured` when the integration has never been
 * authorized — which the service layer turns into a graceful "not connected"
 * card rather than an error.
 */
export async function getValidAccessToken(): Promise<string> {
  const row = await prisma.integration.findUnique({ where: { provider: PROVIDER } });

  if (!row?.refreshToken) {
    throw ApiError.notConfigured(
      "Spotify has not been authorized yet. Visit /api/integrations/spotify/auth to connect it.",
    );
  }

  const stillValid =
    row.accessToken &&
    row.tokenExpiresAt &&
    row.tokenExpiresAt.getTime() - EXPIRY_MARGIN_MS > Date.now();

  if (stillValid) {
    const accessToken = tryDecryptSecret(row.accessToken);
    if (accessToken) return accessToken;

    // Undecryptable usually means ENCRYPTION_KEY changed. Fall through and
    // refresh rather than failing the request.
    logger.warn("Stored Spotify access token could not be decrypted; refreshing");
  }

  // Join an in-flight refresh instead of starting a competing one.
  refreshInFlight ??= performRefresh(row.refreshToken).finally(() => {
    refreshInFlight = null;
  });

  return refreshInFlight;
}

async function performRefresh(encryptedRefreshToken: string): Promise<string> {
  const refreshToken = tryDecryptSecret(encryptedRefreshToken);

  if (!refreshToken) {
    await invalidateConnection("The stored Spotify refresh token could not be decrypted.");
    throw ApiError.notConfigured(
      "The stored Spotify credentials are unreadable. Re-authorize the integration.",
    );
  }

  try {
    const tokens = await refreshAccessToken(refreshToken);
    await storeTokens(tokens);
    logger.debug("Refreshed Spotify access token");
    return tokens.access_token;
  } catch (error) {
    if (error instanceof SpotifyAuthError) {
      await invalidateConnection(`Spotify rejected the refresh token: ${error.message}.`);
      throw ApiError.notConfigured(
        "Spotify access was revoked. Re-authorize the integration to restore it.",
      );
    }
    throw error;
  }
}
