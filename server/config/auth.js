
import "dotenv/config";

import { betterAuth } from "better-auth";
import { mongodbAdapter } from "@better-auth/mongo-adapter";

import { mongoClient } from "./db.js";

// MongoDB Database
const database = mongoClient.db("pizzaHub");

// Environment Variables Validation
if (!process.env.MONGODB_URI) {
  throw new Error("MONGODB_URI is missing");
}

if (!process.env.BETTER_AUTH_SECRET) {
  throw new Error("BETTER_AUTH_SECRET is missing");
}

if (!process.env.BETTER_AUTH_URL) {
  throw new Error("BETTER_AUTH_URL is missing");
}

if (!process.env.GOOGLE_CLIENT_ID) {
  throw new Error("GOOGLE_CLIENT_ID is missing");
}

if (!process.env.GOOGLE_CLIENT_SECRET) {
  throw new Error("GOOGLE_CLIENT_SECRET is missing");
}

if (!process.env.CLIENT_URL) {
  throw new Error("CLIENT_URL is missing");
}

const isProduction = process.env.NODE_ENV === "production";

// Normalize URLs to avoid trailing-slash mismatches in origin/callback checks.
const clientURL = process.env.CLIENT_URL.replace(/\/$/, "");
const authBaseURL = process.env.BETTER_AUTH_URL.replace(/\/$/, "");

// Guard against the common deployment misconfiguration that causes Google to
// receive the frontend URL as redirect_uri. Better Auth builds the OAuth
// redirect_uri from baseURL (BETTER_AUTH_URL), which MUST be the backend URL.
if (authBaseURL === clientURL) {
  throw new Error(
    "BETTER_AUTH_URL must be the backend public URL (where Better Auth is mounted), not the frontend CLIENT_URL. " +
      "Google OAuth redirect_uri is derived from BETTER_AUTH_URL and must point to the backend (e.g. https://pizzahub-server-liard.vercel.app)."
  );
}

// Better Auth Configuration
export const auth = betterAuth({
  database: mongodbAdapter(database, {
    client: mongoClient,
  }),

  secret: process.env.BETTER_AUTH_SECRET,

  // Public backend URL where Better Auth is mounted (e.g. https://your-server.vercel.app)
  baseURL: authBaseURL,
  basePath: "/api/auth",

  // Frontend origins allowed to initiate/receive auth flows.
  trustedOrigins: [clientURL, "http://localhost:3000"],

  // On OAuth errors, send users back to the frontend (not the backend domain).
  onAPIError: {
    errorURL: `${clientURL}/login`,
  },

  emailAndPassword: {
    enabled: true,
    autoSignIn: true,
  },

  socialProviders: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
      // Ensure Google returns a refresh token when needed; safe for standard OAuth flow.
      accessType: "offline",
      prompt: "select_account consent",
    },
  },

  account: {
    accountLinking: {
      enabled: true,
      trustedProviders: ["google"],
    },
  },

  user: {
    additionalFields: {
      role: {
        type: "string",
        required: false,
        defaultValue: "customer",
        input: false,
      },

      isPremium: {
        type: "boolean",
        required: false,
        defaultValue: false,
        input: false,
      },
    },
  },

  // Required for cross-origin auth (frontend and backend on different domains).
  // Without SameSite=None + Secure in production, the OAuth state cookie is not
  // sent on the cross-site callback and Better Auth throws state_mismatch.
  advanced: {
    defaultCookieAttributes: {
      sameSite: isProduction ? "none" : "lax",
      secure: isProduction,
      httpOnly: true,
    },
  },
});
