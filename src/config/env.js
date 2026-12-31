import "dotenv/config";

/**
 * Central environment config. Only key NAMES are documented here and in
 * .env.example — never commit real values.
 * Known keys: MONGODB_URI, CLIENT_URL, STRIPE_SECRET_KEY.
 * Optional: PORT, NODE_ENV, DB_NAME, BETTER_AUTH_URL (defaults to
 * CLIENT_URL; Better Auth JWKS is read from <BETTER_AUTH_URL>/api/auth/jwks),
 * STRIPE_WEBHOOK_SECRET, STRIPE_CURRENCY (default bdt), GEMINI_API_KEY.
 */
export const env = {
  nodeEnv: process.env.NODE_ENV || "development",
  isProduction: process.env.NODE_ENV === "production",
  port: Number(process.env.PORT) || 8000,
  mongodbUri: process.env.MONGODB_URI || "",
  dbName: process.env.DB_NAME || "grandFeast",
  clientUrls: (process.env.CLIENT_URL || "http://localhost:3000")
    .split(",")
    .map((u) => u.trim().replace(/\/$/, ""))
    .filter(Boolean),
  betterAuthUrl: (
    process.env.BETTER_AUTH_URL ||
    (process.env.CLIENT_URL || "http://localhost:3000").split(",")[0]
  )
    .trim()
    .replace(/\/$/, ""),
  stripeSecretKey: process.env.STRIPE_SECRET_KEY || "",
  stripeWebhookSecret: process.env.STRIPE_WEBHOOK_SECRET || "",
  geminiApiKey: process.env.GEMINI_API_KEY || "",
};
