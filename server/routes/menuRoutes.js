
import express from "express";
import { ObjectId } from "mongodb";
import { getDB } from "../config/db.js";

const router = express.Router();

// GET: All approved menu items
router.get("/", async (req, res) => {
  try {
    const db = getDB();

    const {
      search = "",
      category = "",
      location = "",
      sort = "",
    } = req.query;

    const query = {
      status: "approved",
      isAvailable: { $ne: false },
    };

    // Search by item name
    if (search.trim()) {
      query.itemName = {
        $regex: search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
        $options: "i",
      };
    }

    // Filter by category
    if (category.trim()) {
      query.category = category.trim();
    }

    // Filter by location
    if (location.trim()) {
      query.location = {
        $regex: location.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
        $options: "i",
      };
    }

    // Sorting
    let sortOption = { createdAt: -1 };

    if (sort === "price_asc") {
      sortOption = { price: 1 };
    } else if (sort === "price_desc") {
      sortOption = { price: -1 };
    }

    const menuItems = await db
      .collection("menuItems")
      .find(query)
      .sort(sortOption)
      .limit(50)
      .toArray();

    res.status(200).json({
      success: true,
      count: menuItems.length,
      data: menuItems,
    });
  } catch (error) {
    console.error("Get menu items error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to fetch menu items.",
    });
  }
});

// GET: Single menu item by ID
router.get("/:id", async (req, res) => {
  try {
    const { id } = req.params;

    if (!ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid menu item ID.",
      });
    }

    const db = getDB();

    const menuItem = await db.collection("menuItems").findOne({
      _id: new ObjectId(id),
      status: "approved",
      isAvailable: { $ne: false },
    });

    if (!menuItem) {
      return res.status(404).json({
        success: false,
        message: "Menu item not found or unavailable.",
      });
    }

    res.status(200).json({
      success: true,
      data: menuItem,
    });
  } catch (error) {
    console.error("Get menu item error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to fetch menu item.",
    });
  }
});

export default router;
