import { ObjectId } from "mongodb";
import { badRequest, forbidden, notFoundError } from "../../utils/apiError.js";
import { toObjectId } from "../../utils/objectId.js";
import { paginationMeta, parsePagination } from "../../utils/pagination.js";
import { serialize } from "../../utils/serialize.js";
import { publicUser } from "../auth/auth.service.js";

const escapeRegExp = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Challenge 1: backend search / filter / sort / pagination query builder. */
export function buildPackageQuery(query = {}) {
  const filter = { visible: true, isDeleted: { $ne: true } };
  if (query.search) {
    filter.name = { $regex: escapeRegExp(String(query.search).trim()), $options: "i" };
  }
  if (query.category) filter.categoryId = String(query.category);
  const min = Number(query.minPrice);
  const max = Number(query.maxPrice);
  if (Number.isFinite(min) || Number.isFinite(max)) {
    filter.pricePerGuest = {};
    if (Number.isFinite(min)) filter.pricePerGuest.$gte = min;
    if (Number.isFinite(max)) filter.pricePerGuest.$lte = max;
  }
  if (query.featured === "true" || query.featured === true) filter.featured = true;
  const sorts = {
    price_asc: { pricePerGuest: 1 },
    price_desc: { pricePerGuest: -1 },
    newest: { createdAt: -1 },
  };
  return { filter, sort: sorts[query.sort] ?? { createdAt: -1 } };
}

async function withManagerInfo(collections, packages) {
  const ids = [...new Set(packages.map((p) => p.managerId).filter(Boolean))];
  const objectIds = ids
    .filter((id) => /^[0-9a-fA-F]{24}$/.test(id))
    .map((id) => new ObjectId(id));
  const managers = objectIds.length
    ? await collections.users.find({ _id: { $in: objectIds } }).toArray()
    : [];
  const byId = new Map(managers.map((m) => [m._id.toString(), publicUser(m)]));
  return packages.map((p) => ({
    ...serialize(p),
    manager: byId.get(String(p.managerId)) ?? null,
  }));
}

export async function listPackages(collections, query = {}) {
  const { filter, sort } = buildPackageQuery(query);
  const { page, limit, skip } = parsePagination(query);
  const [docs, total] = await Promise.all([
    collections.services.find(filter).sort(sort).skip(skip).limit(limit).toArray(),
    collections.services.countDocuments(filter),
  ]);
  return { data: await withManagerInfo(collections, docs), meta: paginationMeta(total, page, limit) };
}

export async function getPackage(collections, id) {
  const doc = await collections.services.findOne({
    _id: toObjectId(id, "package id"),
    visible: true,
    isDeleted: { $ne: true },
  });
  if (!doc) throw notFoundError("Package not found");
  const [withManager] = await withManagerInfo(collections, [doc]);
  const category = /^[0-9a-fA-F]{24}$/.test(doc.categoryId ?? "")
    ? await collections.categories.findOne({ _id: new ObjectId(doc.categoryId) })
    : null;
  return { ...withManager, category: category ? serialize(category) : null };
}

async function assertCategoryExists(collections, categoryId) {
  const category = await collections.categories.findOne({ _id: toObjectId(categoryId, "categoryId") });
  if (!category) throw badRequest("categoryId does not exist");
}

export async function createPackage(collections, manager, data) {
  await assertCategoryExists(collections, data.categoryId);
  const now = new Date();
  const doc = {
    ...data,
    managerId: manager._id.toString(),
    isDeleted: false,
    createdAt: now,
    updatedAt: now,
  };
  const { insertedId } = await collections.services.insertOne(doc);
  return serialize({ ...doc, _id: insertedId });
}

export async function listMyPackages(collections, manager) {
  const docs = await collections.services
    .find({ managerId: manager._id.toString(), isDeleted: { $ne: true } })
    .sort({ createdAt: -1 })
    .toArray();
  return docs.map(serialize);
}

async function findOwned(collections, id, ownerId) {
  const doc = await collections.services.findOne({ _id: toObjectId(id, "package id") });
  if (!doc || doc.isDeleted) throw notFoundError("Package not found");
  if (ownerId && String(doc.managerId) !== String(ownerId)) {
    throw forbidden("You can only manage your own packages");
  }
  return doc;
}

export async function updatePackage(collections, id, patch, { ownerId = null } = {}) {
  const existing = await findOwned(collections, id, ownerId);
  if (patch.categoryId) await assertCategoryExists(collections, patch.categoryId);
  const minGuests = patch.minGuests ?? existing.minGuests;
  const maxGuests = patch.maxGuests ?? existing.maxGuests;
  if (maxGuests < minGuests) throw badRequest("maxGuests must be at least minGuests");
  const result = await collections.services.findOneAndUpdate(
    { _id: existing._id },
    { $set: { ...patch, updatedAt: new Date() } },
    { returnDocument: "after" },
  );
  return serialize(result?.value ?? result);
}

/** Soft-delete when bookings reference the package; hard-delete otherwise. */
export async function deletePackage(collections, id, { ownerId = null } = {}) {
  const existing = await findOwned(collections, id, ownerId);
  const bookingCount = await collections.bookings.countDocuments({ packageId: id });
  if (bookingCount > 0) {
    await collections.services.updateOne(
      { _id: existing._id },
      { $set: { isDeleted: true, visible: false, updatedAt: new Date() } },
    );
    return { id, softDeleted: true, bookingCount };
  }
  await collections.services.deleteOne({ _id: existing._id });
  return { id, softDeleted: false, bookingCount: 0 };
}
