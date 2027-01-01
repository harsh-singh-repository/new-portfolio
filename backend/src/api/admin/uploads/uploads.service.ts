import { storage, type StoredFile } from "@/lib/storage";
import { ApiError } from "@/utils/api-error";

/**
 * Upload validation.
 *
 * The declared `Content-Type` is attacker-controlled and never trusted. Each
 * allowed format is identified by its magic bytes instead, so a `.png` that is
 * actually HTML cannot be stored and later served back as a script.
 *
 * SVG is deliberately absent: it is XML that can carry `<script>`, and serving
 * one from the API origin would be a stored-XSS vector. Raster formats only.
 */

interface FormatSignature {
  extension: string;
  mime: string;
  matches: (bytes: Buffer) => boolean;
}

const startsWith = (bytes: Buffer, signature: number[]): boolean =>
  signature.every((byte, index) => bytes[index] === byte);

const FORMATS: FormatSignature[] = [
  {
    extension: ".png",
    mime: "image/png",
    matches: (b) => startsWith(b, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  },
  {
    extension: ".jpg",
    mime: "image/jpeg",
    matches: (b) => startsWith(b, [0xff, 0xd8, 0xff]),
  },
  {
    extension: ".gif",
    mime: "image/gif",
    matches: (b) => startsWith(b, [0x47, 0x49, 0x46, 0x38]),
  },
  {
    extension: ".webp",
    mime: "image/webp",
    // "RIFF" .... "WEBP"
    matches: (b) =>
      startsWith(b, [0x52, 0x49, 0x46, 0x46]) && b.subarray(8, 12).toString("ascii") === "WEBP",
  },
  {
    extension: ".avif",
    mime: "image/avif",
    // ISO-BMFF box: 4-byte size, "ftyp", then a brand containing "avif".
    matches: (b) =>
      b.subarray(4, 8).toString("ascii") === "ftyp" &&
      b.subarray(8, 12).toString("ascii").includes("avif"),
  },
  {
    extension: ".pdf",
    mime: "application/pdf",
    matches: (b) => startsWith(b, [0x25, 0x50, 0x44, 0x46]),
  },
];

export type UploadKind = "image" | "document";

export interface UploadResult extends StoredFile {
  mime: string;
}

/** Identify the format from content, or reject. */
export function detectFormat(data: Buffer, kind: UploadKind): FormatSignature {
  const candidates =
    kind === "image" ? FORMATS.filter((f) => f.mime !== "application/pdf") : FORMATS;

  const format = candidates.find((candidate) => candidate.matches(data));

  if (!format) {
    throw ApiError.badRequest(
      kind === "image"
        ? "That file is not a PNG, JPEG, GIF, WebP or AVIF image. SVG is not accepted."
        : "That file is not a supported image or PDF.",
    );
  }

  return format;
}

export async function storeUpload(params: {
  data: Buffer;
  kind: UploadKind;
}): Promise<UploadResult> {
  if (params.data.byteLength === 0) {
    throw ApiError.badRequest("The uploaded file is empty.");
  }

  const format = detectFormat(params.data, params.kind);
  const stored = await storage.save({ data: params.data, extension: format.extension });

  return { ...stored, mime: format.mime };
}

export function removeUpload(key: string): Promise<void> {
  return storage.remove(key);
}
