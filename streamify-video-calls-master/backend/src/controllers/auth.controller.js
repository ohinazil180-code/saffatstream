import { upsertStreamUser } from "../lib/stream.js";
import User from "../models/User.js";
import jwt from "jsonwebtoken";

const cookieOptions = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
  maxAge: 7 * 24 * 60 * 60 * 1000,
  path: "/",
});

const issueSession = (res, userId) => {
  const token = jwt.sign({ userId: String(userId) }, process.env.JWT_SECRET_KEY, {
    algorithm: "HS256",
    expiresIn: "7d",
  });
  res.cookie("jwt", token, cookieOptions());
};

const isValidEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

export async function signup(req, res, next) {
  const body = req.body || {};
  const email = String(body.email || "").trim().toLowerCase();
  const fullName = String(body.fullName || "").trim();
  const password = body.password;

  if (!email || !password || !fullName) {
    return res.status(400).json({ message: "Name, email, and password are required" });
  }
  if (fullName.length > 80 || !isValidEmail(email)) {
    return res.status(400).json({ message: "Enter a valid name and email address" });
  }
  if (
    typeof password !== "string" ||
    password.length < 12 ||
    password.length > 128 ||
    Buffer.byteLength(password, "utf8") > 72
  ) {
    return res.status(400).json({ message: "Use 12–72 characters for your password" });
  }

  try {
    const newUser = await User.create({ email, fullName, password });
    try {
      await upsertStreamUser({
        id: String(newUser._id),
        name: newUser.fullName,
        image: newUser.profilePic || "",
      });
    } catch (streamError) {
      console.error("Stream user sync deferred:", streamError.message);
    }
    issueSession(res, newUser._id);
    return res.status(201).json({ success: true, user: newUser });
  } catch (error) {
    if (error?.code === 11000) return res.status(409).json({ message: "An account already uses this email" });
    return next(error);
  }
}

export async function login(req, res, next) {
  const body = req.body || {};
  const email = String(body.email || "").trim().toLowerCase();
  const password = body.password;
  if (!email || typeof password !== "string") {
    return res.status(400).json({ message: "Email and password are required" });
  }
  if (email.length > 254 || password.length > 128 || Buffer.byteLength(password, "utf8") > 72) {
    return res.status(400).json({ message: "Enter valid sign-in credentials" });
  }

  try {
    const user = await User.findOne({ email }).select("+password");
    if (!user || !(await user.matchPassword(password))) {
      return res.status(401).json({ message: "Invalid email or password" });
    }
    issueSession(res, user._id);
    return res.status(200).json({ success: true, user });
  } catch (error) {
    return next(error);
  }
}

export function logout(_req, res) {
  res.clearCookie("jwt", cookieOptions());
  return res.status(200).json({ success: true, message: "Logout successful" });
}

export async function onboard(req, res, next) {
  const fields = ["fullName", "username", "bio", "nativeLanguage", "learningLanguage", "location"];
  const body = req.body || {};
  const profile = Object.fromEntries(fields.map((field) => [field, String(body[field] || "").trim()]));
  profile.username = profile.username.toLowerCase();
  const missingFields = fields.filter((field) => !profile[field]);
  if (missingFields.length) {
    return res.status(400).json({ message: "Complete all profile fields", missingFields });
  }
  if (!/^[a-z0-9_]{3,24}$/.test(profile.username)) {
    return res.status(400).json({ message: "Username must be 3–24 characters and use letters, numbers, or underscores" });
  }
  if (profile.fullName.length > 80 || profile.bio.length > 500 || profile.location.length > 100) {
    return res.status(400).json({ message: "One or more fields exceed the allowed length" });
  }

  try {
    const updatedUser = await User.findByIdAndUpdate(
      req.user._id,
      { $set: { ...profile, isOnboarded: true } },
      { new: true, runValidators: true }
    );
    if (!updatedUser) return res.status(404).json({ message: "User not found" });
    try {
      await upsertStreamUser({
        id: String(updatedUser._id),
        name: updatedUser.fullName,
        image: updatedUser.profilePic || "",
      });
    } catch (streamError) {
      console.error("Stream profile sync deferred:", streamError.message);
    }
    return res.status(200).json({ success: true, user: updatedUser });
  } catch (error) {
    if (error?.code === 11000 && (error?.keyPattern?.username || error?.keyValue?.username)) {
      return res.status(409).json({ message: "That username is already taken" });
    }
    return next(error);
  }
}
