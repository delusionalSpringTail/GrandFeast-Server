import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendSuccess } from "../../utils/apiResponse.js";
import { reqString } from "../../utils/validate.js";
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
export const managerList = asyncHandler(async (req, res) =>
  sendSuccess(res, { message: "Manager bookings", data: await service.listManagerBookings(req.collections, req.user, req.query) }),
);
export const decision = asyncHandler(async (req, res) =>
  sendSuccess(res, { message: "Booking decision saved", data: await service.decideBooking(req.collections, req.user, req.params.id, req.body) }),
);
export const managerEvents = asyncHandler(async (req, res) =>
  sendSuccess(res, { message: "Manager events", data: await service.listManagerEvents(req.collections, req.user, req.query) }),
);
export const eventStatus = asyncHandler(async (req, res) =>
  sendSuccess(res, {
    message: "Event status updated",
    data: await service.advanceEventStatus(
      req.collections,
      req.user,
      req.params.id,
      reqString(req.body ?? {}, "status", { max: 30 }),
    ),
  }),
);
