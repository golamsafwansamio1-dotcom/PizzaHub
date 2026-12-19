
import express from "express";
import { ObjectId } from "mongodb";
import { getDB } from "../config/db.js";
import {
  verifySession,
  verifyAdmin,
} from "../middleware/authMiddleware.js";

const router = express.Router();

const USER_PROJECTION = {
  id: 1,
  name: 1,
  email: 1,
  role: 1,
  isPremium: 1,
  createdAt: 1,
  updatedAt: 1,
};

function userFilters(userId) {
  const id = String(userId);
  const filters = [{ id }, { _id: id }];

  if (ObjectId.isValid(id) && String(new ObjectId(id)) === id) {
    filters.unshift({ _id: new ObjectId(id) });
  }

  return filters;
}

// Get all pending menu items
router.get(
  "/pending-menu",
  verifySession,
  verifyAdmin,
  async (req, res) => {
    try {
      const db = getDB();

      const items = await db
        .collection("menuItems")
        .find({ status: "pending" })
        .sort({ createdAt: -1 })
        .toArray();

      res.status(200).json({
        success: true,
        count: items.length,
        data: items,
      });
    } catch (error) {
      console.error("Get pending items error:", error);

      res.status(500).json({
        success: false,
        message: "Failed to fetch pending items.",
      });
    }
  }
);

// Approve a menu item
router.patch(
  "/approve-menu/:id",
  verifySession,
  verifyAdmin,
  async (req, res) => {
    try {
      const { id } = req.params;

      if (!ObjectId.isValid(id)) {
        return res.status(400).json({
          success: false,
          message: "Invalid menu item ID.",
        });
      }

      const db = getDB();

      const result = await db.collection("menuItems").updateOne(
        {
          _id: new ObjectId(id),
          status: "pending",
        },
        {
          $set: {
            status: "approved",
            approvedAt: new Date(),
            approvedBy: req.user.id,
          },
        }
      );

      if (result.matchedCount === 0) {
        return res.status(404).json({
          success: false,
          message: "Pending menu item not found.",
        });
      }

      res.status(200).json({
        success: true,
        message: "Menu item approved successfully.",
      });
    } catch (error) {
      console.error("Approve menu item error:", error);

      res.status(500).json({
        success: false,
        message: "Failed to approve menu item.",
      });
    }
  }
);

// Reject a menu item
router.patch(
  "/reject-menu/:id",
  verifySession,
  verifyAdmin,
  async (req, res) => {
    try {
      const { id } = req.params;
      const { reason } = req.body;

      if (!ObjectId.isValid(id)) {
        return res.status(400).json({
          success: false,
          message: "Invalid menu item ID.",
        });
      }

      if (typeof reason !== "string" || !reason.trim()) {
        return res.status(400).json({
          success: false,
          message: "Rejection reason is required.",
        });
      }

      const db = getDB();

      const result = await db.collection("menuItems").updateOne(
        {
          _id: new ObjectId(id),
          status: "pending",
        },
        {
          $set: {
            status: "rejected",
            rejectionReason: reason.trim(),
            rejectedAt: new Date(),
            rejectedBy: req.user.id,
          },
        }
      );

      if (result.matchedCount === 0) {
        return res.status(404).json({
          success: false,
          message: "Pending menu item not found.",
        });
      }

      res.status(200).json({
        success: true,
        message: "Menu item rejected successfully.",
      });
    } catch (error) {
      console.error("Reject menu item error:", error);

      res.status(500).json({
        success: false,
        message: "Failed to reject menu item.",
      });
    }
  }
);

// Get All Customer Orders
router.get(
  "/all-orders",
  verifySession,
  verifyAdmin,
  async (req, res) => {
    try {
      const db = getDB();

      const orders = await db
        .collection("orders")
        .find({})
        .sort({ createdAt: -1 })
        .toArray();

      res.status(200).json({
        success: true,
        count: orders.length,
        data: orders,
      });
    } catch (error) {
      console.error("Get all orders error:", error);

      res.status(500).json({
        success: false,
        message: "Failed to fetch all orders.",
      });
    }
  }
);

// Admin Update Order Status
router.patch(
  "/update-order-status/:id",
  verifySession,
  verifyAdmin,
  async (req, res) => {
    try {
      const { id } = req.params;
      const { status } = req.body;

      const allowedStatuses = [
        "pending",
        "preparing",
        "ready",
        "delivered",
        "cancelled",
      ];

      if (!ObjectId.isValid(id)) {
        return res.status(400).json({
          success: false,
          message: "Invalid order ID.",
        });
      }

      if (!allowedStatuses.includes(status)) {
        return res.status(400).json({
          success: false,
          message: "Invalid order status.",
        });
      }

      const db = getDB();

      const result = await db.collection("orders").updateOne(
        { _id: new ObjectId(id) },
        {
          $set: {
            status,
            updatedAt: new Date(),
            updatedBy: req.user.id,
          },
        }
      );

      if (result.matchedCount === 0) {
        return res.status(404).json({
          success: false,
          message: "Order not found.",
        });
      }

      res.status(200).json({
        success: true,
        message: "Order status updated successfully.",
      });
    } catch (error) {
      console.error("Update order status error:", error);

      res.status(500).json({
        success: false,
        message: "Failed to update order status.",
      });
    }
  }
);

