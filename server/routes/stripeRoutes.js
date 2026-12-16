
import express from "express";
import Stripe from "stripe";
import { ObjectId } from "mongodb";

import {
  verifySession,
  verifyVendor,
} from "../middleware/authMiddleware.js";

import { getDB } from "../config/db.js";

const router = express.Router();

if (!process.env.STRIPE_SECRET_KEY) {
  throw new Error("STRIPE_SECRET_KEY is missing from server/.env");
}

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

router.post(
  "/create-checkout-session",
  verifySession,
  verifyVendor,
  async (req, res) => {
    try {
      const userId = String(req.user.id);
      const userEmail = req.user.email;

      if (!userId || !userEmail) {
        return res.status(400).json({
          success: false,
          message: "Vendor ID or email is missing.",
        });
      }

      const clientUrl = process.env.CLIENT_URL?.replace(/\/$/, "");

      if (!clientUrl) {
        return res.status(500).json({
          success: false,
          message: "CLIENT_URL is missing.",
        });
      }

      const db = getDB();
      const usersCollection = db.collection("user");

      const conditions = [
        { id: userId },
        { _id: userId },
      ];

      if (ObjectId.isValid(userId) && userId.length === 24) {
        conditions.push({
          _id: new ObjectId(userId),
        });
      }

      const existingUser = await usersCollection.findOne({
        $or: conditions,
      });

      if (!existingUser) {
        console.log("Vendor not found. User ID:", userId);

        return res.status(404).json({
          success: false,
          message: "Vendor account not found.",
        });
      }

      console.log("Vendor found:", existingUser.email);

      if (existingUser.isPremium === true) {
        return res.status(400).json({
          success: false,
          message: "Your Vendor Premium is already active.",
        });
      }

      if (existingUser.stripeSubscriptionId) {
        try {
          const oldSubscription =
            await stripe.subscriptions.retrieve(
              existingUser.stripeSubscriptionId
            );

          if (["active", "trialing"].includes(oldSubscription.status)) {
            return res.status(400).json({
              success: false,
              message: "You already have an active subscription.",
            });
          }
        } catch (error) {
          console.log("Previous subscription could not be retrieved.");
        }
      }

      const session = await stripe.checkout.sessions.create({
        mode: "subscription",
        customer_email: userEmail,

        line_items: [
          {
            price_data: {
              currency: "usd",
              unit_amount: 499,
              recurring: {
                interval: "month",
              },
              product_data: {
                name: "PizzaHub Vendor Premium",
                description: "Unlimited active menu items",
              },
            },
            quantity: 1,
          },
        ],

        metadata: {
          userId,
          plan: "vendor_premium",
        },

        subscription_data: {
          metadata: {
            userId,
            plan: "vendor_premium",
          },
        },

        success_url:
          `${clientUrl}/vendor/premium/success?session_id={CHECKOUT_SESSION_ID}`,

        cancel_url: `${clientUrl}/vendor/dashboard`,
      });

      return res.status(200).json({
        success: true,
        url: session.url,
      });
    } catch (error) {
      console.error("Stripe checkout error:", error.message);

      return res.status(500).json({
        success: false,
        message: "Unable to create Stripe checkout session.",
      });
    }
  }
);

// Authoritative Premium status for the frontend. The webhook is the only
// writer of Premium state; this endpoint only reads it back from MongoDB.
router.get("/subscription-status", verifySession, async (req, res) => {
  try {
    const userId = String(req.user.id);

    const filters = [{ id: userId }, { _id: userId }];

    if (ObjectId.isValid(userId) && String(new ObjectId(userId)) === userId) {
      filters.unshift({ _id: new ObjectId(userId) });
    }

    const user = await getDB()
      .collection("user")
      .findOne(
        { $or: filters },
        {
          projection: {
            isPremium: 1,
            subscriptionStatus: 1,
            stripeSubscriptionId: 1,
          },
        }
      );

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "Vendor account not found.",
      });
    }

    return res.status(200).json({
      success: true,
      isPremium: user.isPremium === true,
      subscriptionStatus: user.subscriptionStatus || null,
      stripeSubscriptionId: user.stripeSubscriptionId || null,
    });
  } catch (error) {
    console.error("Subscription status error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to load subscription status.",
    });
  }
});

export default router;
