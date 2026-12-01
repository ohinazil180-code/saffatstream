import jwt from "jsonwebtoken";
import User from "../models/User.js";

export const protectRoute = async (req, res, next) => {
  const token = req.cookies?.jwt;
  if (!token) return res.status(401).json({ message: "Authentication required" });

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET_KEY, {
      algorithms: ["HS256"],
    });
    const user = await User.findById(decoded.userId).select("+isAdmin");
    if (!user) return res.status(401).json({ message: "Session is no longer valid" });
    if (user.isSuspended) {
      return res.status(403).json({ code: "ACCOUNT_SUSPENDED", message: "This account is suspended" });
    }

    req.user = user;
    return next();
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError || error instanceof jwt.TokenExpiredError) {
      return res.status(401).json({ message: "Session expired. Please sign in again." });
    }
    return next(error);
  }
};
