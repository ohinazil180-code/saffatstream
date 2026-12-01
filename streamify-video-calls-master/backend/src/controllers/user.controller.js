import { randomUUID } from "node:crypto";
import mongoose from "mongoose";
import { del, put } from "@vercel/blob";
import User from "../models/User.js";
import FriendRequest from "../models/FriendRequest.js";
import { upsertStreamUser } from "../lib/stream.js";

const supportedImageTypes = new Map([
  ["image/jpeg", { extension: "jpg", signature: (buffer) => buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff }],
  ["image/png", { extension: "png", signature: (buffer) => buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) }],
  ["image/webp", { extension: "webp", signature: (buffer) => buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP" }],
]);

export async function uploadProfilePicture(req, res, next) {
  const imageType = supportedImageTypes.get(req.get("content-type")?.split(";")[0].trim());
  const image = req.body;
  if (!imageType || !Buffer.isBuffer(image) || image.length === 0 || !imageType.signature(image)) {
    return res.status(400).json({ message: "Upload a valid JPEG, PNG, or WebP image" });
  }
  if (image.length > 5 * 1024 * 1024) {
    return res.status(413).json({ message: "Profile photos must be 5 MB or smaller" });
  }

  let blob;
  try {
    blob = await put(`profiles/${req.user.id}/${randomUUID()}.${imageType.extension}`, image, {
      access: "public",
      addRandomSuffix: true,
      contentType: req.get("content-type").split(";")[0].trim(),
    });
    const updatedUser = await User.findByIdAndUpdate(
      req.user._id,
      { $set: { profilePic: blob.url } },
      { new: true, runValidators: true }
    );
    if (!updatedUser) {
      await del(blob.url);
      return res.status(404).json({ message: "User not found" });
    }

    try {
      await upsertStreamUser({ id: String(updatedUser._id), name: updatedUser.fullName, image: updatedUser.profilePic });
    } catch (streamError) {
      console.error("Stream profile image sync deferred:", streamError.message);
    }

    const previousUrl = req.user.profilePic;
    if (previousUrl) {
      try {
        const previous = new URL(previousUrl);
        if (
          previous.hostname.endsWith(".public.blob.vercel-storage.com") &&
          previous.pathname.startsWith(`/profiles/${req.user.id}/`)
        ) {
          await del(previousUrl);
        }
      } catch (cleanupError) {
        console.error("Previous profile image cleanup deferred:", cleanupError.message);
      }
    }

    return res.status(200).json({ success: true, user: updatedUser });
  } catch (error) {
    if (blob?.url) {
      try {
        await del(blob.url);
      } catch (cleanupError) {
        console.error("Uploaded profile image cleanup deferred:", cleanupError.message);
      }
    }
    return next(error);
  }
}

export async function getRecommendedUsers(req, res) {
  try {
    const currentUserId = req.user.id;
    const currentUser = req.user;

    const recommendedUsers = await User.find({
      _id: { $ne: currentUserId, $nin: currentUser.friends },
      isOnboarded: true,
    })
      .select("fullName username profilePic nativeLanguage learningLanguage location bio")
      .limit(100)
      .lean();
    res.status(200).json(recommendedUsers);
  } catch (error) {
    console.error("Error in getRecommendedUsers controller", error.message);
    res.status(500).json({ message: "Internal Server Error" });
  }
}

export async function getMyFriends(req, res) {
  try {
    const user = await User.findById(req.user.id)
      .select("friends")
      .populate("friends", "fullName username profilePic nativeLanguage learningLanguage");
    if (!user) return res.status(404).json({ message: "User not found" });

    return res.status(200).json(user.friends);
  } catch (error) {
    console.error("Error in getMyFriends controller", error.message);
    res.status(500).json({ message: "Internal Server Error" });
  }
}

export async function sendFriendRequest(req, res) {
  try {
    const myId = String(req.user.id);
    const { id: recipientId } = req.params;
    if (!mongoose.isValidObjectId(recipientId)) {
      return res.status(400).json({ message: "Invalid recipient" });
    }

    // prevent sending req to yourself
    if (myId === recipientId) {
      return res.status(400).json({ message: "You can't send friend request to yourself" });
    }

    const recipient = await User.findById(recipientId);
    if (!recipient) {
      return res.status(404).json({ message: "Recipient not found" });
    }

    // check if user is already friends
    if (recipient.friends.some((friendId) => String(friendId) === myId)) {
      return res.status(400).json({ message: "You are already friends with this user" });
    }

    // check if a req already exists
    const existingRequest = await FriendRequest.findOne({
      $or: [
        { sender: myId, recipient: recipientId },
        { sender: recipientId, recipient: myId },
      ],
    });

    if (existingRequest) {
      return res
        .status(400)
        .json({ message: "A friend request already exists between you and this user" });
    }

    const friendRequest = await FriendRequest.create({
      sender: myId,
      recipient: recipientId,
    });

    res.status(201).json(friendRequest);
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({ message: "A friend request already exists" });
    }
    console.error("Error in sendFriendRequest controller", error.message);
    return res.status(500).json({ message: "Internal Server Error" });
  }
}

export async function acceptFriendRequest(req, res) {
  const { id: requestId } = req.params;
  if (!mongoose.isValidObjectId(requestId)) {
    return res.status(400).json({ message: "Invalid friend request" });
  }

  const session = await mongoose.startSession();
  let outcome = "accepted";
  try {
    await session.withTransaction(async () => {
      const request = await FriendRequest.findById(requestId).session(session);
      if (!request) {
        outcome = "missing";
        return;
      }
      if (String(request.recipient) !== String(req.user.id)) {
        outcome = "forbidden";
        return;
      }
      if (request.status !== "pending") {
        outcome = "already-processed";
        return;
      }

      request.status = "accepted";
      await request.save({ session });
      await User.updateOne(
        { _id: request.sender },
        { $addToSet: { friends: request.recipient } },
        { session }
      );
      await User.updateOne(
        { _id: request.recipient },
        { $addToSet: { friends: request.sender } },
        { session }
      );
    });

    if (outcome === "missing") return res.status(404).json({ message: "Friend request not found" });
    if (outcome === "forbidden") return res.status(403).json({ message: "You cannot accept this request" });
    if (outcome === "already-processed") return res.status(409).json({ message: "This request was already processed" });
    return res.status(200).json({ message: "Friend request accepted" });
  } catch (error) {
    console.error("Friend request acceptance failed:", error.message);
    return res.status(500).json({ message: "Could not accept friend request" });
  } finally {
    await session.endSession();
  }
}

export async function getFriendRequests(req, res) {
  try {
    const incomingReqs = await FriendRequest.find({
      recipient: req.user.id,
      status: "pending",
    }).populate("sender", "fullName username profilePic nativeLanguage learningLanguage");

    const acceptedReqs = await FriendRequest.find({
      sender: req.user.id,
      status: "accepted",
    }).populate("recipient", "fullName username profilePic");

    res.status(200).json({ incomingReqs, acceptedReqs });
  } catch (error) {
    console.log("Error in getPendingFriendRequests controller", error.message);
    res.status(500).json({ message: "Internal Server Error" });
  }
}

export async function getOutgoingFriendReqs(req, res) {
  try {
    const outgoingRequests = await FriendRequest.find({
      sender: req.user.id,
      status: "pending",
    }).populate("recipient", "fullName username profilePic nativeLanguage learningLanguage");

    res.status(200).json(outgoingRequests);
  } catch (error) {
    console.log("Error in getOutgoingFriendReqs controller", error.message);
    res.status(500).json({ message: "Internal Server Error" });
  }
}
