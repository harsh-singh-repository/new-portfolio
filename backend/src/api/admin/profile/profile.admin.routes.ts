import { Router } from "express";

import {
  getProfile,
  listSocialLinks,
  patchProfile,
  patchSocialLink,
  putSocialLinks,
} from "@/api/admin/profile/profile.admin.controller";
import {
  bulkUpdateSocialLinksSchema,
  socialPlatformParamsSchema,
  updateProfileSchema,
  updateSocialLinkSchema,
} from "@/api/admin/profile/profile.admin.schema";
import { validate } from "@/middleware/validate";

export const adminProfileRouter: Router = Router();

adminProfileRouter.get("/", getProfile);
adminProfileRouter.patch("/", validate({ body: updateProfileSchema }), patchProfile);

export const adminSocialLinksRouter: Router = Router();

adminSocialLinksRouter.get("/", listSocialLinks);
adminSocialLinksRouter.put("/", validate({ body: bulkUpdateSocialLinksSchema }), putSocialLinks);
adminSocialLinksRouter.patch(
  "/:platform",
  validate({ params: socialPlatformParamsSchema, body: updateSocialLinkSchema }),
  patchSocialLink,
);
