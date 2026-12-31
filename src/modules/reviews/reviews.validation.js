import { badRequest } from "../../utils/apiError.js";
import { isValidObjectId } from "../../utils/objectId.js";
import { reqNumber, reqString } from "../../utils/validate.js";

export function validateReviewCreate(body = {}) {
  const bookingId = reqString(body, "bookingId", { max: 24 });
  if (!isValidObjectId(bookingId)) throw badRequest("bookingId is invalid");
  const rating = reqNumber(body, "rating", { min: 1, max: 5 });
  if (!Number.isInteger(rating)) throw badRequest("rating must be a whole number from 1 to 5");
  return {
    bookingId,
    rating,
    comment: reqString(body, "comment", { max: 1000 }),
  };
}

export function parseLimit(query = {}, fallback = 6, max = 24) {
  const n = Number(query.limit);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(1, Math.floor(n)));
}
