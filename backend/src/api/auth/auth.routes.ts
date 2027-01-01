import { Router } from "express";

import { login, logout, logoutEverywhere, me, updatePassword } from "@/api/auth/auth.controller";
import { changePasswordSchema, loginSchema } from "@/api/auth/auth.schema";
import { requireAuth } from "@/middleware/auth";
import { noStore } from "@/middleware/cache-control";
import { authLimiter } from "@/middleware/rate-limit";
import { validate } from "@/middleware/validate";

export const authRouter: Router = Router();

// Nothing here is ever cacheable: these responses are per-session, and a
// shared cache holding one would hand an admin identity to the next visitor.
authRouter.use(noStore);

// `authLimiter` is deliberately tight and skips successful requests, so
// ordinary sign-ins are unaffected while guessing is throttled.
authRouter.post("/login", authLimiter, validate({ body: loginSchema }), login);

authRouter.post("/logout", logout);
authRouter.get("/me", requireAuth, me);
authRouter.post("/logout-all", requireAuth, logoutEverywhere);

authRouter.patch(
  "/password",
  authLimiter,
  requireAuth,
  validate({ body: changePasswordSchema }),
  updatePassword,
);
