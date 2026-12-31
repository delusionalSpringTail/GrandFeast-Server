import { getCollections } from "../../config/db.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendSuccess } from "../../utils/apiResponse.js";
import * as service from "./packages.service.js";

const cols = async (req) => req.collections ?? (await getCollections());

export const list = asyncHandler(async (req, res) => {
  const { data, meta } = await service.listPackages(await cols(req), req.query);
  return sendSuccess(res, { message: "Packages", data, meta });
});
export const detail = asyncHandler(async (req, res) =>
  sendSuccess(res, { message: "Package", data: await service.getPackage(await cols(req), req.params.id) }),
);
export const mine = asyncHandler(async (req, res) =>
  sendSuccess(res, { message: "My packages", data: await service.listMyPackages(req.collections, req.user) }),
);
export const create = asyncHandler(async (req, res) =>
  sendSuccess(res, { status: 201, message: "Package created", data: await service.createPackage(req.collections, req.user, req.body) }),
);
export const update = asyncHandler(async (req, res) =>
  sendSuccess(res, { message: "Package updated", data: await service.updatePackage(req.collections, req.params.id, req.body, { ownerId: req.user._id }) }),
);
export const remove = asyncHandler(async (req, res) =>
  sendSuccess(res, { message: "Package deleted", data: await service.deletePackage(req.collections, req.params.id, { ownerId: req.user._id }) }),
);
