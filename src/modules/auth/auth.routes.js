import { Router } from "express";
import { requireAuth } from "../../middlewares/auth.middleware.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendSuccess } from "../../utils/apiResponse.js";
import { publicUser, requestManagerAccess, updateMe } from "./auth.service.js";

const router = Router();

router.get("/me", requireAuth, (req, res) =>
  sendSuccess(res, { message: "Current user", data: publicUser(req.user) }),
);

router.patch(
  "/me",
  requireAuth,
  asyncHandler(async (req, res) => {
    const data = await updateMe(req.collections, req.user, req.body);
    return sendSuccess(res, { message: "Profile updated", data });
  }),
);

router.post(
  "/me/manager-request",
  requireAuth,
  asyncHandler(async (req, res) => {
    const data = await requestManagerAccess(req.collections, req.user);
    return sendSuccess(res, { message: "Manager request submitted", data });
  }),
);

export default router;
