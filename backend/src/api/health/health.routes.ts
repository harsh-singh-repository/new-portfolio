import { Router } from "express";

import { getHealth } from "@/api/health/health.controller";

export const healthRouter: Router = Router();

healthRouter.get("/", getHealth);
