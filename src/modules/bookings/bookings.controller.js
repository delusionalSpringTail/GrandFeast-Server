import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendSuccess } from "../../utils/apiResponse.js";
import * as service from "./bookings.service.js";

export const create = asyncHandler(async (req, res) =>
  sendSuccess(res, {
    status: 201,
    message: "Booking request submitted",
    data: await service.createBooking(req.collections, req.user, req.body),
  }),
);
export const mine = asyncHandler(async (req, res) =>
  sendSuccess(res, { message: "My bookings", data: await service.listMyBookings(req.collections, req.user) }),
);
export const detail = asyncHandler(async (req, res) =>
  sendSuccess(res, { message: "Booking", data: await service.getBookingForActor(req.collections, req.user, req.params.id) }),
);
export const cancel = asyncHandler(async (req, res) =>
  sendSuccess(res, { message: "Booking cancelled", data: await service.cancelBooking(req.collections, req.user, req.params.id) }),
);
export const report = asyncHandler(async (req, res) =>
  sendSuccess(res, { message: "Issue reported", data: await service.reportBooking(req.collections, req.user, req.params.id, req.body) }),
);
