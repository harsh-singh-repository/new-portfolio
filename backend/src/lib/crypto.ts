import {
  createCipheriv,
  createDecipheriv,
  hkdfSync,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";

import { env } from "@/config/env";

/**
 * Authenticated encryption for data at rest.
 *
 * Used for the OAuth access and refresh tokens on `Integration`. Those tokens
 * grant access to Harsh's Spotify account, so a database dump — a backup, a
 * leaked snapshot, a misconfigured replica — should not hand them over in
 * readable form.
 *
 * AES-256-GCM is used rather than CBC so that tampering with a stored value is
 * detected on decrypt instead of silently producing garbage.
 */

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 12; // 96 bits, the GCM standard nonce size.
const TAG_LENGTH = 16;
const VERSION = "v1";

/**
 * Resolve the 32-byte key.
 *
 * A dedicated `ENCRYPTION_KEY` is preferred so that rotating the session
 * signing secret does not also make every stored token undecryptable. When it
 * is absent the key is derived from `JWT_SECRET` through HKDF — which at least
 * guarantees the two are not literally the same bytes, and keeps the project
 * runnable without extra setup.
 */
function resolveKey(): Buffer {
  if (env.ENCRYPTION_KEY) {
    const key = Buffer.from(env.ENCRYPTION_KEY, "base64");
    if (key.length !== 32) {
      throw new Error(
        "ENCRYPTION_KEY must decode to exactly 32 bytes. Generate one with: " +
          `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`,
      );
    }
    return key;
  }

  return Buffer.from(
    hkdfSync(
      "sha256",
      Buffer.from(env.JWT_SECRET, "utf8"),
      "hks-portfolio-salt",
      "integration-tokens",
      32,
    ),
  );
}

let cachedKey: Buffer | null = null;

function key(): Buffer {
  cachedKey ??= resolveKey();
  return cachedKey;
}

/** Encrypt a string. Returns `v1.<iv>.<tag>.<ciphertext>`, all base64url. */
export function encryptSecret(plaintext: string): string {
  const iv = randomBytes(IV_LENGTH);
  const cipher = createCipheriv(ALGORITHM, key(), iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();

  return [
    VERSION,
    iv.toString("base64url"),
    tag.toString("base64url"),
    ciphertext.toString("base64url"),
  ].join(".");
}

/**
 * Decrypt a value produced by `encryptSecret`.
 *
 * Throws on a malformed payload, an unknown version or a failed authentication
 * tag. Callers treat a throw as "this integration needs re-authorizing".
 */
export function decryptSecret(payload: string): string {
  const parts = payload.split(".");
  if (parts.length !== 4) {
    throw new Error("Malformed encrypted payload.");
  }

  const [version, ivPart, tagPart, dataPart] = parts as [string, string, string, string];
  if (version !== VERSION) {
    throw new Error(`Unsupported encrypted payload version: ${version}`);
  }

  const iv = Buffer.from(ivPart, "base64url");
  const tag = Buffer.from(tagPart, "base64url");
  if (iv.length !== IV_LENGTH || tag.length !== TAG_LENGTH) {
    throw new Error("Malformed encrypted payload.");
  }

  const decipher = createDecipheriv(ALGORITHM, key(), iv);
  decipher.setAuthTag(tag);

  return Buffer.concat([
    decipher.update(Buffer.from(dataPart, "base64url")),
    decipher.final(),
  ]).toString("utf8");
}

/** Decrypt, or return null when the stored value is unusable. */
export function tryDecryptSecret(payload: string | null | undefined): string | null {
  if (!payload) return null;
  try {
    return decryptSecret(payload);
  } catch {
    return null;
  }
}

/**
 * Constant-time string comparison, for OAuth `state` and similar opaque
 * values where a timing side channel would otherwise leak the expected value.
 */
export function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a, "utf8");
  const right = Buffer.from(b, "utf8");
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}
