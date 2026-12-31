import { randomUUID } from "node:crypto";
import { ObjectId } from "mongodb";
import { badRequest, conflict, forbidden, notFoundError } from "../../utils/apiError.js";
import { toObjectId } from "../../utils/objectId.js";
import { serialize } from "../../utils/serialize.js";
import { normalizeRole, publicUser } from "../auth/auth.service.js";

export const bookingRef = () =>
  `GF-BK-${randomUUID().replace(/-/g, "").slice(0, 8).toUpperCase()}`;

export function serializeBooking(doc) {
  if (!doc) return doc;
  const out = serialize(doc);
  if (out.eventDate instanceof Date) out.eventDate = out.eventDate.toISOString();
  return out;
}

async function findBooking(collections, id) {
  const doc = await collections.bookings.findOne({ _id: toObjectId(id, "booking id") });
  if (!doc) throw notFoundError("Booking not found");
  return doc;
}

/**
 * Create a Pending booking. Fixed pricing: totalAmount is computed here from
 * the stored package (pricePerGuest x guestCount); client-sent amounts are
 * never read. Package/menu/price/manager data is snapshotted onto the
 * booking so later package edits or soft-deletes cannot break history.
 */
export async function createBooking(collections, customer, data) {
  const pkg = await collections.services.findOne({
    _id: toObjectId(data.packageId, "packageId"),
    visible: true,
    isDeleted: { $ne: true },
  });
  if (!pkg) throw notFoundError("Package not found");
  if (data.guestCount < pkg.minGuests) {
    throw badRequest(`guestCount must be at least ${pkg.minGuests} for this package`);
  }
  if (pkg.maxGuests && data.guestCount > pkg.maxGuests) {
    throw badRequest(`guestCount must be at most ${pkg.maxGuests} for this package`);
  }

  const manager = /^[0-9a-fA-F]{24}$/.test(pkg.managerId ?? "")
    ? await collections.users.findOne({ _id: new ObjectId(pkg.managerId) })
    : null;
  const category = /^[0-9a-fA-F]{24}$/.test(pkg.categoryId ?? "")
    ? await collections.categories.findOne({ _id: new ObjectId(pkg.categoryId) })
    : null;

  const now = new Date();
  const doc = {
    ref: bookingRef(),
    customerId: customer._id.toString(),
    managerId: String(pkg.managerId),
    packageId: pkg._id.toString(),
    eventDate: data.eventDate,
    eventTime: data.eventTime,
    venue: data.venue,
    eventType: data.eventType,
    guestCount: data.guestCount,
    notes: data.notes,
    pricePerGuest: pkg.pricePerGuest,
    totalAmount: pkg.pricePerGuest * data.guestCount,
    status: "Pending",
    paymentStatus: "Awaiting Payment",
    flagged: false,
    reportNote: null,
    rejectionNote: null,
    snapshot: {
      packageName: pkg.name,
      categoryId: pkg.categoryId ?? null,
      categoryName: category?.name ?? null,
      imageUrl: pkg.imageUrl ?? null,
      pricePerGuest: pkg.pricePerGuest,
      minGuests: pkg.minGuests,
      maxGuests: pkg.maxGuests,
      menuItems: pkg.menuItems ?? [],
      manager: manager ? publicUser(manager) : null,
    },
    createdAt: now,
    updatedAt: now,
  };
  const { insertedId } = await collections.bookings.insertOne(doc);
  return serializeBooking({ ...doc, _id: insertedId });
}

export async function listMyBookings(collections, customer) {
  const docs = await collections.bookings
    .find({ customerId: customer._id.toString() })
    .sort({ createdAt: -1 })
    .toArray();
  return docs.map(serializeBooking);
}

/** Owner, assigned manager, or admin only. */
export async function getBookingForActor(collections, actor, id) {
  const doc = await findBooking(collections, id);
  const actorId = actor._id.toString();
  const allowed =
    normalizeRole(actor.role) === "admin" ||
    doc.customerId === actorId ||
    doc.managerId === actorId;
  if (!allowed) throw forbidden("You do not have access to this booking");
  return serializeBooking(doc);
}

/** Owner may cancel only while Pending; confirmed events cannot be cancelled here. */
export async function cancelBooking(collections, customer, id) {
  const doc = await findBooking(collections, id);
  if (doc.customerId !== customer._id.toString()) {
    throw forbidden("You can only cancel your own bookings");
  }
  if (doc.status !== "Pending") {
    throw conflict(`Only Pending bookings can be cancelled (current: ${doc.status})`);
  }
  const result = await collections.bookings.findOneAndUpdate(
    { _id: doc._id, status: "Pending" },
    { $set: { status: "Cancelled", updatedAt: new Date() } },
    { returnDocument: "after" },
  );
  const updated = result?.value ?? result;
  if (!updated) throw conflict("Booking status changed; please refresh");
  return serializeBooking(updated);
}

/** Flag a booking for admin review (owner or assigned manager). */
export async function reportBooking(collections, actor, id, { reportNote }) {
  const doc = await findBooking(collections, id);
  const actorId = actor._id.toString();
  if (doc.customerId !== actorId && doc.managerId !== actorId) {
    throw forbidden("You can only report your own bookings");
  }
  await collections.bookings.updateOne(
    { _id: doc._id },
    { $set: { flagged: true, reportNote, reportedBy: actorId, updatedAt: new Date() } },
  );
  return serializeBooking({ ...doc, flagged: true, reportNote, reportedBy: actorId });
}

export { findBooking };
