import express from "express";
import { protectRoute } from "../middleware/auth.middleware.js";
import { createGroup, getStreamToken, startGroupVideoCall, startVideoCall } from "../controllers/chat.controller.js";

const router = express.Router();

router.get("/token", protectRoute, getStreamToken);
router.post("/call/:friendId", protectRoute, startVideoCall);
router.post("/groups", protectRoute, createGroup);
router.post("/groups/call", protectRoute, startGroupVideoCall);

export default router;
