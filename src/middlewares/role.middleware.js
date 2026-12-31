import { forbidden, unauthorized } from "../utils/apiError.js";

/** requireRole("admin") / requireRole("manager", "admin") — after requireAuth. */
export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) return next(unauthorized());
    if (!roles.includes(req.user.role)) {
      return next(forbidden("You do not have permission to perform this action"));
    }
    return next();
  };
}
