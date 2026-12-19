import { fromNodeHeaders } from "better-auth/node";
import { ObjectId } from "mongodb";

import { auth } from "../config/auth.js";
import { getDB } from "../config/db.js";

const ALLOWED_ROLES = new Set(["customer", "vendor", "admin"]);

// Better Auth stores the Mongo _id as an ObjectId but exposes it as a string
// on the session/user object. Match both shapes when looking up the user.
function userFilters(userId) {
  const id = String(userId);

  const filters = [{ id }, { _id: id }];

  if (ObjectId.isValid(id) && String(new ObjectId(id)) === id) {
    filters.unshift({ _id: new ObjectId(id) });
  }

  return filters;
}

// Resolve the authoritative role from the database. A role submitted by a
// form/query/header is never used. This also avoids stale roles in session
// caches when an admin changes a user's role.
async function loadDatabaseUser(userId) {
  if (!userId) {
    return null;
  }

  return getDB().collection("user").findOne(
    { $or: userFilters(userId) },
    {
      projection: {
        id: 1,
        name: 1,
        email: 1,
        role: 1,
        isPremium: 1,
      },
    }
  );
}

// Check whether the request carries a valid Better Auth session.
export const verifySession = async (req, res, next) => {
  try {
    const session = await auth.api.getSession({
      headers: fromNodeHeaders(req.headers),
    });

    if (!session?.user?.id) {
      return res.status(401).json({
        success: false,
        message: "Please login first.",
      });
    }

    const dbUser = await loadDatabaseUser(session.user.id);

    if (!dbUser) {
      return res.status(401).json({
        success: false,
        message: "Your account no longer exists. Please login again.",
      });
    }

    // Do not trust client-provided role data. Always derive it from MongoDB.
    req.user = {
      ...session.user,
      id: String(session.user.id),
      name: dbUser.name ?? session.user.name,
      email: dbUser.email ?? session.user.email,
      role: ALLOWED_ROLES.has(dbUser.role) ? dbUser.role : "customer",
      isPremium: dbUser.isPremium === true,
    };

    next();
  } catch (error) {
    console.error("Session verification error:", error);

    return res.status(401).json({
      success: false,
      message: "Authentication failed.",
    });
  }
};

// Generic role guard used by all protected route groups.
export const verifyRole = (...allowedRoles) => {
  const roles = new Set(allowedRoles);

  return (req, res, next) => {
    if (!req.user || !roles.has(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: "Access denied. You do not have permission for this action.",
      });
    }

    next();
  };
};

export const verifyCustomer = verifyRole("customer");
export const verifyVendor = verifyRole("vendor");
export const verifyAdmin = verifyRole("admin");
