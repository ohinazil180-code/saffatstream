import express from "express";
import { protectRoute } from "../middleware/auth.middleware.js";
import { createGroup, getDirectMessageChannel, getStreamToken, startGroupVideoCall, startVideoCall } from "../controllers/chat.controller.js";

const router = express.Router();

router.get("/token", protectRoute, getStreamToken);
router.post("/direct/:friendId", protectRoute, getDirectMessageChannel);
router.post("/call/:friendId", protectRoute, startVideoCall);
router.post("/groups", protectRoute, createGroup);
router.post("/groups/call", protectRoute, startGroupVideoCall);

export default router;
