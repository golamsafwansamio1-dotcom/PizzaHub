# PizzaHub

PizzaHub is a full-stack food ordering platform where customers browse a pizza menu, build a cart, and place orders; vendors manage their own menu items and fulfill orders; and admins moderate menu submissions and manage order status.

The repository contains two applications:

- **`client/`** — a Next.js frontend (App Router) with role-based pages for customers, vendors, and admins.
- **`server/`** — an Express REST API backed by MongoDB, Better Auth, Stripe, and ImgBB.

---

## Features

### Customers
- Browse the approved menu with search by name/description, category and location filters, and price sorting.
- Add items to a cart, adjust quantities (1–20), remove items, or clear the cart.
- Check out with a delivery address; the backend re-validates every menu item before creating an order.
- View personal order history with order, payment, and per-item statuses.
- Prices are displayed in Bangladeshi Taka (৳).

### Vendors
- Create, edit, and delete their own menu items; all new or edited items return to `pending` for admin review.
- Toggle item availability.
- Upload menu images through the API (proxied to ImgBB; images only, max 5 MB).
- View orders containing their items and update the status of individual items.
- Optional premium subscription (USD 4.99/month via Stripe Checkout): free vendors are limited to 3 active menu items, premium vendors are unlimited.

### Admins
- Review pending menu submissions and approve or reject them (a rejection reason is required).
- View all customer orders and update overall order status (`pending`, `preparing`, `ready`, `delivered`, `cancelled`).

### Authentication
- Email/password sign-up and sign-in, plus Google OAuth, powered by Better Auth.
- Session-based authentication using HTTP-only cookies sent cross-origin (`credentials: "include"`).
- Roles (`customer`, `vendor`, `admin`) and premium status are stored on the user record and enforced by the server on protected routes.

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| Frontend | Next.js 16 (App Router, Turbopack), React 19, Tailwind CSS v4, React Compiler, Better Auth React client |
| Backend | Node.js (ESM), Express 5, Better Auth with MongoDB adapter, Multer |
| Database | MongoDB (native driver), database name `pizzaHub` |
| Payments | Stripe Checkout Sessions + webhook verification |
| Image hosting | ImgBB API |
| Tooling | npm, ESLint, Nodemon, PostCSS, Vercel deployment metadata |

The frontend and backend are separate applications and communicate over HTTP. All frontend pages are client components using local React state and `fetch`; session state comes from the Better Auth client.

---

## Project Structure

```text
PizzaHub/
├── client/
│   ├── src/
│   │   ├── app/
│   │   │   ├── page.js                     # Storefront / menu
│   │   │   ├── login/, register/, logout/  # Authentication pages
│   │   │   ├── cart/, checkout/            # Cart and order placement
│   │   │   ├── my-orders/                  # Customer order history
│   │   │   ├── admin/dashboard/             # Menu moderation
│   │   │   ├── admin/orders/               # All-orders overview
│   │   │   ├── vendor/dashboard/            # Vendor menu + premium
│   │   │   ├── vendor/orders/               # Vendor order fulfillment
│   │   │   └── vendor/premium/success/      # Stripe return page
│   │   └── lib/auth-client.js               # Shared Better Auth client
│   ├── package.json
│   └── next.config.mjs
└── server/
    ├── server.js                            # Express app entry point
    ├── config/
    │   ├── db.js                            # MongoDB connection helper
    │   └── auth.js                          # Better Auth configuration
    ├── middleware/authMiddleware.js         # Session and role guards
    ├── routes/
    │   ├── menuRoutes.js                    # Public menu listing
    │   ├── vendorRoutes.js                  # Vendor menu management
    │   ├── adminRoutes.js                   # Moderation + order status
    │   ├── orderRoutes.js                   # Orders and item statuses
    │   ├── cartRoutes.js                    # Cart operations
    │   ├── imageUploadRoutes.js             # ImgBB upload proxy
    │   ├── stripeRoutes.js                  # Vendor premium checkout
    │   └── stripeWebhookRoutes.js           # Subscription sync
    └── package.json
```

MongoDB collections used by the application: `user` (Better Auth), `menuItems`, `orders`, and `carts`.

