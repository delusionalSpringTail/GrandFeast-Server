import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendSuccess } from "../../utils/apiResponse.js";
import * as service from "./manager.service.js";

export const getProfile = asyncHandler(async (req, res) =>
  sendSuccess(res, { message: "Manager profile", data: await service.getManagerProfile(req.collections, req.user) }),
);
export const updateProfile = asyncHandler(async (req, res) =>
  sendSuccess(res, { message: "Manager profile updated", data: await service.updateManagerProfile(req.collections, req.user, req.body ?? {}) }),
);
