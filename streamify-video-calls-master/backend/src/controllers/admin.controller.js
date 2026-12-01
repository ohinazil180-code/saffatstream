import mongoose from "mongoose";
import User from "../models/User.js";

const userFields = "fullName email profilePic nativeLanguage learningLanguage isOnboarded isSuspended createdAt +isAdmin";

export async function getAdminOverview(_req, res, next) {
  try {
    const [totalUsers, onboardedUsers, suspendedUsers, recentUsers] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ isOnboarded: true }),
      User.countDocuments({ isSuspended: true }),
      User.find().select(userFields).sort({ createdAt: -1 }).limit(5).lean(),
    ]);
    return res.status(200).json({
      totalUsers,
      onboardedUsers,
      suspendedUsers,
      recentUsers,
    });
  } catch (error) {
    return next(error);
  }
}

export async function getAdminUsers(req, res, next) {
  const query = String(req.query.q || "").trim().slice(0, 100);
  const page = Math.max(1, Math.min(10000, Number.parseInt(req.query.page, 10) || 1));
  const limit = 20;
  const filter = query
    ? { $or: [{ fullName: { $regex: escapeRegex(query), $options: "i" } }, { email: { $regex: escapeRegex(query), $options: "i" } }] }
    : {};

  try {
    const [users, total] = await Promise.all([
      User.find(filter).select(userFields).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      User.countDocuments(filter),
    ]);
    return res.status(200).json({ users, total, page, pageSize: limit });
  } catch (error) {
    return next(error);
  }
}

export async function setUserSuspension(req, res, next) {
  const userId = String(req.params.id || "");
  const suspended = req.body?.suspended;
  if (!mongoose.isValidObjectId(userId)) {
    return res.status(400).json({ message: "Invalid user ID" });
  }
  if (typeof suspended !== "boolean") {
    return res.status(400).json({ message: "Suspension state must be a boolean" });
  }
  if (String(req.user._id) === userId && suspended) {
    return res.status(400).json({ message: "You cannot suspend your own account" });
  }

  try {
    const user = await User.findById(userId).select("+isAdmin");
    if (!user) return res.status(404).json({ message: "User not found" });
    if (user.isAdmin) return res.status(403).json({ message: "Administrator accounts cannot be suspended from this panel" });

    user.isSuspended = suspended;
    await user.save();
    return res.status(200).json({
      success: true,
      user: await User.findById(userId).select(userFields),
    });
  } catch (error) {
    return next(error);
  }
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
