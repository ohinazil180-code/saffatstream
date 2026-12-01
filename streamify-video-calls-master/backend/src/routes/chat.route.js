import express from "express";
import { protectRoute } from "../middleware/auth.middleware.js";
import { getStreamToken, startVideoCall } from "../controllers/chat.controller.js";

const router = express.Router();

router.get("/token", protectRoute, getStreamToken);
router.post("/call/:friendId", protectRoute, startVideoCall);

export default router;
