import { badRequest } from "../../utils/apiError.js";
import { isValidObjectId } from "../../utils/objectId.js";
import { optString, reqNumber, reqString } from "../../utils/validate.js";

/**
 * Booking creation input. Any client-sent price/totalAmount is deliberately
 * ignored — the total is computed server-side from the package document.
 */
export function validateBookingCreate(body = {}) {
  const packageId = reqString(body, "packageId", { max: 24 });
  if (!isValidObjectId(packageId)) throw badRequest("packageId is invalid");

  const eventDateRaw = reqString(body, "eventDate", { max: 40 });
  const eventDate = new Date(eventDateRaw);
  if (Number.isNaN(eventDate.getTime())) throw badRequest("eventDate is invalid");
  // Compare by calendar day so "today" bookings are not rejected by time-of-day.
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  if (eventDate < startOfToday) throw badRequest("eventDate must be in the future");

  const eventTime = optString(body, "eventTime", { max: 10, fallback: "" });
  if (eventTime && !/^([01]\d|2[0-3]):[0-5]\d$/.test(eventTime)) {
    throw badRequest("eventTime must be HH:MM");
  }

  return {
    packageId,
    eventDate,
    eventTime,
    venue: reqString(body, "venue", { max: 300 }),
    eventType: reqString(body, "eventType", { max: 80 }),
    guestCount: Math.floor(reqNumber(body, "guestCount", { min: 1, max: 100000 })),
    notes:
      optString(body, "notes", { max: 2000, fallback: "" }) ||
      optString(body, "specialInstructions", { max: 2000, fallback: "" }),
  };
}

export function validateReport(body = {}) {
  return { reportNote: reqString(body, "reportNote", { max: 1000 }) };
}

export function validateDecision(body = {}) {
  const status = reqString(body, "status", { max: 20 });
  if (!["Confirmed", "Rejected"].includes(status)) {
    throw badRequest('status must be "Confirmed" or "Rejected"');
  }
  return {
    status,
    rejectionNote:
      status === "Rejected"
        ? optString(body, "rejectionNote", { max: 1000, fallback: "" }) ||
          optString(body, "note", { max: 1000, fallback: "" })
        : "",
  };
}
