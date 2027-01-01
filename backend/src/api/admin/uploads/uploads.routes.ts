import { Router } from "express";
import multer from "multer";

import { storeUpload, type UploadKind } from "@/api/admin/uploads/uploads.service";
import { env } from "@/config/env";
import { logger } from "@/config/logger";
import { ApiError } from "@/utils/api-error";
import { sendSuccess } from "@/utils/api-response";

/**
 * Admin uploads.
 *
 * Buffered in memory rather than streamed to disk: the size cap is small, and
 * writing first would mean a file that fails validation has already touched
 * the filesystem.
 */
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: env.UPLOAD_MAX_BYTES,
    files: 1,
    // Reject multipart bodies carrying unexpected extra fields.
    fields: 2,
  },
});

export const adminUploadsRouter: Router = Router();

adminUploadsRouter.post("/", (req, res, next) => {
  upload.single("file")(req, res, (error: unknown) => {
    if (error) {
      if (error instanceof multer.MulterError) {
        const message =
          error.code === "LIMIT_FILE_SIZE"
            ? `That file is larger than the ${Math.round(env.UPLOAD_MAX_BYTES / 1024 / 1024)} MB limit.`
            : `Upload rejected: ${error.message}`;
        next(ApiError.badRequest(message));
        return;
      }
      next(error);
      return;
    }

    void (async () => {
      try {
        if (!req.file) {
          next(ApiError.badRequest("No file was attached. Use the `file` field."));
          return;
        }

        // multer types the parsed body as `any`; narrow before reading.
        const body: Record<string, unknown> =
          typeof req.body === "object" && req.body !== null
            ? (req.body as Record<string, unknown>)
            : {};
        const kind: UploadKind = body.kind === "document" ? "document" : "image";

        const result = await storeUpload({ data: req.file.buffer, kind });

        logger.info(
          { key: result.key, bytes: result.bytes, mime: result.mime },
          "Stored admin upload",
        );

        sendSuccess(res, result, { status: 201 });
      } catch (uploadError) {
        next(uploadError);
      }
    })();
  });
});
