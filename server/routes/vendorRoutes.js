
import express from "express";
import { ObjectId } from "mongodb";

import { getDB } from "../config/db.js";

import {
  verifySession,
  verifyVendor,
} from "../middleware/authMiddleware.js";

const router = express.Router();

const FREE_MENU_LIMIT = 3;

// Find Vendor Account
async function getVendorAccount(db, userId) {
  const conditions = [
    { id: String(userId) },
    { _id: String(userId) },
  ];

  if (
    ObjectId.isValid(String(userId)) &&
    String(userId).length === 24
  ) {
    conditions.push({
      _id: new ObjectId(String(userId)),
    });
  }

  return db.collection("user").findOne({
    $or: conditions,
  });
}

// Validate MongoDB Menu Item ID
function getMenuItemId(id) {
  if (!ObjectId.isValid(id) || String(id).length !== 24) {
    return null;
  }

  return new ObjectId(id);
}

// Validate Menu Item Data
function validateMenuData(data) {
  const {
    itemName,
    description,
    price,
    category,
    image,
    location,
  } = data;

  return (
    typeof itemName === "string" &&
    itemName.trim() &&
    typeof description === "string" &&
    description.trim() &&
    typeof category === "string" &&
    category.trim() &&
    typeof image === "string" &&
    image.trim() &&
    typeof location === "string" &&
    location.trim() &&
    typeof price === "number" &&
    Number.isFinite(price) &&
    price > 0
  );
}

// Get Vendor's Own Menu Items
router.get(
  "/my-menu",
  verifySession,
  verifyVendor,
  async (req, res) => {
    try {
      const db = getDB();
      const vendorId = String(req.user.id);

      const menuItems = await db
        .collection("menuItems")
        .find({ vendorId })
        .sort({ createdAt: -1 })
        .toArray();

      const vendor = await getVendorAccount(db, vendorId);

      res.status(200).json({
        success: true,
        count: menuItems.length,
        isPremium: vendor?.isPremium === true,
        menuLimit:
          vendor?.isPremium === true
            ? "Unlimited"
            : FREE_MENU_LIMIT,
        data: menuItems,
      });
    } catch (error) {
      console.error("Get vendor menu error:", error);

      res.status(500).json({
        success: false,
        message: "Failed to load your menu items.",
      });
    }
  }
);

// Add New Menu Item
router.post(
  "/menu",
  verifySession,
  verifyVendor,
  async (req, res) => {
    try {
      const db = getDB();

      if (!validateMenuData(req.body)) {
        return res.status(400).json({
          success: false,
          message: "Please provide valid menu item details.",
        });
      }

      const vendorId = String(req.user.id);

      const vendor = await getVendorAccount(db, vendorId);

      if (!vendor) {
        return res.status(404).json({
          success: false,
          message: "Vendor account not found.",
        });
      }

      const isPremium = vendor.isPremium === true;

      // Free Vendor Limit
      if (!isPremium) {
        const currentMenuCount = await db
          .collection("menuItems")
          .countDocuments({
            vendorId,
            isAvailable: true,
            status: { $ne: "rejected" },
          });

        if (currentMenuCount >= FREE_MENU_LIMIT) {
          return res.status(403).json({
            success: false,
            message:
              "Free vendors can have only 3 active menu items. Upgrade to Premium for unlimited menu items.",
            currentMenuCount,
            menuLimit: FREE_MENU_LIMIT,
            upgradeRequired: true,
          });
        }
      }

      const newMenuItem = {
        itemName: req.body.itemName.trim(),
        description: req.body.description.trim(),
        price: req.body.price,
        category: req.body.category.trim(),
        image: req.body.image.trim(),
        location: req.body.location.trim(),
        vendorId,
        status: "pending",
        isAvailable: true,
        createdAt: new Date(),
      };

      const result = await db
        .collection("menuItems")
        .insertOne(newMenuItem);

      return res.status(201).json({
        success: true,
        message: "Menu item submitted for admin approval.",
        data: {
          _id: result.insertedId,
          ...newMenuItem,
        },
      });
    } catch (error) {
      console.error("Add menu item error:", error);

      return res.status(500).json({
        success: false,
        message: "Failed to add menu item.",
      });
    }
  }
);

