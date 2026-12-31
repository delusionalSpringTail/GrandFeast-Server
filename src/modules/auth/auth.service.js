import { createRemoteJWKSet, jwtVerify } from "jose";
import { env } from "../../config/env.js";
import { badRequest, forbidden } from "../../utils/apiError.js";
import { optString, reqString } from "../../utils/validate.js";

/**
 * Challenge 2: verify Better Auth JWTs on Express.
 * The client enables Better Auth's jwt() plugin, which serves JWKS at
 * <BETTER_AUTH_URL>/api/auth/jwks (BETTER_AUTH_URL falls back to CLIENT_URL).
 * Tokens are verified with jose; role/blocked state is then re-read from
 * MongoDB so demotion/blocking takes effect immediately.
 */
let jwks = null;
function getJwks() {
  if (!jwks) {
    jwks = createRemoteJWKSet(new URL(`${env.betterAuthUrl}/api/auth/jwks`));
  }
  return jwks;
}

export async function verifyBearerToken(token) {
  const { payload } = await jwtVerify(token, getJwks());
  if (!payload.sub) throw new Error("Token has no subject");
  return payload;
}

export function normalizeRole(role) {
  return role === "admin" || role === "manager" ? role : "user";
}

/** Safe public shape — mirrors client DashboardUser fields. */
export function publicUser(user) {
  if (!user) return null;
  return {
    id: user._id?.toString(),
    name: user.name ?? "",
    email: user.email ?? "",
    phone: user.phone ?? undefined,
    image: user.image ?? undefined,
    role: normalizeRole(user.role),
    managerRequest: Boolean(user.managerRequest),
    isBlocked: Boolean(user.isBlocked),
    isActive: user.isActive !== false,
    joinedAt: user.createdAt ? new Date(user.createdAt).toISOString() : undefined,
    businessName: user.businessName ?? undefined,
    businessDescription: user.businessDescription ?? undefined,
    businessAddress: user.businessAddress ?? undefined,
    businessPhone: user.businessPhone ?? undefined,
    businessEmail: user.businessEmail ?? undefined,
    coverImage: user.coverImage ?? undefined,
  };
}

const PHONE_RE = /^\+?[0-9\s\-()]{7,20}$/;

export function validateProfilePatch(body = {}) {
  const patch = {};
  if (body.name !== undefined) patch.name = reqString(body, "name", { max: 120 });
  if (body.phone !== undefined) {
    const phone = optString(body, "phone", { max: 20, fallback: null });
    if (phone !== null && (!PHONE_RE.test(phone) || phone.replace(/\D/g, "").length < 7)) {
      throw badRequest("phone is invalid");
    }
    patch.phone = phone;
  }
  if (body.image !== undefined) {
    patch.image = optString(body, "image", { max: 2048, fallback: null });
  }
  if (Object.keys(patch).length === 0) throw badRequest("Nothing to update");
  patch.updatedAt = new Date();
  return patch;
}

export async function updateMe(collections, user, body) {
  const patch = validateProfilePatch(body);
  await collections.users.updateOne({ _id: user._id }, { $set: patch });
  return publicUser({ ...user, ...patch });
}

/** Idempotent; only regular, non-blocked users may request manager access. */
export async function requestManagerAccess(collections, user) {
  if (normalizeRole(user.role) !== "user") {
    throw forbidden("Only regular users can request manager access");
  }
  if (!user.managerRequest) {
    await collections.users.updateOne(
      { _id: user._id },
      { $set: { managerRequest: true, updatedAt: new Date() } },
    );
  }
  return publicUser({ ...user, managerRequest: true });
}
