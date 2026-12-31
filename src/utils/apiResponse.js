/** Consistent { success, message, data, meta? } envelope. */
export function sendSuccess(res, { status = 200, message = "Success", data = null, meta = undefined } = {}) {
  const body = { success: true, message, data };
  if (meta !== undefined) body.meta = meta;
  return res.status(status).json(body);
}
