import type { AdminRole } from "@/types/auth";

declare global {
  namespace Express {
    interface Request {
      /** Correlation id attached by pino-http; used in every log line. */
      id: string;

      /**
       * Output of `validate()` middleware.
       *
       * Express 5 makes `req.query` a read-only getter, so parsed and coerced
       * input is stored here rather than written back over the originals.
       */
      validated?: {
        body?: unknown;
        query?: unknown;
        params?: unknown;
      };

      /** Populated by `requireAuth` once a session cookie is verified. */
      admin?: {
        id: string;
        email: string;
        role: AdminRole;
      };
    }
  }
}

export {};
