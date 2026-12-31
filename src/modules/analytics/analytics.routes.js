import { Router } from "express";
import { requireAuth } from "../../middlewares/auth.middleware.js";
import { requireRole } from "../../middlewares/role.middleware.js";
import * as controller from "./analytics.controller.js";

const router = Router();
router.get("/admin", requireAuth, requireRole("admin"), controller.admin);
router.get("/manager", requireAuth, requireRole("manager"), controller.manager);
router.get("/customer", requireAuth, requireRole("user"), controller.customer);
export default router;
