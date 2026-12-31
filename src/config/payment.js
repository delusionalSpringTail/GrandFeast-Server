import Stripe from "stripe";
import { env } from "./env.js";

/**
 * Stripe only (no SSLCommerz). Prices are BDT major units; Stripe charges
 * in the smallest unit (paisa), so amounts are multiplied by 100.
 * Currency is overridable via STRIPE_CURRENCY if the Stripe account's
 * settlement currency differs. Webhook verification needs
 * STRIPE_WEBHOOK_SECRET (added by friday after registering the webhook);
 * until then, GET /api/payments/verify/:sessionId confirms server-side.
 */
let stripe = null;
export function getStripe() {
  if (!env.stripeSecretKey) return null;
  if (!stripe) stripe = new Stripe(env.stripeSecretKey);
  return stripe;
}
export const stripeCurrency = () =>
  (process.env.STRIPE_CURRENCY || "bdt").toLowerCase();
export const toSmallestUnit = (amount) => Math.round(Number(amount) * 100);
