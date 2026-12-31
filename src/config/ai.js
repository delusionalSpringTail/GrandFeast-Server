import { env } from "./env.js";

/**
 * GrandFeast Assistant (Gemini). The API key is added by friday later via
 * GEMINI_API_KEY in .env / Vercel — until then the endpoint returns a clean
 * 503 instead of crashing. Model overridable via GEMINI_MODEL.
 */
export const aiConfig = () => ({
  apiKey: env.geminiApiKey,
  model: process.env.GEMINI_MODEL || "gemini-2.0-flash",
  configured: Boolean(env.geminiApiKey),
});
