
import express from "express";
import { ObjectId } from "mongodb";
import { getDB } from "../config/db.js";
import {
  verifySession,
  verifyCustomer,
} from "../middleware/authMiddleware.js";

const router = express.Router();

// Get Logged-in User's Cart
router.get("/", verifySession, verifyCustomer, async (req, res) => {
  try {
    const db = getDB();

    const cart = await db.collection("carts").findOne({
      userId: req.user.id,
    });

    res.status(200).json({
      success: true,
      data: cart?.items || [],
    });
  } catch (error) {
    console.error("Get cart error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to fetch cart.",
    });
  }
});

// Add Pizza to Cart
router.post("/", verifySession, verifyCustomer, async (req, res) => {
  try {
    const { menuItemId, quantity } = req.body;

    if (
      typeof menuItemId !== "string" ||
      !ObjectId.isValid(menuItemId) ||
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      quantity > 20
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid cart item or quantity.",
      });
    }

    const db = getDB();

    const menuItem = await db.collection("menuItems").findOne({
      _id: new ObjectId(menuItemId),
      status: "approved",
      isAvailable: { $ne: false },
    });

    if (!menuItem) {
      return res.status(404).json({
        success: false,
        message: "Menu item is unavailable.",
      });
    }

    const collection = db.collection("carts");

    const cart = await collection.findOne({
      userId: req.user.id,
    });

    const items = cart?.items || [];

    const existingItem = items.find(
      (item) => item.menuItemId === menuItemId
    );

    if (existingItem) {
      existingItem.quantity = Math.min(
        existingItem.quantity + quantity,
        20
      );
    } else {
      items.push({
        menuItemId,
        itemName: menuItem.itemName,
        image: menuItem.image || "",
        price: menuItem.price,
        quantity,
      });
    }

    await collection.updateOne(
      { userId: req.user.id },
      {
        $set: {
          items,
          updatedAt: new Date(),
        },
        $setOnInsert: {
          userId: req.user.id,
          createdAt: new Date(),
        },
      },
      { upsert: true }
    );

    res.status(200).json({
      success: true,
      message: "Pizza added to cart successfully.",
      data: items,
    });
  } catch (error) {
    console.error("Add cart error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to add item to cart.",
    });
  }
});

// Update Exact Item Quantity
router.patch("/:menuItemId", verifySession, verifyCustomer, async (req, res) => {
  try {
    const { menuItemId } = req.params;
    const { quantity } = req.body;

    if (
      !ObjectId.isValid(menuItemId) ||
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      quantity > 20
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid item ID or quantity.",
      });
    }

    const db = getDB();
    const collection = db.collection("carts");

    const result = await collection.updateOne(
      {
        userId: req.user.id,
        items: {
          $elemMatch: { menuItemId },
        },
      },
      {
        $set: {
          "items.$.quantity": quantity,
          updatedAt: new Date(),
        },
      }
    );

    if (result.matchedCount === 0) {
      return res.status(404).json({
        success: false,
        message: "Cart item not found.",
      });
    }

    const updatedCart = await collection.findOne({
      userId: req.user.id,
    });

    res.status(200).json({
      success: true,
      message: "Cart quantity updated successfully.",
      data: updatedCart?.items || [],
    });
  } catch (error) {
    console.error("Update quantity error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to update cart quantity.",
    });
  }
});

// Remove Single Item From Cart
router.delete("/:menuItemId", verifySession, verifyCustomer, async (req, res) => {
  try {
    const { menuItemId } = req.params;

    if (!ObjectId.isValid(menuItemId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid menu item ID.",
      });
    }

    const db = getDB();

    await db.collection("carts").updateOne(
      {
        userId: req.user.id,
      },
      {
        $pull: {
          items: { menuItemId },
        },
        $set: {
          updatedAt: new Date(),
        },
      }
    );

    const updatedCart = await db.collection("carts").findOne({
      userId: req.user.id,
    });

    res.status(200).json({
      success: true,
      message: "Item removed from cart.",
      data: updatedCart?.items || [],
    });
  } catch (error) {
    console.error("Remove cart item error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to remove cart item.",
    });
  }
});

// Clear Entire Cart
router.delete("/", verifySession, verifyCustomer, async (req, res) => {
  try {
    const db = getDB();

    await db.collection("carts").updateOne(
      {
        userId: req.user.id,
      },
      {
        $set: {
          items: [],
          updatedAt: new Date(),
        },
      }
    );

    res.status(200).json({
      success: true,
      message: "Cart cleared successfully.",
      data: [],
    });
  } catch (error) {
    console.error("Clear cart error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to clear cart.",
    });
  }
});

export default router;
