import { randomUUID } from "node:crypto";
import { badRequest } from "../../utils/apiError.js";
import { isValidObjectId } from "../../utils/objectId.js";
import { optBoolean, optString, reqNumber, reqString } from "../../utils/validate.js";

export const MENU_CATEGORIES = ["Starter", "Main", "Dessert", "Drink", "Side"];

export function validateMenuItems(items) {
  if (!Array.isArray(items) || items.length === 0) {
    throw badRequest("menuItems must contain at least one item");
  }
  if (items.length > 60) throw badRequest("menuItems has too many items");
  return items.map((item, i) => {
    if (!item || typeof item !== "object") throw badRequest(`menuItems[${i}] is invalid`);
    const category = item.category ?? "Main";
    if (!MENU_CATEGORIES.includes(category)) {
      throw badRequest(`menuItems[${i}].category must be one of ${MENU_CATEGORIES.join(", ")}`);
    }
    return {
      id: typeof item.id === "string" && item.id ? item.id : randomUUID(),
      name: reqString(item, "name", { max: 120 }),
      category,
      description: optString(item, "description", { max: 500, fallback: "" }),
      ...(optString(item, "dietaryTag", { max: 60 })
        ? { dietaryTag: optString(item, "dietaryTag", { max: 60 }) }
        : {}),
      ...(optString(item, "imageUrl", { max: 2048 })
        ? { imageUrl: optString(item, "imageUrl", { max: 2048 }) }
        : {}),
    };
  });
}

function dietaryTags(body) {
  if (body.dietaryTags === undefined) return undefined;
  if (!Array.isArray(body.dietaryTags) || body.dietaryTags.some((t) => typeof t !== "string")) {
    throw badRequest("dietaryTags must be an array of strings");
  }
  return body.dietaryTags.map((t) => t.trim()).filter(Boolean).slice(0, 12);
}

function guestRange(body, partial) {
  const out = {};
  if (!partial || body.minGuests !== undefined) {
    out.minGuests = Math.floor(reqNumber(body, "minGuests", { min: 1, max: 100000 }));
  }
  if (!partial || body.maxGuests !== undefined) {
    out.maxGuests = Math.floor(reqNumber(body, "maxGuests", { min: 1, max: 100000 }));
  }
  if (out.minGuests !== undefined && out.maxGuests !== undefined && out.maxGuests < out.minGuests) {
    throw badRequest("maxGuests must be at least minGuests");
  }
  return out;
}

export function validatePackageCreate(body = {}) {
  const categoryId = reqString(body, "categoryId", { max: 24 });
  if (!isValidObjectId(categoryId)) throw badRequest("categoryId is invalid");
  return {
    name: reqString(body, "name", { max: 140 }),
    description: optString(body, "description", { max: 2000, fallback: "" }),
    categoryId,
    pricePerGuest: reqNumber(body, "pricePerGuest", { min: 1, max: 1000000 }),
    ...guestRange(body, false),
    visible: optBoolean(body, "visible", true),
    featured: optBoolean(body, "featured", false),
    imageUrl: optString(body, "imageUrl", { max: 2048, fallback: undefined }),
    dietaryTags: dietaryTags(body) ?? [],
    menuItems: validateMenuItems(body.menuItems),
  };
}

export function validatePackageUpdate(body = {}) {
  const patch = {};
  if (body.name !== undefined) patch.name = reqString(body, "name", { max: 140 });
  if (body.description !== undefined) patch.description = optString(body, "description", { max: 2000, fallback: "" });
  if (body.categoryId !== undefined) {
    const categoryId = reqString(body, "categoryId", { max: 24 });
    if (!isValidObjectId(categoryId)) throw badRequest("categoryId is invalid");
    patch.categoryId = categoryId;
  }
  if (body.pricePerGuest !== undefined) patch.pricePerGuest = reqNumber(body, "pricePerGuest", { min: 1, max: 1000000 });
  Object.assign(patch, guestRange(body, true));
  if (body.visible !== undefined) patch.visible = optBoolean(body, "visible");
  if (body.featured !== undefined) patch.featured = optBoolean(body, "featured");
  if (body.imageUrl !== undefined) patch.imageUrl = optString(body, "imageUrl", { max: 2048, fallback: null });
  const tags = dietaryTags(body);
  if (tags !== undefined) patch.dietaryTags = tags;
  if (body.menuItems !== undefined) patch.menuItems = validateMenuItems(body.menuItems);
  if (Object.keys(patch).length === 0) throw badRequest("Nothing to update");
  return patch;
}
