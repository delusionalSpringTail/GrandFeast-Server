import express from "express";
import { corsMiddleware } from "./config/cors.js";
import { pingDb } from "./config/db.js";

const app = express();

app.use(corsMiddleware);
app.use(express.json({ limit: "1mb" }));

app.get("/", (req, res) => {
  res.json({ success: true, message: "GrandFeast API", data: { status: "ok" } });
});

app.get("/api/health", async (req, res) => {
  try {
    await pingDb();
    res.json({ success: true, message: "ok", data: { db: "connected" } });
  } catch {
    res.status(503).json({
      success: false,
      message: "Database unavailable",
      data: { db: "disconnected" },
    });
  }
});

export default app;
