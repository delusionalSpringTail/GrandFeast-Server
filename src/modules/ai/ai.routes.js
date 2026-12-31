import { Router } from "express";
import { validateBody } from "../../middlewares/validate.middleware.js";
import * as controller from "./ai.controller.js";
import { validateChat } from "./ai.validation.js";

const router = Router();
// Public: visitors can ask about packages before signing up. Message and
// history are strictly capped in validation.
router.get("/status", controller.status);
router.post("/chat", validateBody(validateChat), controller.chat);
export default router;
