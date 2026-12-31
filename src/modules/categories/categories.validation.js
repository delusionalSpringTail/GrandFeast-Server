import { optString, reqString } from "../../utils/validate.js";
import { badRequest } from "../../utils/apiError.js";

export function validateCategoryCreate(body = {}) {
  return {
    name: reqString(body, "name", { max: 80 }),
    description: optString(body, "description", { max: 500, fallback: "" }),
    icon: optString(body, "icon", { max: 60, fallback: "UtensilsCrossed" }),
    imageUrl: optString(body, "imageUrl", { max: 2048, fallback: undefined }),
  };
}
export function validateCategoryUpdate(body = {}) {
  const patch = {};
  if (body.name !== undefined) patch.name = reqString(body, "name", { max: 80 });
  if (body.description !== undefined) patch.description = optString(body, "description", { max: 500, fallback: "" });
  if (body.icon !== undefined) patch.icon = optString(body, "icon", { max: 60, fallback: "UtensilsCrossed" });
  if (body.imageUrl !== undefined) patch.imageUrl = optString(body, "imageUrl", { max: 2048, fallback: null });
  if (Object.keys(patch).length === 0) throw badRequest("Nothing to update");
  return patch;
}
