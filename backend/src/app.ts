import express, { type Express } from "express";
import cookieParser from "cookie-parser";
import compression from "compression";
import cors, { type CorsOptions } from "cors";
import helmet from "helmet";
import pinoHttp from "pino-http";
import { randomUUID } from "node:crypto";

import { apiRouter } from "@/api";
import { env, isProduction } from "@/config/env";
import { logger } from "@/config/logger";
import { errorHandler } from "@/middleware/error-handler";
import { notFoundHandler } from "@/middleware/not-found";
import { globalLimiter } from "@/middleware/rate-limit";
import { uploadDirectory, uploadPublicPrefix } from "@/lib/storage";
import { ApiError } from "@/utils/api-error";

/**
 * CORS policy.
 *
 * Origins come from `CORS_ORIGINS` and there is no wildcard fallback —
 * `credentials: true` means the browser will send the admin session cookie, so
 * reflecting arbitrary origins would hand any site the ability to act as the
 * signed-in admin.
 *
 * Requests with no Origin header (server-to-server, curl, health probes) are
 * allowed through; they carry no ambient cookie authority in a browser.
 */
const corsOptions: CorsOptions = {
  origin(origin, callback) {
    if (!origin || env.CORS_ORIGINS.includes(origin.replace(/\/+$/, ""))) {
      callback(null, true);
      return;
    }
    logger.warn({ origin }, "Blocked by CORS");
    // An `ApiError` rather than a bare `Error`: the latter reaches the error
    // handler as an unidentified throw and is reported as a 500, which reads
    // as "the server broke" when the truth is "your origin is not allowed".
    callback(ApiError.forbidden(`Origin ${origin} is not allowed.`));
  },
  credentials: true,
  methods: ["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With"],
  maxAge: 86_400,
};

export function createApp(): Express {
  const app = express();

  // Required for correct client IPs behind a reverse proxy, which rate
  // limiting and logging both depend on. Off by default so a misconfigured
  // deployment cannot be trivially IP-spoofed.
  if (env.TRUST_PROXY) {
    app.set("trust proxy", 1);
  }
  app.disable("x-powered-by");

  app.use(
    helmet({
      // This API serves JSON, never HTML, so the restrictive default CSP would
      // only ever apply to error pages. The frontend sets its own policy.
      contentSecurityPolicy: false,
      crossOriginResourcePolicy: { policy: "cross-origin" },
      hsts: isProduction ? { maxAge: 31_536_000, includeSubDomains: true } : false,
    }),
  );

  app.use(
    pinoHttp({
      logger,
      genReqId: (req, res) => {
        const existing = req.headers["x-request-id"];
        const id = typeof existing === "string" && existing.length > 0 ? existing : randomUUID();
        res.setHeader("X-Request-Id", id);
        return id;
      },
      customLogLevel: (_req, res, err) => {
        if (err || res.statusCode >= 500) return "error";
        if (res.statusCode >= 400) return "warn";
        return "info";
      },
      autoLogging: {
        ignore: (req) => req.url === "/api/health",
      },
    }),
  );

  app.use(cors(corsOptions));
  app.use(compression());
  app.use(express.json({ limit: "1mb" }));
  app.use(express.urlencoded({ extended: true, limit: "1mb" }));
  app.use(cookieParser());

  /**
   * Uploaded media.
   *
   * Served with `nosniff` and an explicit `Content-Disposition` so a stored
   * file can never be interpreted as HTML or script by the browser — the
   * classic stored-XSS route for user uploads. Uploads are additionally
   * restricted to raster images and PDFs by magic-byte inspection at write
   * time; SVG is refused outright.
   *
   * `index: false` prevents directory listing.
   */
  app.use(
    `/${uploadPublicPrefix}`,
    express.static(uploadDirectory, {
      index: false,
      dotfiles: "deny",
      maxAge: "30d",
      immutable: true,
      setHeaders: (res) => {
        res.setHeader("X-Content-Type-Options", "nosniff");
        res.setHeader("Content-Disposition", "inline");
        res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
      },
    }),
  );

  app.use("/api", globalLimiter, apiRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
