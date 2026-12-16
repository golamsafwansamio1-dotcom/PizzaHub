
import { fromNodeHeaders } from "better-auth/node";
import { auth } from "../config/auth.js";

// Check whether user is logged in
export const verifySession = async (req, res, next) => {
  try {
    const session = await auth.api.getSession({
      headers: fromNodeHeaders(req.headers),
    });

    if (!session) {
      return res.status(401).json({
        success: false,
        message: "Please login first.",
      });
    }

    req.user = session.user;

    next();
  } catch (error) {
    console.error("Session verification error:", error);

    res.status(401).json({
      success: false,
      message: "Authentication failed.",
    });
  }
};

// Check whether logged-in user is a vendor
export const verifyVendor = (req, res, next) => {
  if (req.user?.role !== "vendor") {
    return res.status(403).json({
      success: false,
      message: "Access denied. Vendor only.",
    });
  }

  next();
};

// Check whether logged-in user is an admin
export const verifyAdmin = (req, res, next) => {
  if (req.user?.role !== "admin") {
    return res.status(403).json({
      success: false,
      message: "Access denied. Admin only.",
    });
  }

  next();
};
