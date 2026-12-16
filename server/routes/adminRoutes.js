
import express from "express";
import { ObjectId } from "mongodb";
import { getDB } from "../config/db.js";
import {
  verifySession,
  verifyAdmin,
} from "../middleware/authMiddleware.js";

const router = express.Router();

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

export default router;
