import { Router } from "express";
import { requireAuth } from "../../middlewares/auth.middleware.js";
import { requireRole } from "../../middlewares/role.middleware.js";
import * as c from "./payments.controller.js";

const router = Router();
// POST /webhook is mounted separately in app.js with a raw body parser.
router.post("/checkout", requireAuth, requireRole("user"), c.checkout);
router.get("/verify/:sessionId", requireAuth, requireRole("user"), c.verify);
router.get("/me", requireAuth, requireRole("user"), c.myPayments);
router.get("/manager", requireAuth, requireRole("manager"), c.managerPayments);
router.get("/manager/:id", requireAuth, requireRole("manager"), c.managerPaymentDetail);
router.get("/admin", requireAuth, requireRole("admin"), c.adminTransactions);
export default router;
