import { badRequest } from "../../utils/apiError.js";
import { reqString } from "../../utils/validate.js";

export function validateChat(body = {}) {
  const message = reqString(body, "message", { max: 1000 });
  let history = [];
  if (body.history !== undefined) {
    if (!Array.isArray(body.history)) throw badRequest("history must be an array");
    history = body.history.slice(-10).map((turn, i) => {
      if (!turn || typeof turn !== "object") throw badRequest(`history[${i}] is invalid`);
      const role = turn.role === "assistant" || turn.role === "model" ? "model" : "user";
      const content = turn.content ?? turn.text ?? "";
      if (typeof content !== "string" || !content.trim()) {
        throw badRequest(`history[${i}].content is required`);
      }
      return { role, content: content.trim().slice(0, 1000) };
    });
  }
  return { message, history };
}
