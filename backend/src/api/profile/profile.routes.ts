import { Router } from "express";

import { getProfile } from "@/api/profile/profile.controller";
import { publicCache } from "@/middleware/cache-control";

export const profileRouter: Router = Router();

// The profile changes rarely; a longer shared cache is safe.
profileRouter.get("/", publicCache(300), getProfile);
