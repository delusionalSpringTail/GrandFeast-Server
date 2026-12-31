import { Router } from "express";
import { requireAuth } from "../../middlewares/auth.middleware.js";
import { requireRole } from "../../middlewares/role.middleware.js";
import { validateBody } from "../../middlewares/validate.middleware.js";
import * as controller from "./packages.controller.js";
import { validatePackageCreate, validatePackageUpdate } from "./packages.validation.js";

const router = Router();
router.get("/", controller.list);
router.get("/mine", requireAuth, requireRole("manager"), controller.mine);
router.get("/:id", controller.detail);
router.post("/", requireAuth, requireRole("manager"), validateBody(validatePackageCreate), controller.create);
router.patch("/:id", requireAuth, requireRole("manager"), validateBody(validatePackageUpdate), controller.update);
router.delete("/:id", requireAuth, requireRole("manager"), controller.remove);
export default router;
