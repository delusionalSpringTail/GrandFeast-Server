import { aiConfig } from "../../config/ai.js";
import { getCollections } from "../../config/db.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendSuccess } from "../../utils/apiResponse.js";
import { chatWithAssistant } from "./ai.service.js";
import { ApiError } from "../../utils/apiError.js";

export const status = asyncHandler(async (req, res) =>
  sendSuccess(res, {
    message: "GrandFeast Assistant status",
    data: { configured: aiConfig().configured },
  }),
);

export const chat = asyncHandler(async (req, res) => {
  if (!aiConfig().configured) {
    throw new ApiError(
      503,
      "GrandFeast Assistant is not configured yet. Please browse packages or contact us for help.",
    );
  }
  const collections = req.collections ?? (await getCollections());
  const data = await chatWithAssistant(collections, req.body);
  return sendSuccess(res, { message: "GrandFeast Assistant", data });
});
