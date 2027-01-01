import type { RequestHandler } from "express";

import type {
  BulkUpdateSocialLinksInput,
  SocialPlatformParams,
  UpdateProfileInput,
  UpdateSocialLinkInput,
} from "@/api/admin/profile/profile.admin.schema";
import {
  bulkUpdateSocialLinks,
  getAdminProfile,
  listAdminSocialLinks,
  updateProfile,
  updateSocialLink,
} from "@/api/admin/profile/profile.admin.service";
import type { SocialPlatform } from "@/generated/prisma/client";
import { validatedBody, validatedParams } from "@/middleware/validate";
import { sendSuccess } from "@/utils/api-response";

export const getProfile: RequestHandler = async (_req, res) => {
  sendSuccess(res, await getAdminProfile());
};

export const patchProfile: RequestHandler = async (req, res) => {
  const input = validatedBody<UpdateProfileInput>(req);
  sendSuccess(res, await updateProfile(input));
};

export const listSocialLinks: RequestHandler = async (_req, res) => {
  sendSuccess(res, await listAdminSocialLinks());
};

export const patchSocialLink: RequestHandler = async (req, res) => {
  const { platform } = validatedParams<SocialPlatformParams>(req);
  const input = validatedBody<UpdateSocialLinkInput>(req);
  sendSuccess(res, await updateSocialLink(platform as SocialPlatform, input));
};

export const putSocialLinks: RequestHandler = async (req, res) => {
  const input = validatedBody<BulkUpdateSocialLinksInput>(req);
  sendSuccess(res, await bulkUpdateSocialLinks(input));
};
