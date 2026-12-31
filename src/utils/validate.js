import { badRequest } from "./apiError.js";

/** Tiny manual validators — no extra dependency. Each throws ApiError 400. */
export function reqString(body, field, { min = 1, max = 500 } = {}) {
  const v = body?.[field];
  if (typeof v !== "string" || v.trim().length < min) {
    throw badRequest(`${field} is required`);
  }
  if (v.trim().length > max) throw badRequest(`${field} is too long`);
  return v.trim();
}
export function optString(body, field, { max = 2000, fallback = undefined } = {}) {
  const v = body?.[field];
  if (v === undefined || v === null || v === "") return fallback;
  if (typeof v !== "string") throw badRequest(`${field} must be a string`);
  if (v.trim().length > max) throw badRequest(`${field} is too long`);
  return v.trim();
}
export function reqNumber(body, field, { min = undefined, max = undefined } = {}) {
  const v = Number(body?.[field]);
  if (!Number.isFinite(v)) throw badRequest(`${field} must be a number`);
  if (min !== undefined && v < min) throw badRequest(`${field} must be at least ${min}`);
  if (max !== undefined && v > max) throw badRequest(`${field} must be at most ${max}`);
  return v;
}
export function optBoolean(body, field, fallback = undefined) {
  const v = body?.[field];
  if (v === undefined) return fallback;
  if (typeof v !== "boolean") throw badRequest(`${field} must be a boolean`);
  return v;
}
