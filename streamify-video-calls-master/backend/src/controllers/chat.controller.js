import mongoose from "mongoose";
import User from "../models/User.js";
import { createVideoCall, generateStreamToken, upsertStreamUser } from "../lib/stream.js";

export async function getStreamToken(req, res, next) {
  try {
    await upsertStreamUser({
      id: String(req.user._id),
      name: req.user.fullName,
      image: req.user.profilePic || "",
    });
    const token = generateStreamToken(req.user._id);
    return res.status(200).json({ token });
  } catch (error) {
    return next(error);
  }
}

export async function startVideoCall(req, res, next) {
  const friendId = String(req.params.friendId || "");
  if (!mongoose.isValidObjectId(friendId)) {
    return res.status(400).json({ message: "Invalid call participant" });
  }
  if (!req.user.friends.some((id) => String(id) === friendId)) {
    return res.status(403).json({ message: "Video calls are available to friends only" });
  }

  try {
    const friend = await User.findById(friendId).select("_id fullName profilePic");
    if (!friend) return res.status(404).json({ message: "Call participant not found" });
    const callId = await createVideoCall(req.user, friend);
    return res.status(201).json({ callId });
  } catch (error) {
    return next(error);
  }
}
