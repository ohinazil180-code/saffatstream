import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import dotenv from "dotenv";
import mongoose from "mongoose";
import { rateLimit } from "express-rate-limit";
import authRoutes from "./routes/auth.route.js";
import userRoutes from "./routes/user.route.js";
import chatRoutes from "./routes/chat.route.js";
import adminRoutes from "./routes/admin.route.js";
import { ensureBackendReady } from "./lib/bootstrap.js";

const currentDirectory = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(currentDirectory, "../../../.env.development.local") });
dotenv.config({ path: path.resolve(currentDirectory, "../.env") });

const app = express();
const production = process.env.NODE_ENV === "production";
const allowedOrigins = new Set(
  [process.env.CLIENT_URL, !production && "http://localhost:5173"]
    .filter(Boolean)
    .map((origin) => origin.replace(/\/$/, ""))
);

app.disable("x-powered-by");
app.set("trust proxy", 1);

app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("X-Frame-Options", "SAMEORIGIN");
  res.setHeader("Permissions-Policy", "camera=(self), microphone=(self), geolocation=()");
  if (production) res.setHeader("Strict-Transport-Security", "max-age=63072000");
  if (req.path.startsWith("/api")) {
    res.setHeader("Cache-Control", "no-store");
  }
  next();
});

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.has(origin.replace(/\/$/, ""))) {
        return callback(null, true);
      }
      const error = new Error("Origin is not allowed");
      error.status = 403;
      return callback(error);
    },
    credentials: true,
  })
);

app.use(express.json({ limit: "32kb" }));
app.use(cookieParser());

app.use((req, res, next) => {
  if (["POST", "PUT", "PATCH", "DELETE"].includes(req.method)) {
    const origin = req.get("origin");
    if (production && !origin) {
      return res.status(403).json({ message: "Request origin is required" });
    }
    if (origin && !allowedOrigins.has(origin.replace(/\/$/, ""))) {
      return res.status(403).json({ message: "Request origin is not allowed" });
    }
  }
  next();
});

app.get("/api/health", async (_req, res) => {
  try {
    await ensureBackendReady();
    res.status(mongoose.connection.readyState === 1 ? 200 : 503).json({
      status: mongoose.connection.readyState === 1 ? "ready" : "not-ready",
    });
  } catch {
    res.status(503).json({ status: "not-ready" });
  }
});

app.use("/api", async (_req, _res, next) => {
  try {
    await ensureBackendReady();
    next();
  } catch (error) {
    next(error);
  }
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { message: "Too many sign-in attempts. Try again later." },
});
app.use("/api/auth/login", authLimiter);
app.use("/api/auth/signup", authLimiter);
app.use("/api/auth", authRoutes);
app.use("/api/users/profile-picture", rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: "draft-8", legacyHeaders: false }));
app.use("/api/users", userRoutes);
app.use("/api/chat/groups", rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: "draft-8", legacyHeaders: false }));
app.use("/api/chat", chatRoutes);
app.use("/api/admin", adminRoutes);

app.use("/api", (_req, res) => {
  res.status(404).json({ message: "API endpoint not found" });
});

if (production && process.env.SERVE_FRONTEND === "true") {
  const frontendDirectory = path.resolve(currentDirectory, "../../frontend/dist");
  app.use(express.static(frontendDirectory, { index: false }));
  app.get("*", (_req, res) => {
    res.sendFile(path.join(frontendDirectory, "index.html"));
  });
}

app.use((error, _req, res, _next) => {
  console.error("Request failed:", error.message);
  if (res.headersSent) return;
  res.status(error.status || 500).json({
    message: error.status ? error.message : "Internal server error",
  });
});

export { app };
