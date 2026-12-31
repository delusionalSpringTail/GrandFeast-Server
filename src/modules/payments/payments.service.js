import { randomUUID } from "node:crypto";
import { env } from "../../config/env.js";
import { getStripe, stripeCurrency, toSmallestUnit } from "../../config/payment.js";
import { badRequest, conflict, forbidden, notFoundError, ApiError } from "../../utils/apiError.js";
import { toObjectId } from "../../utils/objectId.js";
import { serialize } from "../../utils/serialize.js";

export const transactionRef = () =>
  `GF-${randomUUID().replace(/-/g, "").slice(0, 12).toUpperCase()}`;

const serializePayment = (doc) => {
  const out = serialize(doc);
  return out;
};

async function findBooking(collections, id) {
  const doc = await collections.bookings.findOne({ _id: toObjectId(id, "booking id") });
  if (!doc) throw notFoundError("Booking not found");
  return doc;
}

function requireStripe(stripe) {
  const client = stripe ?? getStripe();
  if (!client) throw new ApiError(503, "Stripe is not configured on the server");
  return client;
}

/**
 * Start a Stripe Checkout session for a Completed, unpaid booking owned by
 * the caller. Amount always comes from the DB booking totalAmount — a
 * single full payment; no partial/advance payments, no client amounts.
 */
export async function createCheckout(collections, customer, bookingId, { stripe } = {}) {
  const booking = await findBooking(collections, bookingId);
  if (booking.customerId !== customer._id.toString()) {
    throw forbidden("You can only pay for your own bookings");
  }
  if (booking.status !== "Completed") {
    throw badRequest("Payment unlocks only after the event is Completed");
  }
  if (booking.paymentStatus === "Paid") throw conflict("This booking is already paid");
  const alreadyPaid = await collections.payments.findOne({
    bookingId: booking._id.toString(),
    status: "Paid",
  });
  if (alreadyPaid) throw conflict("This booking is already paid");

  const client = requireStripe(stripe);
  const transactionId = transactionRef();
  const currency = stripeCurrency();
  const clientUrl = env.clientUrls[0];
  const session = await client.checkout.sessions.create({
    mode: "payment",
    payment_method_types: ["card"],
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency,
          unit_amount: toSmallestUnit(booking.totalAmount),
          product_data: {
            name: `GrandFeast booking ${booking.ref}`,
            description: booking.snapshot?.packageName ?? "Catering package",
          },
        },
      },
    ],
    success_url: `${clientUrl}/dashboard/user/bookings/${booking._id}?payment=success&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${clientUrl}/dashboard/user/bookings/${booking._id}?payment=cancelled`,
    metadata: {
      bookingId: booking._id.toString(),
      transactionId,
      customerId: booking.customerId,
    },
  });

  const now = new Date();
  const payment = {
    transactionId,
    bookingId: booking._id.toString(),
    bookingRef: booking.ref,
    customerId: booking.customerId,
    managerId: booking.managerId,
    amount: booking.totalAmount,
    currency: currency.toUpperCase(),
    status: "Pending",
    method: "Stripe",
    stripeSessionId: session.id,
    createdAt: now,
    updatedAt: now,
  };
  const { insertedId } = await collections.payments.insertOne(payment);
  return {
    checkoutUrl: session.url,
    sessionId: session.id,
    transactionId,
    payment: serializePayment({ ...payment, _id: insertedId }),
  };
}

/**
 * Mark a booking Paid exactly once (atomic claim on paymentStatus), and
 * settle its payment record. Safe to call repeatedly (webhook + verify).
 */
export async function markBookingPaid(collections, { bookingId, sessionId, transactionId }) {
  const claimed = await collections.bookings.findOneAndUpdate(
    { _id: toObjectId(bookingId, "booking id"), paymentStatus: { $ne: "Paid" } },
    { $set: { paymentStatus: "Paid", paidAt: new Date(), updatedAt: new Date() } },
    { returnDocument: "after" },
  );
  const booking = claimed?.value ?? claimed;
  const paymentFilter = sessionId
    ? { stripeSessionId: sessionId }
    : { transactionId };
  await collections.payments.updateOne(paymentFilter, {
    $set: { status: "Paid", paidAt: new Date(), updatedAt: new Date() },
  });
  const payment = await collections.payments.findOne(paymentFilter);
  return { booking, payment: payment ? serializePayment(payment) : null, alreadyPaid: !booking };
}

/** Server-side verification fallback (also used after Checkout redirect). */
export async function verifySession(collections, customer, sessionId, { stripe } = {}) {
  const client = requireStripe(stripe);
  const session = await client.checkout.sessions.retrieve(sessionId);
  const bookingId = session.metadata?.bookingId;
  if (!bookingId) throw badRequest("Checkout session has no booking reference");
  const booking = await findBooking(collections, bookingId);
  if (booking.customerId !== customer._id.toString()) {
    throw forbidden("You can only verify your own payments");
  }
  if (session.payment_status !== "paid") {
    return { paid: false, status: session.payment_status, bookingId };
  }
  if (session.amount_total !== toSmallestUnit(booking.totalAmount)) {
    throw badRequest("Paid amount does not match booking total");
  }
  const result = await markBookingPaid(collections, {
    bookingId,
    sessionId: session.id,
    transactionId: session.metadata?.transactionId,
  });
  return { paid: true, alreadyPaid: result.alreadyPaid, payment: result.payment, bookingId };
}

/** Stripe webhook event handling (signature verified in controller). */
export async function handleWebhookEvent(collections, event) {
  const obj = event.data?.object ?? {};
  if (event.type === "checkout.session.completed" && obj.payment_status === "paid") {
    await markBookingPaid(collections, {
      bookingId: obj.metadata?.bookingId,
      sessionId: obj.id,
      transactionId: obj.metadata?.transactionId,
    });
  } else if (
    event.type === "checkout.session.expired" ||
    event.type === "payment_intent.payment_failed"
  ) {
    const sessionId = obj.id;
    await collections.payments.updateOne(
      { stripeSessionId: sessionId, status: "Pending" },
      { $set: { status: "Failed", updatedAt: new Date() } },
    );
  }
  return { received: true };
}

export async function listCustomerPayments(collections, customer) {
  const docs = await collections.payments
    .find({ customerId: customer._id.toString() })
    .sort({ createdAt: -1 })
    .toArray();
  return docs.map(serializePayment);
}
export async function listManagerPayments(collections, manager) {
  const docs = await collections.payments
    .find({ managerId: manager._id.toString() })
    .sort({ createdAt: -1 })
    .toArray();
  return docs.map(serializePayment);
}
export async function getManagerPayment(collections, manager, id) {
  const doc = await collections.payments.findOne({ _id: toObjectId(id, "payment id") });
  if (!doc) throw notFoundError("Payment not found");
  if (doc.managerId !== manager._id.toString()) {
    throw forbidden("You can only view payments for your own bookings");
  }
  return serializePayment(doc);
}
export async function listAdminTransactions(collections, query = {}) {
  const filter = {};
  if (query.status) filter.status = String(query.status);
  const docs = await collections.payments.find(filter).sort({ createdAt: -1 }).toArray();
  return docs.map(serializePayment);
}
