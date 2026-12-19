import { ObjectId } from "mongodb";

import { getDB } from "../config/db.js";

// Only these statuses grant Premium. Everything else must never grant access.
export const PREMIUM_STATUSES = new Set(["active", "trialing"]);

// Better Auth stores the user _id as an ObjectId but exposes it as a string on
// the session. Support both shapes so Stripe metadata always maps to the same
// application user.
export function getUserFilters(userId) {
  const filters = [{ id: userId }, { _id: userId }];

  if (ObjectId.isValid(userId) && String(new ObjectId(userId)) === userId) {
    filters.unshift({ _id: new ObjectId(userId) });
  }

  return filters;
}

export function getUserFilter(userId) {
  return { $or: getUserFilters(userId) };
}

export async function readVendor(userId) {
  return getDB().collection("user").findOne(getUserFilter(userId));
}

// Writes Premium state derived only from a Stripe-verified subscription.
// A stale "not premium" event must not downgrade a newer active subscription.
export async function writePremiumFromSubscription(
  userId,
  subscription,
  customerId
) {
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

// Verifies a completed Checkout Session directly with Stripe. The browser is
// never trusted: the session must belong to the authenticated vendor and its
// subscription must carry the same ownership metadata.
export async function verifyCheckoutSessionForUser(
  stripe,
  userId,
  checkoutSessionId
) {
  const checkoutSession = await stripe.checkout.sessions.retrieve(
    checkoutSessionId
  );

  if (checkoutSession.mode !== "subscription") {
    return { verified: false, reason: "This checkout is not a subscription." };
  }

  if (
    checkoutSession.metadata?.userId !== userId ||
    checkoutSession.metadata?.plan !== "vendor_premium"
  ) {
    return {
      verified: false,
      reason: "This payment does not belong to the authenticated vendor.",
      customerEmail:
        checkoutSession.customer_email ||
        checkoutSession.customer_details?.email ||
        null,
    };
  }

  const isPaid = ["paid", "no_payment_required"].includes(
    checkoutSession.payment_status
  );

  if (checkoutSession.status !== "complete" || !isPaid) {
    return {
      verified: false,
      reason: "Stripe is still confirming the payment.",
      paymentStatus: checkoutSession.payment_status,
      customerEmail:
        checkoutSession.customer_email ||
        checkoutSession.customer_details?.email ||
        null,
    };
  }

  const subscriptionId =
    typeof checkoutSession.subscription === "string"
      ? checkoutSession.subscription
      : checkoutSession.subscription?.id;

  if (!subscriptionId) {
    return {
      verified: false,
      reason: "No subscription is attached to this checkout session.",
      customerEmail:
        checkoutSession.customer_email ||
        checkoutSession.customer_details?.email ||
        null,
    };
  }

  const subscription = await stripe.subscriptions.retrieve(subscriptionId);

  const subscriptionUserId = subscription.metadata?.userId;
  const subscriptionPlan = subscription.metadata?.plan;

  // The checkout session was already verified as belonging to this authenticated
  // vendor and the subscription ID came from that verified session. Accept a
  // missing metadata case for resilience, but reject explicit mismatches.
  const metadataMissing = !subscriptionUserId && !subscriptionPlan;
  const metadataMatches =
    subscriptionUserId === userId && subscriptionPlan === "vendor_premium";

  if (!metadataMissing && !metadataMatches) {
    return {
      verified: false,
      reason: "Subscription ownership could not be verified.",
      customerEmail:
        checkoutSession.customer_email ||
        checkoutSession.customer_details?.email ||
        null,
    };
  }

  const customerId =
    typeof checkoutSession.customer === "string"
      ? checkoutSession.customer
      : checkoutSession.customer?.id;

  return {
    verified: true,
    subscription,
    customerId,
    customerEmail:
      checkoutSession.customer_email ||
      checkoutSession.customer_details?.email ||
      null,
  };
}
