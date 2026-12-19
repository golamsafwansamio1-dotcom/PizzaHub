
import express from "express";
import Stripe from "stripe";

import {
  verifySession,
  verifyVendor,
} from "../middleware/authMiddleware.js";

import { getDB } from "../config/db.js";
import {
  getUserFilter,
  PREMIUM_STATUSES,
  verifyCheckoutSessionForUser,
  writePremiumFromSubscription,
} from "../utils/subscription.js";

const router = express.Router();

const stripeSecretKey = process.env.STRIPE_SECRET_KEY?.trim();

if (!stripeSecretKey) {
  throw new Error("STRIPE_SECRET_KEY is missing from server/.env");
}

const stripe = new Stripe(stripeSecretKey);

function resolveClientUrl(req) {
  const configuredUrl = process.env.CLIENT_URL?.replace(/\/$/, "");
  const allowedOrigins = [
    "http://localhost:3000",
    configuredUrl,
    "https://pizzahub-client-one-mu.vercel.app",
  ].filter(Boolean);

  const requestOrigin = req.headers.origin?.replace(/\/$/, "");

  // Prefer the actual frontend origin so local dev returns to localhost and
  // production returns to the deployed frontend, instead of always using a
  // possibly mismatched CLIENT_URL environment value.
  if (requestOrigin && allowedOrigins.includes(requestOrigin)) {
    return requestOrigin;
  }

  return configuredUrl || "";
}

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

      const clientUrl = resolveClientUrl(req);

      if (!clientUrl) {
        return res.status(500).json({
          success: false,
          message: "CLIENT_URL is missing.",
        });
      }

      const db = getDB();
      const usersCollection = db.collection("user");

      const existingUser = await usersCollection.findOne(getUserFilter(userId));

      if (!existingUser) {
        console.log("Vendor not found. User ID:", userId);

        return res.status(404).json({
          success: false,
          message: "Vendor account not found.",
        });
      }

      console.log("Creating Stripe checkout for vendor:", {
        userId,
        email: existingUser.email,
      });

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
        // Reuse the verified Stripe customer for this vendor when available.
        // Otherwise Stripe creates one from the authenticated email below.
        ...(existingUser.stripeCustomerId
          ? { customer: existingUser.stripeCustomerId }
          : { customer_email: userEmail }),
        client_reference_id: userId,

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

// Authoritative Premium status for the frontend. MongoDB is the source of
// truth. When a Checkout Session id is supplied, Stripe is contacted and the
// database is reconciled only from a verified, paid subscription belonging to
// this exact authenticated user. No client-provided Premium flag is trusted.
router.get("/subscription-status", verifySession, async (req, res) => {
  try {
    const userId = String(req.user.id);
    const sessionId =
      typeof req.query.session_id === "string" ? req.query.session_id : "";

    let verification = null;

    if (sessionId) {
      try {
        const result = await verifyCheckoutSessionForUser(
          stripe,
          userId,
          sessionId
        );

        if (
          result.verified &&
          PREMIUM_STATUSES.has(result.subscription.status)
        ) {
          await writePremiumFromSubscription(
            userId,
            result.subscription,
            result.customerId
          );

          verification = {
            verified: true,
            activated: true,
            customerEmail: result.customerEmail || null,
          };
        } else {
          verification = {
            verified: false,
            reason:
              result.reason || "The subscription is not active yet.",
            customerEmail: result.customerEmail || null,
            paymentStatus: result.paymentStatus || null,
          };
        }
      } catch (error) {
        console.error("Checkout verification error:", error.message);

        verification = {
          verified: false,
          reason: "Unable to verify this checkout session with Stripe.",
        };
      }
    }

    const user = await getDB()
      .collection("user")
      .findOne(
        getUserFilter(userId),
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
      verification,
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
