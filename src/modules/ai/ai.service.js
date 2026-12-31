import { aiConfig } from "../../config/ai.js";
import { ApiError } from "../../utils/apiError.js";
import { serialize } from "../../utils/serialize.js";

const card = (p) => ({
  id: p.id ?? p._id?.toString(),
  name: p.name,
  description: p.description ?? "",
  pricePerGuest: p.pricePerGuest,
  minGuests: p.minGuests,
  maxGuests: p.maxGuests,
  categoryId: p.categoryId ?? null,
  imageUrl: p.imageUrl ?? undefined,
  dietaryTags: p.dietaryTags ?? [],
});

/**
 * Grounded system prompt: the model may only talk about packages that are
 * actually in the database right now — never invented names/prices.
 */
export function buildGroundedPrompt(packages, categories) {
  const catalog = packages.map((p) => ({
    id: p.id ?? p._id?.toString(),
    name: p.name,
    description: p.description ?? "",
    pricePerGuestBDT: p.pricePerGuest,
    minGuests: p.minGuests,
    maxGuests: p.maxGuests,
    categoryId: p.categoryId ?? null,
    dietaryTags: p.dietaryTags ?? [],
    menuItems: (p.menuItems ?? []).map((m) => `${m.name} (${m.category})`),
  }));
  return [
    "You are the GrandFeast Assistant for GrandFeast, a catering service platform in Bangladesh.",
    "Answer helpfully and concisely. Prices are in BDT (৳) per guest and are FIXED — never suggest negotiation, discounts, advance payment, or partial payment.",
    "How GrandFeast works: browse packages, send a booking request, the catering manager accepts or rejects it, the event progresses Confirmed -> Preparation -> In Progress -> Completed, and the customer pays in full online only AFTER the event is Completed.",
    "STRICT GROUNDING RULES:",
    "- Only recommend packages from the live catalog below. Never invent packages, prices, menus, managers, or availability.",
    "- If nothing matches, say so honestly and suggest the closest real option or browsing all packages.",
    "- Total estimate = pricePerGuest x guestCount, only for catalog packages.",
    `Categories: ${JSON.stringify(categories.map((c) => ({ id: c.id ?? c._id?.toString(), name: c.name })))}`,
    `Live package catalog: ${JSON.stringify(catalog)}`,
    'Reply with ONLY a JSON object: {"reply": "your answer", "recommendedPackageIds": ["ids from the catalog, max 4, empty if none"]}',
  ].join("\n");
}

/** Parse model JSON (with plain-text fallback); drop unknown package ids. */
export function parseModelReply(text, packages) {
  const byId = new Map(packages.map((p) => [String(p.id ?? p._id), p]));
  const cleaned = String(text ?? "").replace(/```json|```/g, "").trim();
  try {
    const parsed = JSON.parse(cleaned);
    const ids = Array.isArray(parsed.recommendedPackageIds)
      ? parsed.recommendedPackageIds.map(String).filter((id) => byId.has(id)).slice(0, 4)
      : [];
    return {
      reply: typeof parsed.reply === "string" && parsed.reply.trim() ? parsed.reply.trim() : cleaned,
      recommendedPackages: ids.map((id) => card(serialize(byId.get(id)))),
    };
  } catch {
    return { reply: cleaned || "Sorry, I could not generate a reply.", recommendedPackages: [] };
  }
}

export async function chatWithAssistant(
  collections,
  { message, history = [] },
  { apiKey, model, fetchImpl = fetch } = {},
) {
  const config = aiConfig();
  const key = apiKey ?? config.apiKey;
  if (!key) {
    throw new ApiError(
      503,
      "GrandFeast Assistant is not configured yet. Please browse packages or contact us for help.",
    );
  }
  const [packages, categories] = await Promise.all([
    collections.services
      .find({ visible: true, isDeleted: { $ne: true } })
      .sort({ featured: -1, createdAt: -1 })
      .limit(50)
      .toArray(),
    collections.categories.find({}).sort({ name: 1 }).limit(50).toArray(),
  ]);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  let response;
  try {
    response = await fetchImpl(
      `https://generativelanguage.googleapis.com/v1beta/models/${model ?? config.model}:generateContent`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        signal: controller.signal,
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: buildGroundedPrompt(packages, categories) }] },
          contents: [
            ...history.map((t) => ({ role: t.role, parts: [{ text: t.content }] })),
            { role: "user", parts: [{ text: message }] },
          ],
          generationConfig: {
            temperature: 0.4,
            maxOutputTokens: 800,
            responseMimeType: "application/json",
          },
        }),
      },
    );
  } catch {
    throw new ApiError(502, "GrandFeast Assistant is temporarily unavailable. Please try again.");
  } finally {
    clearTimeout(timer);
  }
  if (!response.ok) {
    throw new ApiError(502, "GrandFeast Assistant is temporarily unavailable. Please try again.");
  }
  const data = await response.json().catch(() => null);
  const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
  if (!text.trim()) {
    throw new ApiError(502, "GrandFeast Assistant returned an empty reply. Please try again.");
  }
  return parseModelReply(text, packages);
}
