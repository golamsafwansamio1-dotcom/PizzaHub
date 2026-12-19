
import dotenv from "dotenv";
dotenv.config();

import express from "express";
import cors from "cors";
import { toNodeHandler } from "better-auth/node";

import { connectDB } from "./config/db.js";
import { auth } from "./config/auth.js";

import menuRoutes from "./routes/menuRoutes.js";
import vendorRoutes from "./routes/vendorRoutes.js";
import adminRoutes from "./routes/adminRoutes.js";
import orderRoutes from "./routes/orderRoutes.js";
import cartRoutes from "./routes/cartRoutes.js";
import stripeRoutes from "./routes/stripeRoutes.js";
import stripeWebhookRoutes from "./routes/stripeWebhookRoutes.js";
import imageUploadRoutes from "./routes/imageUploadRoutes.js";

const app = express();

// Required on Vercel/proxies so secure cookies and protocol detection work correctly.
app.set("trust proxy", 1);

// Allowed frontend URLs (used for CORS). Keep in sync with Better Auth trustedOrigins.
const allowedOrigins = [
  "http://localhost:3000",
  process.env.CLIENT_URL?.replace(/\/$/, ""),
  "https://pizzahub-client-one-mu.vercel.app",
].filter(Boolean);

// CORS - must run before Better Auth handler so preflight and auth responses include CORS headers.
app.use(
  cors({
    origin: (origin, callback) => {
      // Allow non-browser clients (no Origin) and allowed frontend origins.
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      return callback(new Error(`Not allowed by CORS: ${origin}`));
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

// Ensure the database is ready for every request, including Better Auth and
// serverless invocations where app.listen() is never called.
app.use(async (req, res, next) => {
  try {
    await connectDB();
    next();
  } catch (error) {
    console.error("Database bootstrap failed:", error.message);

    return res.status(503).json({
      success: false,
      message: "Database is temporarily unavailable.",
    });
  }
});

// Better Auth
app.all("/api/auth/*splat", toNodeHandler(auth));

// Stripe Webhook MUST be before express.json()
app.use("/api/stripe/webhook", stripeWebhookRoutes);

// JSON Middleware
app.use(express.json());

// API Routes
app.use("/api/menu", menuRoutes);
app.use("/api/vendor", vendorRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/cart", cartRoutes);
app.use("/api/upload", imageUploadRoutes);
app.use("/api/stripe", stripeRoutes);

// Stripe test
app.get("/api/stripe/test", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Stripe routes are reachable!",
  });
});

// Home
app.get("/", (req, res) => {
  res.status(200).send("PizzaHub Server is Running!");
});

// Health Check
app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "PizzaHub API is running",
  });
});

// 404 Handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
});

// Server
const PORT = process.env.PORT || 5000;

const startServer = async () => {
  // Vercel imports this app; it must not open its own listening socket.
  if (process.env.VERCEL === "1") {
    return;
  }

  try {
    await connectDB();

    app.listen(PORT, () => {
      console.log("PizzaHub Server Started!");
      console.log(`Port: ${PORT}`);
      console.log("Allowed Origins:", allowedOrigins);
    });
  } catch (error) {
    console.error("Server startup failed:", error.message);
    process.exit(1);
  }
};

startServer();

export default app;
