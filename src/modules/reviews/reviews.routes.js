import { Router } from "express";
import { requireAuth } from "../../middlewares/auth.middleware.js";
import { requireRole } from "../../middlewares/role.middleware.js";
import { validateBody } from "../../middlewares/validate.middleware.js";
import * as controller from "./reviews.controller.js";
import { validateReviewCreate } from "./reviews.validation.js";

const router = Router();
router.get("/testimonials", controller.testimonials);
router.get("/me", requireAuth, controller.mine);
router.get("/package/:id", controller.packageReviews);
router.post("/", requireAuth, requireRole("user"), validateBody(validateReviewCreate), controller.create);
export default router;
