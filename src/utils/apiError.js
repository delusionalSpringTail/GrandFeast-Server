export class ApiError extends Error {
  constructor(statusCode, message, errors = undefined) {
    super(message);
    this.statusCode = statusCode;
    this.errors = errors;
  }
}
export const badRequest = (m, e) => new ApiError(400, m, e);
export const unauthorized = (m = "Unauthorized") => new ApiError(401, m);
export const forbidden = (m = "Forbidden") => new ApiError(403, m);
export const notFoundError = (m = "Resource not found") => new ApiError(404, m);
export const conflict = (m) => new ApiError(409, m);
