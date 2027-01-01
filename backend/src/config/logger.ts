import pino from "pino";

import { env, isDevelopment, isTest } from "@/config/env";

/**
 * Application logger.
 *
 * Pretty-printed during development, newline-delimited JSON everywhere else so
 * a log aggregator can parse it. Redaction covers the headers and body fields
 * most likely to carry a credential.
 */
export const logger = pino({
  level: isTest ? "silent" : env.LOG_LEVEL,
  redact: {
    paths: [
      "req.headers.authorization",
      "req.headers.cookie",
      "res.headers['set-cookie']",
      "*.password",
      "*.token",
      "*.refreshToken",
      "*.accessToken",
      "*.clientSecret",
    ],
    censor: "[redacted]",
  },
  ...(isDevelopment
    ? {
        transport: {
          target: "pino-pretty",
          options: {
            colorize: true,
            translateTime: "HH:MM:ss",
            ignore: "pid,hostname",
          },
        },
      }
    : {}),
});

export type Logger = typeof logger;
