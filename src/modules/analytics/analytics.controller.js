import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendSuccess } from "../../utils/apiResponse.js";
import * as service from "./analytics.service.js";

export const admin = asyncHandler(async (req, res) =>
  sendSuccess(res, { message: "Admin analytics", data: await service.adminAnalytics(req.collections) }),
);
export const manager = asyncHandler(async (req, res) =>
  sendSuccess(res, {
    message: "Manager analytics",
    data: await service.managerAnalytics(req.collections, req.user),
  }),
);
export const customer = asyncHandler(async (req, res) =>
  sendSuccess(res, {
    message: "Customer analytics",
    data: await service.customerAnalytics(req.collections, req.user),
  }),
);
