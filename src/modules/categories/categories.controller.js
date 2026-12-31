import { getCollections } from "../../config/db.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendSuccess } from "../../utils/apiResponse.js";
import * as service from "./categories.service.js";

const cols = async (req) => req.collections ?? (await getCollections());

export const list = asyncHandler(async (req, res) =>
  sendSuccess(res, { message: "Categories", data: await service.listCategories(await cols(req)) }),
);
export const create = asyncHandler(async (req, res) =>
  sendSuccess(res, { status: 201, message: "Category created", data: await service.createCategory(req.collections, req.body) }),
);
export const update = asyncHandler(async (req, res) =>
  sendSuccess(res, { message: "Category updated", data: await service.updateCategory(req.collections, req.params.id, req.body) }),
);
export const remove = asyncHandler(async (req, res) =>
  sendSuccess(res, { message: "Category deleted", data: await service.deleteCategory(req.collections, req.params.id) }),
);
