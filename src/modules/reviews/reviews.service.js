import { conflict, forbidden, notFoundError } from "../../utils/apiError.js";
import { toObjectId } from "../../utils/objectId.js";
import { serialize } from "../../utils/serialize.js";
import { parseLimit } from "./reviews.validation.js";

export function serializeReview(doc) {
  if (!doc) return doc;
  const out = serialize(doc);
  return {
    ...out,
    customer: {
      id: out.customerId,
      name: out.customerName ?? "GrandFeast customer",
      image: out.customerImage ?? undefined,
    },
    packageName: out.packageName ?? out.snapshot?.packageName ?? undefined,
  };
}

/**
 * One review per booking, submitted by the booking owner only after the
 * event is Completed. Customer/package display data is snapshotted so
 * testimonials stay intact if profiles or packages change later.
 */
export async function createReview(collections, customer, data) {
  const booking = await collections.bookings.findOne({
    _id: toObjectId(data.bookingId, "bookingId"),
  });
  if (!booking) throw notFoundError("Booking not found");
  if (booking.customerId !== customer._id.toString()) {
    throw forbidden("You can only review your own bookings");
  }
  if (booking.status !== "Completed") {
    throw conflict("Reviews unlock only after the event is Completed");
  }
  const existing = await collections.reviews.findOne({
    bookingId: booking._id.toString(),
  });
  if (existing) throw conflict("This booking has already been reviewed");

  const now = new Date();
  const doc = {
    bookingId: booking._id.toString(),
    bookingRef: booking.ref,
    customerId: customer._id.toString(),
    customerName: customer.name ?? "GrandFeast customer",
    customerImage: customer.image ?? null,
    managerId: booking.managerId,
    packageId: booking.packageId,
    packageName: booking.snapshot?.packageName ?? null,
    rating: data.rating,
    comment: data.comment,
    createdAt: now,
    updatedAt: now,
  };
  try {
    const { insertedId } = await collections.reviews.insertOne(doc);
    return serializeReview({ ...doc, _id: insertedId });
  } catch (err) {
    // Unique index on bookingId (see config/db ensureIndexes) races.
    if (err?.code === 11000) throw conflict("This booking has already been reviewed");
    throw err;
  }
}

/** Public testimonials for the home page. */
export async function listTestimonials(collections, query = {}) {
  const filter = {};
  const minRating = Number(query.minRating);
  if (Number.isFinite(minRating)) {
    filter.rating = { $gte: Math.min(5, Math.max(1, minRating)) };
  }
  const docs = await collections.reviews
    .find(filter)
    .sort({ rating: -1, createdAt: -1 })
    .limit(parseLimit(query, 6, 24))
    .toArray();
  return docs.map(serializeReview);
}

export async function listMyReviews(collections, customer) {
  const docs = await collections.reviews
    .find({ customerId: customer._id.toString() })
    .sort({ createdAt: -1 })
    .toArray();
  return docs.map(serializeReview);
}

export async function listPackageReviews(collections, packageId, query = {}) {
  toObjectId(packageId, "package id");
  const docs = await collections.reviews
    .find({ packageId: String(packageId) })
    .sort({ createdAt: -1 })
    .limit(parseLimit(query, 12, 50))
    .toArray();
  const averageRating = docs.length
    ? Math.round((docs.reduce((sum, r) => sum + r.rating, 0) / docs.length) * 10) / 10
    : null;
  return { reviews: docs.map(serializeReview), averageRating, total: docs.length };
}
