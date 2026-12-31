import { conflict, notFoundError } from "../../utils/apiError.js";
import { toObjectId } from "../../utils/objectId.js";
import { serialize } from "../../utils/serialize.js";

export async function listCategories(collections) {
  const [categories, counts] = await Promise.all([
    collections.categories.find({}).sort({ name: 1 }).toArray(),
    collections.services
      .aggregate([
        { $match: { isDeleted: { $ne: true } } },
        { $group: { _id: "$categoryId", count: { $sum: 1 } } },
      ])
      .toArray(),
  ]);
  const byId = new Map(counts.map((c) => [String(c._id), c.count]));
  return categories.map((c) => ({
    ...serialize(c),
    packageCount: byId.get(c._id.toString()) ?? 0,
  }));
}

export async function createCategory(collections, data) {
  const now = new Date();
  const doc = { ...data, createdAt: now, updatedAt: now };
  const { insertedId } = await collections.categories.insertOne(doc);
  return serialize({ ...doc, _id: insertedId });
}

export async function updateCategory(collections, id, patch) {
  const _id = toObjectId(id, "category id");
  const result = await collections.categories.findOneAndUpdate(
    { _id },
    { $set: { ...patch, updatedAt: new Date() } },
    { returnDocument: "after" },
  );
  const doc = result?.value ?? result; // driver v6+ returns doc directly
  if (!doc) throw notFoundError("Category not found");
  return serialize(doc);
}

export async function deleteCategory(collections, id) {
  const _id = toObjectId(id, "category id");
  const existing = await collections.categories.findOne({ _id });
  if (!existing) throw notFoundError("Category not found");
  const inUse = await collections.services.countDocuments({
    categoryId: id,
    isDeleted: { $ne: true },
  });
  if (inUse > 0) {
    throw conflict(
      `Category is used by ${inUse} package(s); reassign or remove those packages first`,
    );
  }
  await collections.categories.deleteOne({ _id });
  return { id };
}
