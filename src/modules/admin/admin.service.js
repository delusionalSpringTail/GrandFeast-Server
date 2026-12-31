import { badRequest, conflict, forbidden, notFoundError } from "../../utils/apiError.js";
import { toObjectId } from "../../utils/objectId.js";
import { paginationMeta, parsePagination } from "../../utils/pagination.js";
import { serialize } from "../../utils/serialize.js";
import { normalizeRole, publicUser } from "../auth/auth.service.js";
import { serializeBooking } from "../bookings/bookings.service.js";
import { deletePackage, updatePackage } from "../packages/packages.service.js";
import { validatePackageUpdate } from "../packages/packages.validation.js";

const escapeRegExp = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const searchFilter = (q) =>
  q ? { $or: [{ name: { $regex: escapeRegExp(q), $options: "i" } }, { email: { $regex: escapeRegExp(q), $options: "i" } }] } : {};

async function findUser(collections, id) {
  const user = await collections.users.findOne({ _id: toObjectId(id, "user id") });
  if (!user) throw notFoundError("User not found");
  return user;
}
const withCounts = async (collections, user) => ({
  ...publicUser(user),
  packageCount: await collections.services.countDocuments({ managerId: user._id.toString(), isDeleted: { $ne: true } }),
  bookingCount: await collections.bookings.countDocuments({ managerId: user._id.toString() }),
});

/* ---- Managers ---- */
export async function listManagers(collections, query = {}) {
  const docs = await collections.users.find({ role: "manager", ...searchFilter(query.search) }).toArray();
  return Promise.all(docs.map((u) => withCounts(collections, u)));
}
export async function listManagerRequests(collections) {
  const docs = await collections.users.find({ managerRequest: true }).toArray();
  return docs.filter((u) => normalizeRole(u.role) === "user").map(publicUser);
}
/** Promote an existing account to manager by email (no fake user creation). */
export async function authorizeManager(collections, email) {
  if (typeof email !== "string" || !email.trim()) throw badRequest("email is required");
  const user = await collections.users.findOne({ email: email.trim().toLowerCase() });
  if (!user) throw notFoundError("No account with that email — ask them to register first");
  await collections.users.updateOne(
    { _id: user._id },
    { $set: { role: "manager", managerRequest: false, isActive: true, updatedAt: new Date() } },
  );
  return publicUser({ ...user, role: "manager", managerRequest: false, isActive: true });
}
export async function declineManagerRequest(collections, id) {
  const user = await findUser(collections, id);
  await collections.users.updateOne({ _id: user._id }, { $set: { managerRequest: false, updatedAt: new Date() } });
  return publicUser({ ...user, managerRequest: false });
}
/** Activate/deactivate a manager. isActive===false is enforced in requireAuth. */
export async function setManagerActive(collections, id, isActive) {
  if (typeof isActive !== "boolean") throw badRequest("isActive must be a boolean");
  const user = await findUser(collections, id);
  if (normalizeRole(user.role) !== "manager") throw badRequest("User is not a manager");
  await collections.users.updateOne({ _id: user._id }, { $set: { isActive, updatedAt: new Date() } });
  return publicUser({ ...user, isActive });
}
export async function getManagerDetail(collections, id) {
  const user = await findUser(collections, id);
  const [packages, bookings] = await Promise.all([
    collections.services.find({ managerId: id }).sort({ createdAt: -1 }).toArray(),
    collections.bookings.find({ managerId: id }).sort({ createdAt: -1 }).toArray(),
  ]);
  return { manager: await withCounts(collections, user), packages: packages.map(serialize), bookings: bookings.map(serializeBooking) };
}

/* ---- Customers / users ---- */
export async function listCustomers(collections, query = {}) {
  const { page, limit, skip } = parsePagination(query, { defaultLimit: 20 });
  const filter = { ...searchFilter(query.search) };
  if (query.role) filter.role = String(query.role);
  const [docs, total] = await Promise.all([
    collections.users.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).toArray(),
    collections.users.countDocuments(filter),
  ]);
  const data = await Promise.all(docs.map(async (u) => ({
    ...publicUser(u),
    bookingCount: await collections.bookings.countDocuments({ customerId: u._id.toString() }),
  })));
  return { data, meta: paginationMeta(total, page, limit) };
}
export async function getCustomer(collections, id) {
  const user = await findUser(collections, id);
  const bookings = await collections.bookings.find({ customerId: id }).sort({ createdAt: -1 }).toArray();
  return { customer: publicUser(user), bookings: bookings.map(serializeBooking) };
}
export async function setUserRole(collections, actor, id, role) {
  if (!["user", "manager", "admin"].includes(role)) throw badRequest("role must be user, manager, or admin");
  if (actor._id.toString() === id && role !== "admin") {
    throw forbidden("You cannot demote your own admin account");
  }
  const user = await findUser(collections, id);
  const patch = { role, updatedAt: new Date() };
  if (role === "manager") { patch.managerRequest = false; patch.isActive = true; }
  await collections.users.updateOne({ _id: user._id }, { $set: patch });
  return publicUser({ ...user, ...patch });
}
export async function setUserBlocked(collections, actor, id, isBlocked) {
  if (typeof isBlocked !== "boolean") throw badRequest("isBlocked must be a boolean");
  if (actor._id.toString() === id && isBlocked) throw forbidden("You cannot block your own account");
  const user = await findUser(collections, id);
  await collections.users.updateOne({ _id: user._id }, { $set: { isBlocked, updatedAt: new Date() } });
  return publicUser({ ...user, isBlocked });
}

