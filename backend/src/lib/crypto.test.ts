import { randomBytes } from "node:crypto";

import { afterEach, describe, expect, it, vi } from "vitest";

import { decryptSecret, encryptSecret, safeEqual, tryDecryptSecret } from "@/lib/crypto";

/**
 * Load a fresh copy of the crypto module under a specific `ENCRYPTION_KEY`.
 *
 * The resolved key is cached at module scope (and `config/env` reads
 * `process.env` at import time), so switching keys requires resetting the
 * module registry rather than just changing the variable.
 *
 * An empty string is how `.env` expresses "unset" — `optionalString()` in the
 * env schema maps blank to undefined — which selects the HKDF fallback.
 */
async function loadCryptoWithKey(encryptionKey: string) {
  vi.resetModules();
  vi.stubEnv("ENCRYPTION_KEY", encryptionKey);
  // Relative with a `.js` extension, not the `@/` alias: under Node16 module
  // resolution TypeScript resolves a *dynamic* import by ESM rules, which the
  // alias does not satisfy — it would silently degrade to `any` and take the
  // type safety of every assertion below with it.
  return import("./crypto.js");
}

const base64Key = () => randomBytes(32).toString("base64");

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("encryptSecret / decryptSecret", () => {
  it("round-trips a value", () => {
    const token = "BQD-spotify-refresh-token-value";

    expect(decryptSecret(encryptSecret(token))).toBe(token);
  });

  it("round-trips empty strings and multi-byte text", () => {
    for (const value of ["", "🎧 ünïcödé ✓", "a".repeat(5000)]) {
      expect(decryptSecret(encryptSecret(value))).toBe(value);
    }
  });

  it("emits the documented v1.<iv>.<tag>.<ciphertext> shape in base64url", () => {
    const payload = encryptSecret("token");
    const parts = payload.split(".");

    expect(parts).toHaveLength(4);
    expect(parts[0]).toBe("v1");
    // base64url: no +, / or = padding, so the payload is URL- and log-safe.
    expect(payload).toMatch(/^v1\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*$/);

    // 12-byte nonce and 16-byte tag, as GCM expects.
    expect(Buffer.from(parts[1]!, "base64url")).toHaveLength(12);
    expect(Buffer.from(parts[2]!, "base64url")).toHaveLength(16);
  });

  /**
   * A fresh nonce per call is what keeps GCM safe. Identical ciphertexts for
   * identical plaintexts would also leak which integrations share a token.
   */
  it("produces different ciphertext each time for the same plaintext", () => {
    const first = encryptSecret("same-token");
    const second = encryptSecret("same-token");

    expect(first).not.toBe(second);
    expect(decryptSecret(first)).toBe("same-token");
    expect(decryptSecret(second)).toBe("same-token");
  });
});

/**
 * The reason GCM was chosen over CBC: tampering is *detected* rather than
 * silently decrypting to garbage that the application would then treat as a
 * real token.
 */
describe("decryptSecret tamper detection", () => {
  it("rejects a modified ciphertext", () => {
    const [version, iv, tag, data] = encryptSecret("token-value").split(".") as [
      string,
      string,
      string,
      string,
    ];

    const flipped = Buffer.from(data, "base64url");
    flipped.writeUInt8(flipped.readUInt8(0) ^ 0xff, 0);
    const tampered = [version, iv, tag, flipped.toString("base64url")].join(".");

    expect(() => decryptSecret(tampered)).toThrow();
  });

  it("rejects a modified authentication tag", () => {
    const [version, iv, tag, data] = encryptSecret("token-value").split(".") as [
      string,
      string,
      string,
      string,
    ];

    const flipped = Buffer.from(tag, "base64url");
    flipped.writeUInt8(flipped.readUInt8(0) ^ 0xff, 0);
    const tampered = [version, iv, flipped.toString("base64url"), data].join(".");

    expect(() => decryptSecret(tampered)).toThrow();
  });

  it("rejects a ciphertext re-encrypted under a different nonce", () => {
    const [version, , tag, data] = encryptSecret("token-value").split(".") as [
      string,
      string,
      string,
      string,
    ];

    const swapped = [version, randomBytes(12).toString("base64url"), tag, data].join(".");

    expect(() => decryptSecret(swapped)).toThrow();
  });
});

