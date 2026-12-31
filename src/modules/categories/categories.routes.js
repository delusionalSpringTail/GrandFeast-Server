import { Router } from "express";
import { requireAuth } from "../../middlewares/auth.middleware.js";
import { requireRole } from "../../middlewares/role.middleware.js";
import { validateBody } from "../../middlewares/validate.middleware.js";
import * as controller from "./categories.controller.js";
import { validateCategoryCreate, validateCategoryUpdate } from "./categories.validation.js";

const router = Router();
router.get("/", controller.list);
router.post("/", requireAuth, requireRole("admin"), validateBody(validateCategoryCreate), controller.create);
router.patch("/:id", requireAuth, requireRole("admin"), validateBody(validateCategoryUpdate), controller.update);
router.delete("/:id", requireAuth, requireRole("admin"), controller.remove);
export default router;
