import { badRequest } from "../../utils/apiError.js";
import { optString, reqString } from "../../utils/validate.js";
import { publicUser, validateProfilePatch } from "../auth/auth.service.js";

/**
 * Manager business profile lives on the user document (business* fields) —
 * the same fields publicUser() exposes in package details and booking
 * snapshots, so profile edits flow into new package views automatically.
 */
const BUSINESS_FIELDS = [
  ["businessName", 140],
  ["businessDescription", 2000],
  ["businessPhone", 30],
  ["businessEmail", 160],
  ["businessAddress", 400],
  ["coverImage", 2048],
];

export function validateManagerProfilePatch(body = {}) {
  const patch = {};
  for (const [field, max] of BUSINESS_FIELDS) {
    if (body[field] !== undefined) {
      patch[field] =
        field === "businessName"
          ? reqString(body, field, { max })
          : optString(body, field, { max, fallback: null });
    }
  }
  if (patch.businessEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(patch.businessEmail)) {
    throw badRequest("businessEmail is invalid");
  }
  // Safe personal fields share the /api/me validator (name, phone, image).
  const personal = {};
  for (const f of ["name", "phone", "image"]) {
    if (body[f] !== undefined) personal[f] = body[f];
  }
  if (Object.keys(personal).length) {
    const { updatedAt, ...clean } = validateProfilePatch(personal);
    Object.assign(patch, clean);
  }
  if (Object.keys(patch).length === 0) throw badRequest("Nothing to update");
  return patch;
}

export async function getManagerProfile(collections, manager) {
  const fresh = await collections.users.findOne({ _id: manager._id });
  return publicUser(fresh ?? manager);
}

export async function updateManagerProfile(collections, manager, body) {
  const patch = validateManagerProfilePatch(body);
  await collections.users.updateOne(
    { _id: manager._id },
    { $set: { ...patch, updatedAt: new Date() } },
  );
  return publicUser({ ...manager, ...patch });
}
