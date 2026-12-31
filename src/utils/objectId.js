import { ObjectId } from "mongodb";
import { badRequest } from "./apiError.js";

export const isValidObjectId = (v) =>
  typeof v === "string" && /^[0-9a-fA-F]{24}$/.test(v) && ObjectId.isValid(v);

export function toObjectId(value, field = "id") {
  if (!isValidObjectId(value)) throw badRequest(`Invalid ${field}`);
  return new ObjectId(value);
}
