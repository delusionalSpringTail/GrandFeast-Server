import cors from "cors";
import { env } from "./env.js";

const localhostOrigins = [
  "http://localhost:3000",
  "http://localhost:3001",
  "http://127.0.0.1:3000",
];

/** CLIENT_URL (comma-separated allowed) + localhost, Authorization allowed. */
export const corsMiddleware = cors({
  origin(origin, callback) {
    if (!origin) return callback(null, true); // curl / server-to-server
    const allowed = [...env.clientUrls, ...localhostOrigins];
    if (allowed.includes(origin.replace(/\/$/, ""))) {
      return callback(null, true);
    }
    return callback(new Error(`CORS: origin not allowed: ${origin}`));
  },
  credentials: true,
  allowedHeaders: ["Content-Type", "Authorization"],
  methods: ["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
});
