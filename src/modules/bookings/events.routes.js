import { Router } from "express";
import { requireAuth } from "../../middlewares/auth.middleware.js";
import { requireRole } from "../../middlewares/role.middleware.js";
import * as controller from "./bookings.controller.js";

const router = Router();
router.use(requireAuth, requireRole("manager"));
router.get("/manager", controller.managerEvents);
router.patch("/:id/status", controller.eventStatus);
export default router;