// Edit Vendor's Own Menu Item
router.patch(
  "/menu/:id",
  verifySession,
  verifyVendor,
  async (req, res) => {
    try {
      const db = getDB();
      const menuItemId = getMenuItemId(req.params.id);

      if (!menuItemId) {
        return res.status(400).json({
          success: false,
          message: "Invalid menu item ID.",
        });
      }

      if (!validateMenuData(req.body)) {
        return res.status(400).json({
          success: false,
          message: "Please provide valid menu item details.",
        });
      }

      const vendorId = String(req.user.id);

      const updateData = {
        itemName: req.body.itemName.trim(),
        description: req.body.description.trim(),
        price: req.body.price,
        category: req.body.category.trim(),
        image: req.body.image.trim(),
        location: req.body.location.trim(),

        // Edited items need admin approval again
        status: "pending",
        updatedAt: new Date(),
      };

      const result = await db
        .collection("menuItems")
        .updateOne(
          {
            _id: menuItemId,
            vendorId,
          },
          {
            $set: updateData,
          }
        );

      if (result.matchedCount === 0) {
        return res.status(404).json({
          success: false,
          message: "Menu item not found or access denied.",
        });
      }

      const updatedItem = await db
        .collection("menuItems")
        .findOne({
          _id: menuItemId,
          vendorId,
        });

      return res.status(200).json({
        success: true,
        message: "Menu item updated. Waiting for admin approval.",
        data: updatedItem,
      });
    } catch (error) {
      console.error("Edit menu item error:", error);

      return res.status(500).json({
        success: false,
        message: "Failed to update menu item.",
      });
    }
  }
);

// Delete Vendor's Own Menu Item
router.delete(
  "/menu/:id",
  verifySession,
  verifyVendor,
  async (req, res) => {
    try {
      const db = getDB();
      const menuItemId = getMenuItemId(req.params.id);

      if (!menuItemId) {
        return res.status(400).json({
          success: false,
          message: "Invalid menu item ID.",
        });
      }

      const result = await db
        .collection("menuItems")
        .deleteOne({
          _id: menuItemId,
          vendorId: String(req.user.id),
        });

      if (result.deletedCount === 0) {
        return res.status(404).json({
          success: false,
          message: "Menu item not found or access denied.",
        });
      }

      return res.status(200).json({
        success: true,
        message: "Menu item deleted successfully.",
      });
    } catch (error) {
      console.error("Delete menu item error:", error);

      return res.status(500).json({
        success: false,
        message: "Failed to delete menu item.",
      });
    }
  }
);

// Update Menu Item Availability
router.patch(
  "/menu/:id/availability",
  verifySession,
  verifyVendor,
  async (req, res) => {
    try {
      const db = getDB();
      const menuItemId = getMenuItemId(req.params.id);
      const vendorId = String(req.user.id);

      if (!menuItemId) {
        return res.status(400).json({
          success: false,
          message: "Invalid menu item ID.",
        });
      }

      const { isAvailable } = req.body;

      if (typeof isAvailable !== "boolean") {
        return res.status(400).json({
          success: false,
          message: "isAvailable must be true or false.",
        });
      }

      const menuCollection = db.collection("menuItems");

      // Check item ownership
      const existingItem = await menuCollection.findOne({
        _id: menuItemId,
        vendorId,
      });

      if (!existingItem) {
        return res.status(404).json({
          success: false,
          message: "Menu item not found or access denied.",
        });
      }

      // Check Free Vendor Limit before activating
      if (
        isAvailable &&
        existingItem.isAvailable !== true &&
        existingItem.status !== "rejected"
      ) {
        const vendor = await getVendorAccount(db, vendorId);

        if (!vendor) {
          return res.status(404).json({
            success: false,
            message: "Vendor account not found.",
          });
        }

        if (vendor.isPremium !== true) {
          const activeCount = await menuCollection.countDocuments({
            vendorId,
            isAvailable: true,
            status: { $ne: "rejected" },
          });

          if (activeCount >= FREE_MENU_LIMIT) {
            return res.status(403).json({
              success: false,
              message:
                "Free vendors can have only 3 active menu items. Upgrade to Premium for unlimited menu items.",
              upgradeRequired: true,
            });
          }
        }
      }

      await menuCollection.updateOne(
        {
          _id: menuItemId,
          vendorId,
        },
        {
          $set: {
            isAvailable,
            updatedAt: new Date(),
          },
        }
      );

      const updatedItem = await menuCollection.findOne({
        _id: menuItemId,
        vendorId,
      });

      return res.status(200).json({
        success: true,
        message: isAvailable
          ? "Menu item is now available."
          : "Menu item is now unavailable.",
        data: updatedItem,
      });
    } catch (error) {
      console.error("Update availability error:", error);

      return res.status(500).json({
        success: false,
        message: "Failed to update menu availability.",
      });
    }
  }
);

export default router;
