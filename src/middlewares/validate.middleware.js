/** validateBody((body) => cleanedObject) — replaces req.body with cleaned data. */
export const validateBody = (validator) => (req, res, next) => {
  try {
    req.body = validator(req.body ?? {});
    next();
  } catch (err) {
    next(err);
  }
};
