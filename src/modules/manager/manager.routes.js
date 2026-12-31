import { Router } from "express";
import { requireAuth } from "../../middlewares/auth.middleware.js";
import { requireRole } from "../../middlewares/role.middleware.js";
import * as controller from "./manager.controller.js";

const router = Router();
router.use(requireAuth, requireRole("manager"));
router.get("/profile", controller.getProfile);
router.patch("/profile", controller.updateProfile);
export default router;
