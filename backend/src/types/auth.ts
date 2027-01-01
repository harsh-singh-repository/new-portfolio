/**
 * Auth types shared between middleware, services and the Express type
 * augmentation. Kept separate from the Prisma-generated enums so the type
 * declaration file does not depend on generated output.
 */

export type AdminRole = "OWNER" | "EDITOR";

export interface SessionPayload {
  /** Admin id. */
  sub: string;
  email: string;
  role: AdminRole;
}
