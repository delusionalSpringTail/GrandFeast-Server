import { getCollections } from "../config/db.js";
import { forbidden, unauthorized } from "../utils/apiError.js";
import { isValidObjectId, toObjectId } from "../utils/objectId.js";
import { normalizeRole, verifyBearerToken } from "../modules/auth/auth.service.js";

/**
 * requireAuth factory (injectable for tests):
 * Bearer JWT -> verify via Better Auth JWKS -> re-read user from MongoDB.
 * 401 missing/invalid token or unknown user, 403 blocked account.
 */
export function createRequireAuth({
  verifyToken = verifyBearerToken,
  loadCollections = getCollections,
} = {}) {
  return async function requireAuth(req, res, next) {
    try {
      const header = req.headers.authorization || "";
      const [scheme, token] = header.split(" ");
      if (scheme !== "Bearer" || !token) {
        throw unauthorized("Missing Bearer token");
      }
      let payload;
      try {
        payload = await verifyToken(token);
      } catch {
        throw unauthorized("Invalid or expired token");
      }
      if (!isValidObjectId(payload.sub)) throw unauthorized("Invalid token subject");
      const collections = await loadCollections();
      const user = await collections.users.findOne({ _id: toObjectId(payload.sub) });
      if (!user) throw unauthorized("User no longer exists");
      if (user.isBlocked) {
        throw forbidden("Your account has been blocked. Please contact support.");
      }
      if (user.isActive === false) {
        throw forbidden("Your account has been deactivated. Please contact support.");
      }
      req.user = { ...user, role: normalizeRole(user.role) };
      req.collections = collections;
      next();
    } catch (err) {
      next(err);
    }
  };
}

export const requireAuth = createRequireAuth();