/* ---- Packages (all, incl. hidden) ---- */
export async function listAllPackages(collections, query = {}) {
  const { page, limit, skip } = parsePagination(query, { defaultLimit: 20 });
  const filter = { isDeleted: { $ne: true } };
  if (query.search) filter.name = { $regex: escapeRegExp(String(query.search)), $options: "i" };
  if (query.category) filter.categoryId = String(query.category);
  if (query.manager) filter.managerId = String(query.manager);
  if (query.visibility === "visible") filter.visible = true;
  if (query.visibility === "hidden") filter.visible = false;
  const [docs, total] = await Promise.all([
    collections.services.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).toArray(),
    collections.services.countDocuments(filter),
  ]);
  return { data: docs.map(serialize), meta: paginationMeta(total, page, limit) };
}
export const editPackage = (collections, id, body) =>
  updatePackage(collections, id, validatePackageUpdate(body), { ownerId: null });
export async function setPackageVisibility(collections, id, visible) {
  if (typeof visible !== "boolean") throw badRequest("visible must be a boolean");
  return updatePackage(collections, id, { visible }, { ownerId: null });
}
export const removePackage = (collections, id) => deletePackage(collections, id, { ownerId: null });

/* ---- Bookings moderation ---- */
export async function listAllBookings(collections, query = {}) {
  const { page, limit, skip } = parsePagination(query, { defaultLimit: 20 });
  const filter = {};
  if (query.manager) filter.managerId = String(query.manager);
  if (query.status) filter.status = String(query.status);
  if (query.paymentStatus) filter.paymentStatus = String(query.paymentStatus);
  if (query.flagged === "true") filter.flagged = true;
  if (query.from || query.to) {
    filter.eventDate = {};
    if (query.from) filter.eventDate.$gte = new Date(query.from);
    if (query.to) filter.eventDate.$lte = new Date(query.to);
  }
  let docs = await collections.bookings.find(filter).sort({ createdAt: -1 }).toArray();
  if (query.search) {
    // Search by customer name/email via user lookup, then match bookings.
    const users = await collections.users.find(searchFilter(String(query.search))).toArray();
    const ids = new Set(users.map((u) => u._id.toString()));
    const q = String(query.search).toLowerCase();
    docs = docs.filter((b) => ids.has(b.customerId) || (b.ref ?? "").toLowerCase().includes(q));
  }
  const total = docs.length;
  return { data: docs.slice(skip, skip + limit).map(serializeBooking), meta: paginationMeta(total, page, limit) };
}
export async function getBookingAdmin(collections, id) {
  const doc = await collections.bookings.findOne({ _id: toObjectId(id, "booking id") });
  if (!doc) throw notFoundError("Booking not found");
  return serializeBooking(doc);
}
export async function resolveReport(collections, id) {
  const doc = await getBookingAdmin(collections, id);
  await collections.bookings.updateOne(
    { _id: toObjectId(id) },
    { $set: { flagged: false, reportNote: null, resolvedAt: new Date(), updatedAt: new Date() } },
  );
  return { ...doc, flagged: false, reportNote: null };
}
/** Suspend/cancel a fraudulent booking (never a Completed/paid one). */
export async function cancelBookingAdmin(collections, id) {
  const doc = await collections.bookings.findOne({ _id: toObjectId(id, "booking id") });
  if (!doc) throw notFoundError("Booking not found");
  if (doc.status === "Completed" || doc.paymentStatus === "Paid") {
    throw conflict("Completed or paid bookings cannot be cancelled");
  }
  if (doc.status === "Cancelled") return serializeBooking(doc);
  await collections.bookings.updateOne(
    { _id: doc._id },
    { $set: { status: "Cancelled", flagged: false, updatedAt: new Date() } },
  );
  return serializeBooking({ ...doc, status: "Cancelled", flagged: false });
}
