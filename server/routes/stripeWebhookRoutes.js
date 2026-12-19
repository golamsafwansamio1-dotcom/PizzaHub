import express from "express";
import Stripe from "stripe";

import { getDB } from "../config/db.js";
import {
  getUserFilter,
  PREMIUM_STATUSES,
  readVendor,
  writePremiumFromSubscription,
} from "../utils/subscription.js";

const router = express.Router();

const stripeSecretKey = process.env.STRIPE_SECRET_KEY?.trim();
const stripeWebhookSecret = process.env.STRIPE_WEBHOOK_SECRET?.trim();

if (!stripeSecretKey) {
  throw new Error("STRIPE_SECRET_KEY is missing from server/.env");
}

if (!stripeWebhookSecret) {
  throw new Error("STRIPE_WEBHOOK_SECRET is missing from server/.env");
}

const stripe = new Stripe(stripeSecretKey);

const HANDLED_EVENTS = new Set([
  "checkout.session.completed",
  "checkout.session.async_payment_succeeded",
  "checkout.session.expired",
  "checkout.session.async_payment_failed",
  "customer.subscription.created",
  "customer.subscription.updated",
  "customer.subscription.deleted",
  "invoice.payment_failed",
  "invoice.payment_succeeded",
]);

// Failed/expired checkouts must never grant Premium. Only remove access when
// the vendor does not currently hold another active subscription.
async function deactivateForFailedCheckout(userId) {
  const existingUser = await readVendor(userId);

  if (!existingUser) {
    return;
  }

  if (existingUser.stripeSubscriptionId) {
    const currentSubscription = await stripe.subscriptions
      .retrieve(existingUser.stripeSubscriptionId)
      .catch(() => null);

    if (
      currentSubscription &&
      PREMIUM_STATUSES.has(currentSubscription.status)
    ) {
      console.log("Keeping Premium: another active subscription exists.");
      return;
    }
  }

  await getDB()
    .collection("user")
    .updateOne(getUserFilter(userId), {
      $set: {
        isPremium: false,
        subscriptionStatus: "incomplete_expired",
        updatedAt: new Date(),
      },
    });
}

function assertOwnership(subscription, userId, { allowMissingMetadata = false } = {}) {
  const subscriptionUserId = subscription.metadata?.userId;
  const subscriptionPlan = subscription.metadata?.plan;
  const metadataMissing = !subscriptionUserId && !subscriptionPlan;

  // Checkout-session flows can already prove ownership from the verified
  // checkout session. Allow a missing subscription metadata object for
  // resilience, but never allow an explicit mismatch.
  if (metadataMissing && allowMissingMetadata) {
    return;
  }

  if (subscriptionUserId !== userId || subscriptionPlan !== "vendor_premium") {
    throw new Error("Subscription metadata does not match the checkout user");
  }
}

async function processEvent(event) {
  const object = event.data.object;

  if (
    event.type === "checkout.session.completed" ||
    event.type === "checkout.session.async_payment_succeeded"
  ) {
    if (object.mode !== "subscription") {
      return;
    }

    const userId = object.metadata?.userId;

    if (!userId || object.metadata?.plan !== "vendor_premium") {
      return;
    }

    const subscriptionId =
      typeof object.subscription === "string"
        ? object.subscription
        : object.subscription?.id;

    if (!subscriptionId) {
      return;
    }

    // Server-side payment verification. A redirect alone is never trusted.
    if (!["paid", "no_payment_required"].includes(object.payment_status)) {
      console.log("Checkout completed without payment:", {
        userId,
        paymentStatus: object.payment_status,
      });
      return;
    }

    const subscription = await stripe.subscriptions.retrieve(subscriptionId);
    assertOwnership(subscription, userId, { allowMissingMetadata: true });

    const customerId =
      typeof object.customer === "string"
        ? object.customer
        : object.customer?.id;

    await writePremiumFromSubscription(userId, subscription, customerId);
    return;
  }

  if (
    event.type === "customer.subscription.created" ||
    event.type === "customer.subscription.updated" ||
    event.type === "customer.subscription.deleted"
  ) {
    const userId = object.metadata?.userId;

    if (!userId || object.metadata?.plan !== "vendor_premium") {
      return;
    }

    // Re-read from Stripe so the decision is based on current server-side state.
    const subscription = await stripe.subscriptions.retrieve(object.id);
    assertOwnership(subscription, userId);

    await writePremiumFromSubscription(userId, subscription);
    return;
  }

  if (event.type === "checkout.session.expired") {
    const userId = object.metadata?.userId;

    if (userId && object.metadata?.plan === "vendor_premium") {
      await deactivateForFailedCheckout(userId);
    }
    return;
  }

  if (event.type === "checkout.session.async_payment_failed") {
    const userId = object.metadata?.userId;

    if (userId && object.metadata?.plan === "vendor_premium") {
      await deactivateForFailedCheckout(userId);
    }
    return;
  }

  if (
    event.type === "invoice.payment_failed" ||
    event.type === "invoice.payment_succeeded"
  ) {
    const subscriptionId =
      typeof object.subscription === "string"
        ? object.subscription
        : object.subscription?.id;

    if (!subscriptionId) {
      return;
    }

    const subscription = await stripe.subscriptions.retrieve(subscriptionId);
    const userId = subscription.metadata?.userId;

    if (!userId || subscription.metadata?.plan !== "vendor_premium") {
      return;
    }

    await writePremiumFromSubscription(userId, subscription);
  }
}

// Claim each Stripe event id exactly once. A failed processing attempt releases
// the claim so Stripe's automatic retry can process it again safely.
async function claimEvent(event) {
  const events = getDB().collection("stripeWebhookEvents");

  try {
    await events.insertOne({
      _id: event.id,
      type: event.type,
      stripeCreated: new Date(event.created * 1000),
      status: "processing",
      createdAt: new Date(),
    });
    return true;
  } catch (error) {
    if (error.code !== 11000) {
      throw error;
    }

    const existing = await events.findOne({ _id: event.id });

    if (existing?.status === "processed") {
      return false;
    }

    // Reclaim a stale processing record left by a crashed attempt.
    await events.updateOne(
      { _id: event.id },
      { $set: { status: "processing", createdAt: new Date() } }
    );
    return true;
  }
}

router.post(
  "/",
  express.raw({ type: "application/json" }),
  async (req, res) => {
    const signature = req.headers["stripe-signature"];

    let event;

    try {
      event = stripe.webhooks.constructEvent(
        req.body,
        signature,
        stripeWebhookSecret
      );
    } catch (error) {
      console.error("Webhook signature error:", error.message);
      return res.status(400).send("Invalid webhook signature");
    }

    if (!HANDLED_EVENTS.has(event.type)) {
      return res.json({ received: true, ignored: true, type: event.type });
    }

    try {
      const claimed = await claimEvent(event);

      if (!claimed) {
        console.log("Duplicate Stripe event ignored:", event.id);
        return res.json({ received: true, duplicate: true });
      }

      await processEvent(event);

      await getDB()
        .collection("stripeWebhookEvents")
        .updateOne(
          { _id: event.id },
          { $set: { status: "processed", processedAt: new Date() } }
        );

      return res.json({ received: true, type: event.type });
    } catch (error) {
      console.error("Webhook processing error:", error.message);

      // Release the claim so Stripe can retry this event.
      await getDB()
        .collection("stripeWebhookEvents")
        .deleteOne({ _id: event.id })
        .catch(() => {});

      return res.status(500).json({
        success: false,
        message: "Webhook processing failed",
      });
    }
  }
);

export default router;
