import { env } from "../config/env.js";
import { ApiError } from "../utils/apiError.js";

export function notFoundMiddleware(req, res) {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
    data: null,
  });
}

// eslint-disable-next-line no-unused-vars
export function errorMiddleware(err, req, res, next) {
  if (err instanceof ApiError) {
    return res.status(err.statusCode).json({
      success: false,
      message: err.message,
      data: null,
      ...(err.errors ? { errors: err.errors } : {}),
    });
  }
  if (err?.code === 11000) {
    return res.status(409).json({
      success: false,
      message: "Duplicate value: a record with this unique field already exists",
      data: null,
    });
  }
  if (err?.type === "entity.parse.failed") {
    return res.status(400).json({ success: false, message: "Invalid JSON body", data: null });
  }
  if (typeof err?.message === "string" && err.message.startsWith("CORS:")) {
    return res.status(403).json({ success: false, message: err.message, data: null });
  }
  console.error(err);
  return res.status(500).json({
    success: false,
    message: env.isProduction ? "Internal server error" : err?.message || "Internal server error",
    data: null,
    ...(env.isProduction ? {} : { stack: err?.stack }),
  });
}
