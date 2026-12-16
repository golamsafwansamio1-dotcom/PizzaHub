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

// Only these statuses grant Premium. Everything else must never grant access.
const PREMIUM_STATUSES = new Set(["active", "trialing"]);

const HANDLED_EVENTS = new Set([
  "checkout.session.completed",
  "checkout.session.expired",
  "checkout.session.async_payment_failed",
  "customer.subscription.created",
  "customer.subscription.updated",
  "customer.subscription.deleted",
  "invoice.payment_failed",
]);

// Better Auth stores the user _id as an ObjectId. Support both ObjectId and
// string ids so webhook metadata always maps to the same application user.
function getUserFilters(userId) {
  const filters = [{ id: userId }, { _id: userId }];

  if (ObjectId.isValid(userId) && String(new ObjectId(userId)) === userId) {
    filters.unshift({ _id: new ObjectId(userId) });
  }

  return filters;
}

function getUserFilter(userId) {
  return { $or: getUserFilters(userId) };
}

async function readVendor(userId) {
  return getDB().collection("user").findOne(getUserFilter(userId));
}

// Writes Premium state derived only from a Stripe-verified subscription.
// A stale "not premium" event must not downgrade a newer active subscription.
async function writePremiumFromSubscription(userId, subscription, customerId) {
  const existingUser = await readVendor(userId);

  if (!existingUser) {
    throw new Error(`No user found in MongoDB for Stripe userId: ${userId}`);
  }

  const isPremium = PREMIUM_STATUSES.has(subscription.status);

  if (
    !isPremium &&
    existingUser.stripeSubscriptionId &&
    existingUser.stripeSubscriptionId !== subscription.id
  ) {
    console.log("Ignoring stale non-premium subscription event:", {
      userId,
      eventSubscription: subscription.id,
      currentSubscription: existingUser.stripeSubscriptionId,
    });
    return;
  }

  const update = {
    isPremium,
    subscriptionStatus: subscription.status,
    stripeSubscriptionId: subscription.id,
    updatedAt: new Date(),
  };

  if (customerId) {
    update.stripeCustomerId = customerId;
  }

  await getDB()
    .collection("user")
    .updateOne(getUserFilter(userId), { $set: update });

  console.log("Premium state written:", {
    userId,
    subscriptionId: subscription.id,
    status: subscription.status,
    isPremium,
  });
}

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

function assertOwnership(subscription, userId) {
  if (
    subscription.metadata?.userId !== userId ||
    subscription.metadata?.plan !== "vendor_premium"
  ) {
    throw new Error("Subscription metadata does not match the checkout user");
  }
}

async function processEvent(event) {
  const object = event.data.object;

  if (event.type === "checkout.session.completed") {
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
    assertOwnership(subscription, userId);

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

  if (event.type === "invoice.payment_failed") {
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
        process.env.STRIPE_WEBHOOK_SECRET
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
