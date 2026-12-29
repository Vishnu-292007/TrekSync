import express from "express";
import { locationRoutes } from "./routes/location.routes.js";
import { requireAuth } from "./middleware/auth.js";

export function createApp({ service, authenticate, notify, ready }) {
  const app = express();
  app.disable("x-powered-by");
  app.disable("etag");
  app.get("/health", (req, res) => res.json({ success: true }));
  app.get("/ready", (req, res) => {
    const success = ready();
    res.status(success ? 200 : 503).json({ success });
  });
  app.use("/api/v1", (req, res, next) => {
    res.set("Cache-Control", "private, no-store");
    next();
  }, requireAuth(authenticate), express.json({ limit: "8kb" }), locationRoutes(service, notify));
  app.use((req, res) => res.status(404).json({ success: false, message: "Not found", error: { code: "NOT_FOUND" } }));
  app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);
    const reject = (status, code, message) => res.status(status).json({ success: false, message, error: { code } });
    if (err.publicCode) return reject(err.status, err.publicCode, err.message);
    if (err.code === 11000) return reject(409, "CONFLICT", "This item already exists");
    if (err.type === "entity.parse.failed") return reject(400, "INVALID_JSON", "Invalid JSON");
    if (err.type === "entity.too.large") return reject(413, "TOO_LARGE", "Request too large");
    console.error("Location request failed", err.name);
    return reject(500, "INTERNAL_ERROR", "Location request failed");
  });
  return app;
}
