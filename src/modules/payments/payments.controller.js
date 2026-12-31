import { getCollections } from "../../config/db.js";
import { env } from "../../config/env.js";
import { getStripe } from "../../config/payment.js";
import { ApiError, badRequest } from "../../utils/apiError.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendSuccess } from "../../utils/apiResponse.js";
import { reqString } from "../../utils/validate.js";
import * as service from "./payments.service.js";

export const checkout = asyncHandler(async (req, res) =>
  sendSuccess(res, {
    message: "Checkout session created",
    data: await service.createCheckout(
      req.collections,
      req.user,
      reqString(req.body ?? {}, "bookingId", { max: 24 }),
    ),
  }),
);
export const verify = asyncHandler(async (req, res) =>
  sendSuccess(res, {
    message: "Payment verification",
    data: await service.verifySession(req.collections, req.user, req.params.sessionId),
  }),
);
export const myPayments = asyncHandler(async (req, res) =>
  sendSuccess(res, { message: "My payments", data: await service.listCustomerPayments(req.collections, req.user) }),
);
export const managerPayments = asyncHandler(async (req, res) =>
  sendSuccess(res, { message: "Manager payments", data: await service.listManagerPayments(req.collections, req.user) }),
);
export const managerPaymentDetail = asyncHandler(async (req, res) =>
  sendSuccess(res, { message: "Payment detail", data: await service.getManagerPayment(req.collections, req.user, req.params.id) }),
);
export const adminTransactions = asyncHandler(async (req, res) =>
  sendSuccess(res, { message: "All transactions", data: await service.listAdminTransactions(req.collections, req.query) }),
);

/**
 * Stripe webhook — mounted with express.raw BEFORE express.json in app.js.
 * Signature is verified against STRIPE_WEBHOOK_SECRET; without the secret
 * the endpoint answers 503 (verify endpoint remains the fallback).
 */
export const webhook = asyncHandler(async (req, res) => {
  const stripe = getStripe();
  if (!stripe || !env.stripeWebhookSecret) {
    throw new ApiError(503, "Stripe webhook is not configured yet");
  }
  const signature = req.headers["stripe-signature"];
  if (!signature) throw badRequest("Missing stripe-signature header");
  let event;
  try {
    event = stripe.webhooks.constructEvent(req.body, signature, env.stripeWebhookSecret);
  } catch {
    throw badRequest("Webhook signature verification failed");
  }
  const collections = await getCollections();
  const data = await service.handleWebhookEvent(collections, event);
  return sendSuccess(res, { message: "Webhook received", data });
});
