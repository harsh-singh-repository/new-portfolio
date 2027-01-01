import { randomBytes } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

import { env } from "@/config/env";
import { logger } from "@/config/logger";

/**
 * File storage for admin uploads.
 *
 * Local disk, behind a narrow interface. That is the right default for a
 * single-instance deployment and keeps the project runnable with no external
 * account, but it does NOT survive an ephemeral filesystem — Vercel, Heroku
 * and the free Render/Railway tiers all discard writes on redeploy. Swapping
 * in S3 or Cloudinary means implementing `FileStorage` and nothing else.
 */

export interface StoredFile {
  /** Path segment the file is served at, e.g. `uploads/ab12.webp`. */
  key: string;
  /** Absolute URL the browser should use. */
  url: string;
  bytes: number;
}

export interface FileStorage {
  save(params: { data: Buffer; extension: string }): Promise<StoredFile>;
  remove(key: string): Promise<void>;
}

/** Directory uploads are written to, resolved once. */
const UPLOAD_DIR = path.resolve(process.cwd(), env.UPLOAD_DIR);
const PUBLIC_PREFIX = "uploads";

export class LocalDiskStorage implements FileStorage {
  async save({ data, extension }: { data: Buffer; extension: string }): Promise<StoredFile> {
    await mkdir(UPLOAD_DIR, { recursive: true });

    // The client's filename is never used. It is attacker-controlled and the
    // source of both path traversal and content-type confusion; a random name
    // with a server-chosen extension avoids the entire category.
    const name = `${randomBytes(16).toString("hex")}${extension}`;
    const absolute = path.join(UPLOAD_DIR, name);

    await writeFile(absolute, data);

    const key = `${PUBLIC_PREFIX}/${name}`;
    return {
      key,
      url: `${env.PUBLIC_API_URL ?? `http://localhost:${env.PORT}`}/${key}`,
      bytes: data.byteLength,
    };
  }

  async remove(key: string): Promise<void> {
    // Re-derive the path from the basename only, so a crafted key such as
    // `uploads/../../.env` cannot escape the upload directory.
    const name = path.basename(key);
    const absolute = path.join(UPLOAD_DIR, name);

    try {
      await unlink(absolute);
    } catch (error) {
      // Already gone is a success as far as the caller is concerned.
      logger.debug(
        { key, err: error instanceof Error ? error.message : error },
        "Could not remove upload",
      );
    }
  }
}

export const storage: FileStorage = new LocalDiskStorage();

export const uploadDirectory = UPLOAD_DIR;
export const uploadPublicPrefix = PUBLIC_PREFIX;
