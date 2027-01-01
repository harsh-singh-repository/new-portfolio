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
  // Pretty output only when attached to a real terminal.
  //
  // pino-pretty runs in a worker that writes to the process's true stdout, so
  // when the server is launched with its output redirected to a file — a
  // background run, CI, a task runner — the log is silently lost and the file
  // is empty. Falling back to plain JSON in that case keeps the output
  // capturable, which is exactly when it is needed most.
  ...(isDevelopment && process.stdout.isTTY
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
