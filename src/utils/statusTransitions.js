export const BOOKING_STATUSES = [
  "Pending", "Confirmed", "Preparation", "In Progress",
  "Completed", "Cancelled", "Rejected",
];
/** Forward-only event workflow; no skipping, no going back. */
export const EVENT_FLOW = ["Confirmed", "Preparation", "In Progress", "Completed"];
export function nextEventStatus(current) {
  const i = EVENT_FLOW.indexOf(current);
  return i >= 0 && i < EVENT_FLOW.length - 1 ? EVENT_FLOW[i + 1] : null;
}
export function canTransitionEvent(from, to) {
  return nextEventStatus(from) === to;
}
export const PAYMENT_STATUSES = ["Pending", "Paid", "Failed", "Refunded", "Awaiting Payment"];
