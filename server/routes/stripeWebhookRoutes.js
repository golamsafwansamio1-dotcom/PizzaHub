
import express from "express";
import Stripe from "stripe";
import { ObjectId } from "mongodb";
import { getDB } from "../config/db.js";

const router = express.Router();

if (!process.env.STRIPE_SECRET_KEY) {
  throw new Error("STRIPE_SECRET_KEY is missing from server/.env");
}

if (!process.env.STRIPE_WEBHOOK_SECRET) {
  throw new Error("STRIPE_WEBHOOK_SECRET is missing from server/.env");
}

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

// Find and update the Better Auth user
async function updateVendorPremium(userId, updateData) {
  const db = getDB();
  const usersCollection = db.collection("user");

  const filters = [
    { _id: userId },
    { id: userId },
  ];

  // Also check ObjectId format if the ID is a valid MongoDB ObjectId
  if (ObjectId.isValid(userId) && String(new ObjectId(userId)) === userId) {
    filters.push({ _id: new ObjectId(userId) });
  }

  const result = await usersCollection.updateOne(
    { $or: filters },
    {
      $set: {
        ...updateData,
        updatedAt: new Date(),
      },
    }
  );

  console.log("Premium update result:", {
    matchedCount: result.matchedCount,
    modifiedCount: result.modifiedCount,
  });

  if (result.matchedCount === 0) {
    throw new Error(
      `No user found in MongoDB for Stripe userId: ${userId}`
    );
  }

  return result;
}

router.post(
  "/",
  express.raw({ type: "application/json" }),
  async (req, res) => {
    const signature = req.headers["stripe-signature"];

    let event;

    // Verify Stripe webhook signature
    try {
      event = stripe.webhooks.constructEvent(
        req.body,
        signature,
        process.env.STRIPE_WEBHOOK_SECRET
      );
    } catch (error) {
      console.error("Webhook signature error:", error.message);

      return res.status(400).send("Invalid webhook signature");
    }

    console.log("Stripe event received:", event.type);

    try {
      // Checkout completed
      if (event.type === "checkout.session.completed") {
        const session = event.data.object;

        const userId = session.metadata?.userId;
        const subscriptionId =
          typeof session.subscription === "string"
            ? session.subscription
            : session.subscription?.id;

        if (!userId || !subscriptionId) {
          console.log(
            "Checkout event has no PizzaHub userId or subscriptionId."
          );

          return res.json({ received: true });
        }

        const subscription =
          await stripe.subscriptions.retrieve(subscriptionId);

        const isPremium = ["active", "trialing"].includes(
          subscription.status
        );

        await updateVendorPremium(userId, {
          isPremium,
          stripeCustomerId:
            typeof session.customer === "string"
              ? session.customer
              : session.customer?.id,
          stripeSubscriptionId: subscription.id,
          subscriptionStatus: subscription.status,
        });

        console.log(
          `Vendor Premium updated: ${userId} | ${subscription.status}`
        );
      }

      // Subscription updated or deleted
      if (
        event.type === "customer.subscription.updated" ||
        event.type === "customer.subscription.deleted"
      ) {
        const subscription = event.data.object;
        const userId = subscription.metadata?.userId;

        if (!userId) {
          console.log(
            "Subscription event has no PizzaHub userId metadata."
          );

          return res.json({ received: true });
        }

        const isPremium = ["active", "trialing"].includes(
          subscription.status
        );

        await updateVendorPremium(userId, {
          isPremium,
          stripeSubscriptionId: subscription.id,
          subscriptionStatus: subscription.status,
        });

        console.log(
          `Subscription status updated: ${userId} | ${subscription.status}`
        );
      }

      return res.json({ received: true });
    } catch (error) {
      console.error("Webhook processing error:", error.message);

      return res.status(500).json({
        success: false,
        message: "Webhook processing failed",
      });
    }
  }
);

export default router;
