import { connectDB } from "./db.js";
import { provisionAdminAccount } from "./admin-bootstrap.js";
import User from "../models/User.js";
import FriendRequest from "../models/FriendRequest.js";

const requiredVariables = ["MONGODB_URI", "JWT_SECRET_KEY", "STREAM_API_KEY", "STREAM_API_SECRET", "BLOB_READ_WRITE_TOKEN"];

let readyPromise;

export function ensureBackendReady() {
  readyPromise ??= initializeBackend().catch((error) => {
    console.error("Backend initialization failed:", error.message);
    readyPromise = undefined;
    throw error;
  });
  return readyPromise;
}

function assertConfiguration() {
  const missingVariables = requiredVariables.filter((key) => !process.env[key]);
  if (missingVariables.length) {
    throw new Error(`Missing required environment variables: ${missingVariables.join(", ")}`);
  }
  if (process.env.JWT_SECRET_KEY.length < 32) {
    throw new Error("JWT_SECRET_KEY must be at least 32 characters long.");
  }
  if (process.env.NODE_ENV === "production" && !process.env.CLIENT_URL) {
    throw new Error("CLIENT_URL must be set in production.");
  }
}

async function initializeBackend() {
  assertConfiguration();
  await connectDB();
  await Promise.all([User.init(), FriendRequest.init()]);
  await provisionAdminAccount();
}
