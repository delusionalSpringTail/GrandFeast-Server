import express from "express";
import { corsMiddleware } from "./config/cors.js";
import { pingDb } from "./config/db.js";
import { sendSuccess } from "./utils/apiResponse.js";
import { asyncHandler } from "./utils/asyncHandler.js";
import { errorMiddleware, notFoundMiddleware } from "./middlewares/error.middleware.js";
import authRoutes from "./modules/auth/auth.routes.js";
import categoriesRoutes from "./modules/categories/categories.routes.js";
import packagesRoutes from "./modules/packages/packages.routes.js";
import bookingsRoutes from "./modules/bookings/bookings.routes.js";
import eventsRoutes from "./modules/bookings/events.routes.js";
import managerRoutes from "./modules/manager/manager.routes.js";
import adminRoutes from "./modules/admin/admin.routes.js";

const app = express();

app.use(corsMiddleware);
app.use(express.json({ limit: "1mb" }));

app.get("/", (req, res) =>
  sendSuccess(res, { message: "GrandFeast API", data: { status: "ok" } }),
);

app.get(
  "/api/health",
  asyncHandler(async (req, res) => {
    try {
      await pingDb();
      return sendSuccess(res, { message: "ok", data: { db: "connected" } });
    } catch {
      return res.status(503).json({
        success: false,
        message: "Database unavailable",
        data: { db: "disconnected" },
      });
    }
  }),
);

app.use("/api", authRoutes);
app.use("/api/categories", categoriesRoutes);
app.use("/api/packages", packagesRoutes);
app.use("/api/services", packagesRoutes); // alias: collection name
app.use("/api/bookings", bookingsRoutes);
app.use("/api/events", eventsRoutes);
app.use("/api/manager", managerRoutes);
app.use("/api/admin", adminRoutes);

app.use(notFoundMiddleware);
app.use(errorMiddleware);

export default app;