// Overview statistics for the admin dashboard
router.get("/stats", verifySession, verifyAdmin, async (req, res) => {
  try {
    const db = getDB();

    const [users, vendors, customers, admins, pendingItems, orders, revenue] =
      await Promise.all([
        db.collection("user").countDocuments({}),
        db.collection("user").countDocuments({ role: "vendor" }),
        db.collection("user").countDocuments({ role: "customer" }),
        db.collection("user").countDocuments({ role: "admin" }),
        db.collection("menuItems").countDocuments({ status: "pending" }),
        db.collection("orders").countDocuments({}),
        db.collection("orders")
          .aggregate([
            {
              $group: {
                _id: null,
                total: { $sum: { $ifNull: ["$totalPrice", 0] } },
              },
            },
          ])
          .toArray(),
      ]);

    return res.status(200).json({
      success: true,
      data: {
        users,
        vendors,
        customers,
        admins,
        pendingItems,
        orders,
        revenue: revenue[0]?.total || 0,
      },
    });
  } catch (error) {
    console.error("Get admin stats error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to load statistics.",
    });
  }
});

// Manage all users (safe projection: no secrets or tokens)
router.get("/users", verifySession, verifyAdmin, async (req, res) => {
  try {
    const users = await getDB()
      .collection("user")
      .find({}, { projection: USER_PROJECTION })
      .sort({ createdAt: -1 })
      .limit(200)
      .toArray();

    return res.status(200).json({
      success: true,
      count: users.length,
      data: users,
    });
  } catch (error) {
    console.error("Get users error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to load users.",
    });
  }
});

// Manage vendors
router.get("/vendors", verifySession, verifyAdmin, async (req, res) => {
  try {
    const vendors = await getDB()
      .collection("user")
      .find({ role: "vendor" }, { projection: USER_PROJECTION })
      .sort({ createdAt: -1 })
      .limit(200)
      .toArray();

    return res.status(200).json({
      success: true,
      count: vendors.length,
      data: vendors,
    });
  } catch (error) {
    console.error("Get vendors error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to load vendors.",
    });
  }
});

// Change a user's role. The role body value is validated server-side and the
// acting admin cannot change their own role.
router.patch(
  "/users/:id/role",
  verifySession,
  verifyAdmin,
  async (req, res) => {
    try {
      const { id } = req.params;
      const { role } = req.body;

      if (!ObjectId.isValid(id)) {
        return res.status(400).json({
          success: false,
          message: "Invalid user ID.",
        });
      }

      if (!["customer", "vendor", "admin"].includes(role)) {
        return res.status(400).json({
          success: false,
          message: "Invalid role.",
        });
      }

      if (String(id) === String(req.user.id)) {
        return res.status(400).json({
          success: false,
          message: "You cannot change your own role.",
        });
      }

      const result = await getDB().collection("user").updateOne(
        { $or: userFilters(id) },
        {
          $set: {
            role,
            roleUpdatedAt: new Date(),
            roleUpdatedBy: req.user.id,
          },
        }
      );

      if (result.matchedCount === 0) {
        return res.status(404).json({
          success: false,
          message: "User not found.",
        });
      }

      return res.status(200).json({
        success: true,
        message: `User role updated to ${role}.`,
      });
    } catch (error) {
      console.error("Update user role error:", error);

      return res.status(500).json({
        success: false,
        message: "Failed to update user role.",
      });
    }
  }
);

// View premium subscription transactions recorded by the Stripe webhook.
router.get(
  "/transactions",
  verifySession,
  verifyAdmin,
  async (req, res) => {
    try {
      const users = await getDB()
        .collection("user")
        .find(
          { stripeSubscriptionId: { $exists: true, $ne: null } },
          {
            projection: {
              id: 1,
              name: 1,
              email: 1,
              isPremium: 1,
              subscriptionStatus: 1,
              stripeSubscriptionId: 1,
              stripeCustomerId: 1,
              updatedAt: 1,
            },
          }
        )
        .sort({ updatedAt: -1 })
        .limit(200)
        .toArray();

      const transactions = users.map((user) => ({
        _id: user.stripeSubscriptionId,
        userId: user.id,
        userName: user.name,
        userEmail: user.email,
        plan: "Vendor Premium",
        amount: 499,
        currency: "usd",
        status: user.subscriptionStatus || "unknown",
        isPremium: user.isPremium === true,
        createdAt: user.updatedAt,
      }));

      return res.status(200).json({
        success: true,
        count: transactions.length,
        data: transactions,
      });
    } catch (error) {
      console.error("Get transactions error:", error);

      return res.status(500).json({
        success: false,
        message: "Failed to load transactions.",
      });
    }
  }
);

export default router;
