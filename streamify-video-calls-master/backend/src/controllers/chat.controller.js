import mongoose from "mongoose";
import User from "../models/User.js";
import { createDirectMessageChannel, createGroupChannel, createGroupVideoCall, createVideoCall, generateStreamToken, upsertStreamUser } from "../lib/stream.js";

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

export async function getDirectMessageChannel(req, res, next) {
  const friendId = String(req.params.friendId || "");
  if (!mongoose.isValidObjectId(friendId)) {
    return res.status(400).json({ message: "Invalid chat participant" });
  }
  if (!req.user.friends.some((id) => String(id) === friendId)) {
    return res.status(403).json({ message: "Direct messages are available to friends only" });
  }

  try {
    const friend = await User.findById(friendId).select("_id fullName profilePic isSuspended");
    if (!friend || friend.isSuspended) {
      return res.status(404).json({ message: "Chat participant not found" });
    }
    const channelId = await createDirectMessageChannel(req.user, friend);
    return res.status(200).json({ channelId });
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

export async function createGroup(req, res, next) {
  const name = String(req.body?.name || "").trim();
  const requestedIds = req.body?.memberIds;
  if (name.length < 2 || name.length > 60) {
    return res.status(400).json({ message: "Group names must be 2–60 characters long" });
  }
  if (!Array.isArray(requestedIds) || requestedIds.length < 2 || requestedIds.length > 19) {
    return res.status(400).json({ message: "Choose between 2 and 19 friends for a group" });
  }

  const memberIds = [...new Set(requestedIds.map((id) => String(id)))];
  if (memberIds.length !== requestedIds.length || memberIds.some((id) => !mongoose.isValidObjectId(id))) {
    return res.status(400).json({ message: "Choose valid, unique group members" });
  }
  const friendIds = new Set(req.user.friends.map((id) => String(id)));
  if (memberIds.some((id) => !friendIds.has(id))) {
    return res.status(403).json({ message: "Groups can include your friends only" });
  }

  try {
    const members = await User.find({ _id: { $in: memberIds }, isSuspended: false })
      .select("_id fullName profilePic");
    if (members.length !== memberIds.length) {
      return res.status(404).json({ message: "One or more group members are unavailable" });
    }
    const channelId = await createGroupChannel({ creator: req.user, members, name });
    return res.status(201).json({ channelId });
  } catch (error) {
    return next(error);
  }
}

export async function startGroupVideoCall(req, res, next) {
  const channelId = String(req.body?.channelId || "");
  if (!/^[a-f0-9-]{36}$/i.test(channelId)) {
    return res.status(400).json({ message: "Invalid group channel" });
  }
  try {
    const callId = await createGroupVideoCall({ userId: req.user._id, channelId });
    return res.status(201).json({ callId });
  } catch (error) {
    return next(error);
  }
}