---

## Getting Started

### Prerequisites

- Node.js and npm
- A MongoDB database
- Google OAuth credentials (for Google sign-in)
- A Stripe account (for vendor premium) and an ImgBB API key (for image uploads)

### 1. Install dependencies

```bash
cd server
npm install

cd ../client
npm install
```

### 2. Configure environment variables

Create `server/.env` and `client/.env.local` locally. These files are gitignored and must never be committed.

**Server (`server/.env`)**

| Variable | Purpose |
| --- | --- |
| `PORT` | Port the API listens on (defaults to `5000`) |
| `CLIENT_URL` | Frontend origin used for CORS, OAuth redirects, and Stripe return URLs |
| `MONGODB_URI` | MongoDB connection string |
| `BETTER_AUTH_SECRET` | Secret used by Better Auth |
| `BETTER_AUTH_URL` | Backend base URL for Better Auth (must differ from `CLIENT_URL`) |
| `GOOGLE_CLIENT_ID` | Google OAuth client ID |
| `GOOGLE_CLIENT_SECRET` | Google OAuth client secret |
| `STRIPE_SECRET_KEY` | Stripe API secret key |
| `STRIPE_WEBHOOK_SECRET` | Stripe webhook signing secret |
| `IMGBB_API_KEY` | ImgBB upload API key |
| `NODE_ENV` | Controls production cookie/security behavior |

**Client (`client/.env.local`)**

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_SERVER_URL` | Base URL of the backend API |

### 3. Run locally

```bash
# Terminal 1 - API (http://localhost:5000)
cd server
npm run dev

# Terminal 2 - Frontend (http://localhost:3000)
cd client
npm run dev
```

The server connects to MongoDB and verifies the connection before accepting requests.

---

## API Overview

All endpoints are prefixed with the server base URL.

| Area | Endpoints |
| --- | --- |
| Auth | `/api/auth/*` — Better Auth handlers (email/password, Google OAuth, sessions) |
| Health | `GET /`, `GET /api/health`, `GET /api/stripe/test` |
| Menu | `GET /api/menu`, `GET /api/menu/:id` |
| Vendor | `GET /api/vendor/my-menu`, `POST /api/vendor/menu`, `PATCH|DELETE /api/vendor/menu/:id`, `PATCH /api/vendor/menu/:id/availability` |
| Admin | `GET /api/admin/pending-menu`, `PATCH /api/admin/approve-menu/:id`, `PATCH /api/admin/reject-menu/:id`, `GET /api/admin/all-orders`, `PATCH /api/admin/update-order-status/:id` |
| Orders | `POST /api/orders`, `GET /api/orders/my-orders`, `GET /api/orders/vendor-orders`, `PATCH /api/orders/vendor-orders/:orderId/items/:menuItemId/status` |
| Cart | `GET|POST|DELETE /api/cart`, `PATCH|DELETE /api/cart/:menuItemId` |
| Upload | `POST /api/upload/image` |
| Stripe | `POST /api/stripe/create-checkout-session`, `POST /api/stripe/webhook` |

Protected routes validate the Better Auth session and required role on the server. The Stripe webhook is signature-verified and mounted before JSON body parsing so the raw body is available.

---

## Available Scripts

**Client (`client/`)**

| Script | Command | Description |
| --- | --- | --- |
| `dev` | `next dev` | Start the development server |
| `build` | `next build` | Create a production build |
| `start` | `next start` | Serve the production build |
| `lint` | `eslint` | Run ESLint |

**Server (`server/`)**

| Script | Command | Description |
| --- | --- | --- |
| `dev` | `nodemon server.js` | Start the API with auto-reload |
| `start` | `node server.js` | Start the API |

---

## Security Notes

- No credentials or secret environment values are included in this repository. `.env`, `.env.*`, deployment env files, `node_modules`, `.next`, `.vercel`, and build outputs are ignored by Git.
- Keep `MONGODB_URI`, OAuth secrets, Stripe keys, webhook secrets, and the Better Auth secret in environment variables only.
- The frontend only exposes `NEXT_PUBLIC_SERVER_URL`; all privileged keys remain server-side.