describe("decryptSecret input validation", () => {
  it("rejects a payload with the wrong number of parts", () => {
    expect(() => decryptSecret("v1.only.three")).toThrow(/Malformed encrypted payload/);
    expect(() => decryptSecret("")).toThrow(/Malformed encrypted payload/);
    expect(() => decryptSecret("v1.a.b.c.d")).toThrow(/Malformed encrypted payload/);
  });

  /** A version marker exists so the scheme can be migrated rather than guessed. */
  it("rejects an unknown version marker", () => {
    const payload = encryptSecret("token");
    const withFutureVersion = payload.replace(/^v1\./, "v2.");

    expect(() => decryptSecret(withFutureVersion)).toThrow(
      /Unsupported encrypted payload version: v2/,
    );
  });

  it("rejects a wrong-length nonce or tag before attempting to decrypt", () => {
    const [version, iv, tag, data] = encryptSecret("token").split(".") as [
      string,
      string,
      string,
      string,
    ];

    const shortIv = [version, randomBytes(8).toString("base64url"), tag, data].join(".");
    const shortTag = [version, iv, randomBytes(4).toString("base64url"), data].join(".");

    expect(() => decryptSecret(shortIv)).toThrow(/Malformed encrypted payload/);
    expect(() => decryptSecret(shortTag)).toThrow(/Malformed encrypted payload/);
  });
});

/**
 * Callers treat a null as "this integration needs re-authorizing", so an
 * unreadable row must never surface as an exception mid-request.
 */
describe("tryDecryptSecret", () => {
  it("returns the plaintext for a valid payload", () => {
    expect(tryDecryptSecret(encryptSecret("token"))).toBe("token");
  });

  it("returns null for absent values", () => {
    expect(tryDecryptSecret(null)).toBeNull();
    expect(tryDecryptSecret(undefined)).toBeNull();
    expect(tryDecryptSecret("")).toBeNull();
  });

  it("returns null rather than throwing for unusable values", () => {
    expect(tryDecryptSecret("not-a-payload")).toBeNull();
    expect(tryDecryptSecret("v9.a.b.c")).toBeNull();
    expect(tryDecryptSecret(encryptSecret("token").replace(/^v1\./, "v2."))).toBeNull();
  });
});

describe("key resolution", () => {
  it("uses an explicit ENCRYPTION_KEY when one is set", async () => {
    const crypto = await loadCryptoWithKey(base64Key());

    expect(crypto.decryptSecret(crypto.encryptSecret("token"))).toBe("token");
  });

  /**
   * The whole point of preferring a dedicated key: rotating `JWT_SECRET` must
   * not make stored tokens undecryptable, which can only be true if the two
   * keys are genuinely different bytes.
   */
  it("derives a key distinct from an explicit one, so payloads do not cross over", async () => {
    const explicit = await loadCryptoWithKey(base64Key());
    const underExplicitKey = explicit.encryptSecret("token");

    const derived = await loadCryptoWithKey("");

    expect(derived.tryDecryptSecret(underExplicitKey)).toBeNull();
  });

  it("does not decrypt a payload written under a different explicit key", async () => {
    const first = await loadCryptoWithKey(base64Key());
    const payload = first.encryptSecret("token");

    const second = await loadCryptoWithKey(base64Key());

    expect(second.tryDecryptSecret(payload)).toBeNull();
  });

  /**
   * Failing loudly matters here: a 16-byte key silently accepted would mean
   * tokens encrypted at a strength nobody asked for.
   */
  it("refuses an ENCRYPTION_KEY that does not decode to exactly 32 bytes", async () => {
    const tooShort = await loadCryptoWithKey(randomBytes(16).toString("base64"));
    expect(() => tooShort.encryptSecret("token")).toThrow(
      /ENCRYPTION_KEY must decode to exactly 32 bytes/,
    );

    const tooLong = await loadCryptoWithKey(randomBytes(64).toString("base64"));
    expect(() => tooLong.encryptSecret("token")).toThrow(
      /ENCRYPTION_KEY must decode to exactly 32 bytes/,
    );
  });
});

/**
 * Used for the Spotify OAuth `state`, where a timing side channel would let an
 * attacker discover the expected value one byte at a time.
 */
describe("safeEqual", () => {
  it("is true only for identical strings", () => {
    expect(safeEqual("abc123", "abc123")).toBe(true);
    expect(safeEqual("", "")).toBe(true);
    expect(safeEqual("abc123", "abc124")).toBe(false);
  });

  it("returns false for different lengths instead of throwing", () => {
    // timingSafeEqual itself throws on a length mismatch; the guard is what
    // turns that into a plain false.
    expect(safeEqual("short", "considerably-longer")).toBe(false);
    expect(safeEqual("", "x")).toBe(false);
  });

  it("compares by bytes, not code points", () => {
    expect(safeEqual("é", "é")).toBe(true);
    // Same rendering, different encodings: precomposed vs base + combining mark.
    expect(safeEqual("é", "é")).toBe(false);
  });
});
