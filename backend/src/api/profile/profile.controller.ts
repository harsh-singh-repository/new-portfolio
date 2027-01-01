import type { RequestHandler } from "express";

import { getPublicProfile } from "@/api/profile/profile.service";
import { sendSuccess } from "@/utils/api-response";

export const getProfile: RequestHandler = async (_req, res) => {
  const payload = await getPublicProfile();
  sendSuccess(res, payload);
};
