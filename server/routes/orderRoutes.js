
import express from "express";
import { ObjectId } from "mongodb";
import { getDB } from "../config/db.js";
import {
  verifySession,
  verifyCustomer,
  verifyVendor,
} from "../middleware/authMiddleware.js";

const router = express.Router();

// Create New Order
router.post("/", verifySession, verifyCustomer, async (req, res) => {
  try {
    const { items, deliveryAddress } = req.body;

    if (
      !Array.isArray(items) ||
      items.length === 0 ||
      typeof deliveryAddress !== "string" ||
      !deliveryAddress.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide order items and delivery address.",
      });
    }

    const db = getDB();
    const menuCollection = db.collection("menuItems");

    const orderItems = [];
    let totalPrice = 0;

    for (const item of items) {
      if (
        !item ||
        typeof item.menuItemId !== "string" ||
        !ObjectId.isValid(item.menuItemId) ||
        !Number.isInteger(item.quantity) ||
        item.quantity < 1 ||
        item.quantity > 20
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid order item or quantity.",
        });
      }

      const menuItem = await menuCollection.findOne({
        _id: new ObjectId(item.menuItemId),
        status: "approved",
        isAvailable: { $ne: false },
      });

      if (!menuItem) {
        return res.status(404).json({
          success: false,
          message: "One or more menu items are unavailable.",
        });
      }

      const subtotal = menuItem.price * item.quantity;

      totalPrice += subtotal;

      orderItems.push({
        menuItemId: menuItem._id,
        itemName: menuItem.itemName,
        image: menuItem.image,
        price: menuItem.price,
        quantity: item.quantity,
        subtotal,
        vendorId: menuItem.vendorId,
        status: "pending",
      });
    }

    const newOrder = {
      customerId: req.user.id,
      items: orderItems,
      deliveryAddress: deliveryAddress.trim(),
      totalPrice,
      status: "pending",
      paymentStatus: "unpaid",
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const result = await db.collection("orders").insertOne(newOrder);

    res.status(201).json({
      success: true,
      message: "Order placed successfully!",
      data: {
        _id: result.insertedId,
        ...newOrder,
      },
    });
  } catch (error) {
    console.error("Create order error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to place order.",
    });
  }
});

// Get Customer's Own Orders
router.get(
  "/my-orders",
  verifySession,
  verifyCustomer,
  async (req, res) => {
    try {
      const db = getDB();

      const orders = await db
        .collection("orders")
        .find({ customerId: req.user.id })
        .sort({ createdAt: -1 })
        .toArray();

      res.status(200).json({
        success: true,
        count: orders.length,
        data: orders,
      });
    } catch (error) {
      console.error("Get customer orders error:", error);

      res.status(500).json({
        success: false,
        message: "Failed to fetch your orders.",
      });
    }
  }
);

// Cancel a Customer's Own Pending Order
router.patch(
  "/:id/cancel",
  verifySession,
  verifyCustomer,
  async (req, res) => {
    try {
      const { id } = req.params;

      if (!ObjectId.isValid(id)) {
        return res.status(400).json({
          success: false,
          message: "Invalid order ID.",
        });
      }

      const db = getDB();
      const order = await db.collection("orders").findOne({
        _id: new ObjectId(id),
        customerId: req.user.id,
      });

      if (!order) {
        return res.status(404).json({
          success: false,
          message: "Order not found.",
        });
      }

      if (order.status !== "pending") {
        return res.status(409).json({
          success: false,
          message:
            "Only pending orders can be cancelled. Please contact support for this order.",
        });
      }

      await db.collection("orders").updateOne(
        { _id: new ObjectId(id), customerId: req.user.id },
        {
          $set: {
            status: "cancelled",
            "items.$[item].status": "cancelled",
            cancelledAt: new Date(),
            updatedAt: new Date(),
            cancelledBy: req.user.id,
          },
        },
        { arrayFilters: [{ "item.status": "pending" }] }
      );

      const updatedOrder = await db.collection("orders").findOne({
        _id: new ObjectId(id),
        customerId: req.user.id,
      });

      return res.status(200).json({
        success: true,
        message: "Order cancelled successfully.",
        data: updatedOrder,
      });
    } catch (error) {
      console.error("Cancel order error:", error);

      return res.status(500).json({
        success: false,
        message: "Failed to cancel order.",
      });
    }
  }
);

// Get Vendor's Orders
router.get(
  "/vendor-orders",
  verifySession,
  verifyVendor,
  async (req, res) => {
    try {
      const db = getDB();

      const orders = await db
        .collection("orders")
        .find({ "items.vendorId": req.user.id })
        .sort({ createdAt: -1 })
        .toArray();

      const vendorOrders = orders.map((order) => {
        const vendorItems = order.items.filter(
          (item) => item.vendorId === req.user.id
        );

        return {
          ...order,
          items: vendorItems,
          vendorTotal: vendorItems.reduce(
            (total, item) => total + item.subtotal,
            0
          ),
        };
      });

      res.status(200).json({
        success: true,
        count: vendorOrders.length,
        data: vendorOrders,
      });
    } catch (error) {
      console.error("Get vendor orders error:", error);

      res.status(500).json({
        success: false,
        message: "Failed to fetch vendor orders.",
      });
    }
  }
);

// Update Vendor's Order Item Status
router.patch(
  "/vendor-orders/:orderId/items/:menuItemId/status",
  verifySession,
  verifyVendor,
  async (req, res) => {
    try {
      const { orderId, menuItemId } = req.params;
      const { status } = req.body;

      const allowedStatuses = [
        "preparing",
        "ready",
        "delivered",
        "cancelled",
      ];

      if (
        !ObjectId.isValid(orderId) ||
        !ObjectId.isValid(menuItemId)
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid order or menu item ID.",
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
        {
          _id: new ObjectId(orderId),
          items: {
            $elemMatch: {
              menuItemId: new ObjectId(menuItemId),
              vendorId: req.user.id,
            },
          },
        },
        {
          $set: {
            "items.$[item].status": status,
            updatedAt: new Date(),
          },
        },
        {
          arrayFilters: [
            {
              "item.menuItemId": new ObjectId(menuItemId),
              "item.vendorId": req.user.id,
            },
          ],
        }
      );

      if (result.matchedCount === 0) {
        return res.status(404).json({
          success: false,
          message: "Order item not found for this vendor.",
        });
      }

      res.status(200).json({
        success: true,
        message: "Order item status updated successfully.",
      });
    } catch (error) {
      console.error("Update vendor order status error:", error);

      res.status(500).json({
        success: false,
        message: "Failed to update order status.",
      });
    }
  }
);

// Get One of the Customer's Own Orders (order details + status tracking).
// Kept last so it never shadows /vendor-orders or /my-orders.
router.get(
  "/:id",
  verifySession,
  verifyCustomer,
  async (req, res) => {
    try {
      const { id } = req.params;

      if (!ObjectId.isValid(id)) {
        return res.status(400).json({
          success: false,
          message: "Invalid order ID.",
        });
      }

      const order = await getDB().collection("orders").findOne({
        _id: new ObjectId(id),
        customerId: req.user.id,
      });

      if (!order) {
        return res.status(404).json({
          success: false,
          message: "Order not found.",
        });
      }

      return res.status(200).json({ success: true, data: order });
    } catch (error) {
      console.error("Get order details error:", error);

      return res.status(500).json({
        success: false,
        message: "Failed to load order details.",
      });
    }
  }
);

export default router;
