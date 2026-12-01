import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import dotenv from "dotenv";
import mongoose from "mongoose";
import { rateLimit } from "express-rate-limit";
import { connectDB } from "./lib/db.js";
import authRoutes from "./routes/auth.route.js";
import userRoutes from "./routes/user.route.js";
import chatRoutes from "./routes/chat.route.js";
import adminRoutes from "./routes/admin.route.js";
import { provisionAdminAccount } from "./lib/admin-bootstrap.js";
import User from "./models/User.js";
import FriendRequest from "./models/FriendRequest.js";

const currentDirectory = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(currentDirectory, "../../../.env.development.local") });
dotenv.config({ path: path.resolve(currentDirectory, "../.env") });

const app = express();
const port = Number(process.env.PORT) || 5001;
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

app.get("/api/health", (_req, res) => {
  const ready = mongoose.connection.readyState === 1;
  res.status(ready ? 200 : 503).json({ status: ready ? "ready" : "not-ready" });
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

const requiredVariables = ["MONGODB_URI", "JWT_SECRET_KEY", "STREAM_API_KEY", "STREAM_API_SECRET", "BLOB_READ_WRITE_TOKEN"];
const missingVariables = requiredVariables.filter((key) => !process.env[key]);
if (missingVariables.length) {
  console.error(`Missing required environment variables: ${missingVariables.join(", ")}`);
  process.exit(1);
}
if (process.env.JWT_SECRET_KEY.length < 32) {
  console.error("JWT_SECRET_KEY must be at least 32 characters long.");
  process.exit(1);
}
if (production && !process.env.CLIENT_URL) {
  console.error("CLIENT_URL must be set in production.");
  process.exit(1);
}

await connectDB();
await Promise.all([User.init(), FriendRequest.init()]);
await provisionAdminAccount();
app.listen(port, "0.0.0.0", () => {
  console.log(`API server listening on port ${port}`);
});
