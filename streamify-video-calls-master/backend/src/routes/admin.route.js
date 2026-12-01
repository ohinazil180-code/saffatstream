import express from "express";
import { getAdminOverview, getAdminUsers, setUserSuspension } from "../controllers/admin.controller.js";
import { requireAdmin } from "../middleware/admin.middleware.js";
import { protectRoute } from "../middleware/auth.middleware.js";

const router = express.Router();
router.use(protectRoute, requireAdmin);
router.get("/overview", getAdminOverview);
router.get("/users", getAdminUsers);
router.patch("/users/:id/suspension", setUserSuspension);

export default router;
