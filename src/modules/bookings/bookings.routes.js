import { Router } from "express";
import { requireAuth } from "../../middlewares/auth.middleware.js";
import { requireRole } from "../../middlewares/role.middleware.js";
import { validateBody } from "../../middlewares/validate.middleware.js";
import * as controller from "./bookings.controller.js";
import { validateBookingCreate, validateDecision, validateReport } from "./bookings.validation.js";

const router = Router();
router.use(requireAuth);
// Customers (role "user") create bookings; managers/admins use their own flows.
router.post("/", requireRole("user"), validateBody(validateBookingCreate), controller.create);
router.get("/me", requireRole("user"), controller.mine);
router.get("/manager", requireRole("manager"), controller.managerList);
router.get("/:id", controller.detail);
router.patch("/:id/cancel", requireRole("user"), controller.cancel);
router.patch("/:id/decision", requireRole("manager"), validateBody(validateDecision), controller.decision);
router.post("/:id/report", controller.report);
export default router;
