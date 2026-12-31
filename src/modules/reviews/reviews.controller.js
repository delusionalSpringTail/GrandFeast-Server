import { getCollections } from "../../config/db.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendSuccess } from "../../utils/apiResponse.js";
import * as service from "./reviews.service.js";

const cols = async (req) => req.collections ?? (await getCollections());

export const create = asyncHandler(async (req, res) =>
  sendSuccess(res, {
    status: 201,
    message: "Review submitted",
    data: await service.createReview(req.collections, req.user, req.body),
  }),
);
export const testimonials = asyncHandler(async (req, res) =>
  sendSuccess(res, {
    message: "Testimonials",
    data: await service.listTestimonials(await cols(req), req.query),
  }),
);
export const mine = asyncHandler(async (req, res) =>
  sendSuccess(res, {
    message: "My reviews",
    data: await service.listMyReviews(req.collections, req.user),
  }),
);
export const packageReviews = asyncHandler(async (req, res) =>
  sendSuccess(res, {
    message: "Package reviews",
    data: await service.listPackageReviews(await cols(req), req.params.id, req.query),
  }),
);
