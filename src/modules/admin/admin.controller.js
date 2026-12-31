import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendSuccess } from "../../utils/apiResponse.js";
import * as service from "./admin.service.js";

const ok = (message, fn) => asyncHandler(async (req, res) => {
  const out = await fn(req);
  const { data, meta } = out?.meta ? out : { data: out, meta: undefined };
  return sendSuccess(res, { message, data, meta });
});
export const managers = ok("Managers", (r) => service.listManagers(r.collections, r.query));
export const managerRequests = ok("Manager requests", (r) => service.listManagerRequests(r.collections));
export const authorize = ok("Manager authorized", (r) => service.authorizeManager(r.collections, r.body?.email));
export const declineRequest = ok("Manager request declined", (r) => service.declineManagerRequest(r.collections, r.params.id));
export const managerActive = ok("Manager status updated", (r) => service.setManagerActive(r.collections, r.params.id, r.body?.isActive));
export const managerDetail = ok("Manager detail", (r) => service.getManagerDetail(r.collections, r.params.id));
export const customers = ok("Customers", (r) => service.listCustomers(r.collections, r.query));
export const customerDetail = ok("Customer detail", (r) => service.getCustomer(r.collections, r.params.id));
export const customerRole = ok("Role updated", (r) => service.setUserRole(r.collections, r.user, r.params.id, r.body?.role));
export const customerBlock = ok("Block status updated", (r) => service.setUserBlocked(r.collections, r.user, r.params.id, r.body?.isBlocked));
export const packages = ok("All packages", (r) => service.listAllPackages(r.collections, r.query));
export const packageEdit = ok("Package updated", (r) => service.editPackage(r.collections, r.params.id, r.body ?? {}));
export const packageVisibility = ok("Package visibility updated", (r) => service.setPackageVisibility(r.collections, r.params.id, r.body?.visible));
export const packageRemove = ok("Package removed", (r) => service.removePackage(r.collections, r.params.id));
export const bookings = ok("All bookings", (r) => service.listAllBookings(r.collections, r.query));
export const bookingDetail = ok("Booking detail", (r) => service.getBookingAdmin(r.collections, r.params.id));
export const bookingResolve = ok("Report resolved", (r) => service.resolveReport(r.collections, r.params.id));
export const bookingCancel = ok("Booking cancelled", (r) => service.cancelBookingAdmin(r.collections, r.params.id));
