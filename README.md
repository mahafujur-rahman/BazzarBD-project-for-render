# BazaarBD — Bangladesh E-commerce Platform

<div align="center">

**A secure, single-vendor MERN e-commerce platform built for Bangladesh**

Guest checkout · Customer accounts · COD & SSLCommerz · Admin operations ·
Inventory integrity · Order tracking · Reviews · Coupons

</div>

---

## Overview

BazaarBD is a full-stack, single-vendor e-commerce platform for the Bangladesh
market. One business owns and sells all products; this project is not a
multi-vendor marketplace.

The platform supports guest and registered-customer shopping, Bangladesh-wide
flat delivery pricing, COD and SSLCommerz payments, customer account
management, order tracking, reviews, coupon redemption, inventory control,
and an admin operations dashboard.

The backend is authoritative for price, discount, delivery fee, stock,
payment status, ownership, and order integrity.

> For a detailed presentation-ready project document, see
> [document.md](document.md).

---

## Key features

### Storefront

- Responsive React/Vite storefront
- Category browsing and product search
- Product detail pages with variants
- Guest localStorage cart
- Customer MongoDB cart
- Guest/customer checkout
- Coupon preview and server-authoritative application
- COD and SSLCommerz payment options
- Guest and customer order tracking
- Wishlist and customer reviews

### Customer account

- Registration with email verification
- Login by email or Bangladesh mobile number
- Short-lived access token in memory
- HttpOnly refresh-token cookie
- Profile and avatar management
- Saved addresses
- Password change and password reset
- Order history and review history
- Privacy/security settings

### Admin operations

- Dashboard KPIs and overview
- Category CRUD and hierarchy
- Product CRUD and publication
- Cloudinary product image upload
- Inventory adjustment and movement history
- Customer search, edit, block/unblock, and delete
- Order status and tracking management
- COD collection confirmation
- Coupon management
- Review moderation
- Payment and refund records
- Store settings, delivery pricing, and enabled payment methods

### Commerce integrity

- Immutable order item and shipping snapshots
- Idempotent order creation
- Atomic stock reservation and release
- MongoDB transaction support
- Coupon usage limits and concurrent redemption protection
- Separate order status and payment status
- Server-to-server SSLCommerz verification
- Idempotent callback/IPN handling
- Exact transaction, amount, and currency matching
- Historical order/payment preservation

---

## Technology stack

### Frontend

| Technology | Purpose |
| --- | --- |
| React 19 | UI components |
| Vite | Development/build tooling |
| React Router | Frontend routing |
| Tailwind CSS | Styling |
| Axios | HTTP requests |
| TanStack Query | Server state |
| React Hook Form | Form state |
| Zod | Form validation |
| Sonner | Notifications |
| Lucide React | Icons |
| Recharts | Admin charts |

### Backend

| Technology | Purpose |
| --- | --- |
| Node.js ES modules | Runtime |
| Express.js | REST API |
| MongoDB / Mongoose | Database and schemas |
| JWT | Access authentication |
| bcryptjs | Password hashing |
| express-validator | Request validation |
| Helmet / CORS / rate limiting | HTTP security |
| cookie-parser | Refresh cookie handling |
| Multer / Cloudinary | Product image upload |
| Nodemailer | Transactional email |
| PDFKit | Order receipt PDF |

### Testing

| Tool | Purpose |
| --- | --- |
| Node.js `node:test` | Backend unit/service/API checks |
| Vitest + Testing Library | Frontend component tests |
| Playwright | Browser E2E tests |
| Postman collection | Repeatable secret-free API smoke checks |

---

## Architecture

### Monorepo structure

```text
e_commerce_project/
├── client/          React/Vite storefront and admin UI
├── server/          Express/Mongoose REST API
├── docs/            Architecture, API, database, rules, testing
├── e2e/             Playwright browser specifications
├── postman/         Secret-free API smoke collection/environment
├── document.md      Detailed presentation-ready project document
└── README.md        GitHub project overview
```

### Frontend flow

```text
Pages / Components
    -> Context / Hooks
    -> API Services
    -> Axios
    -> REST API
```

### Backend flow

```text
Routes
    -> Middleware
    -> Controllers
    -> Services
    -> Mongoose Models
```

Controllers remain thin. Business rules and data mutations live in services.

---

## Core commerce workflows

### Guest checkout

1. Guest cart is stored in localStorage.
2. Checkout quote re-reads current product/variant data.
3. Backend recalculates subtotal, coupon, delivery fee, and estimate.
4. Order creation uses an idempotency key.
5. Stock is reserved atomically.
6. A guest access token is returned once for order lookup.
7. COD starts pending; online payment requires gateway verification.

### Customer checkout

1. Customer cart is stored in MongoDB.
2. Customer address/profile data is validated.
3. Checkout quote uses server-authoritative pricing.
4. Order creation reserves stock and coupon usage.
5. Payment method is selected from enabled Store Settings.
6. Order confirmation email/PDF is sent after commit.

### Payment lifecycle

```text
Pending
  -> Paid (verified SSLCommerz or audited COD collection)
  -> Refunded (demo/manual completion in current MVP)
```

Browser redirect is never accepted as proof of payment. The backend verifies
the gateway result and matches transaction ID, amount, and currency.

### Inventory lifecycle

```text
Reserved -> Committed (shipment)
         -> Released (cancellation/expiry)

Returned/inspected item -> Restocked
```

Every stock change creates an inventory movement.

---

## Security model

- Public registration always creates `role=customer`
- Admin provisioning is trusted-script-only
- Backend authorization is authoritative
- Access JWT stays in memory
- Refresh token is HttpOnly and stored only as a hash
- Refresh rotation detects token-family reuse
- CSRF/trusted-origin checks protect applicable cookie-auth requests
- Exact-origin CORS allowlist
- Helmet and rate limiting
- Customer resource ownership checks
- Passwords are hashed
- Guest order tokens are stored only as hashes
- SMTP and gateway secrets remain server-side
- HTML/script payloads are escaped
- MongoDB operator-shaped input is rejected
- Product upload MIME, extension, size, and signature restrictions
- Historical order/payment records are preserved

---

## Database model

Core collections:

- `users`
- `categories`
- `products`
- `carts`
- `wishlists`
- `orders`
- `payments`
- `coupons`
- `couponRedemptions`
- `reviews`
- `inventoryMovements`
- `refreshSessions`
- `passwordResetTokens`
- `emailVerificationTokens`
- `storeSettings`

Important design rules:

- Embed bounded related data such as addresses, variants, cart items, and order
  snapshots.
- Reference independently managed records such as payments, reviews,
  inventory movements, and sessions.
- Use unique indexes for identity, SKU, order, cart, coupon, payment, and
  review constraints.
- Store monetary values as integer BDT units.

---

## API overview

Base URL:

```text
/api/v1
```

### Public

- `/health`, `/readiness`
- `/categories`, `/products`
- `/auth/register`, `/auth/login`, `/auth/refresh`
- `/auth/forgot-password`, `/auth/reset-password`
- `/auth/verify-email`
- `/checkout/quote`, `/orders`
- `/orders/guest/lookup`
- `/coupons/validate`
- SSLCommerz success/fail/cancel/IPN callbacks

### Customer

- `/auth/me`, `/auth/change-password`
- `/cart`, `/cart/merge`
- `/wishlist`
- `/addresses`
- `/orders/my-orders`, `/orders/:id`
- `/reviews`, `/users/me/reviews`
- `/payments/initiate`, `/payments/:id/retry`, `/payments/:id/status`

### Admin

- `/admin/dashboard`
- `/admin/categories`
- `/admin/products`
- `/admin/customers`
- `/admin/inventory`
- `/admin/orders`
- `/admin/payments`
- `/admin/coupons`
- `/admin/reviews`
- `/admin/settings`
- `/admin/uploads/product-images`

For the full API contract, see [docs/API_CONTRACT.md](docs/API_CONTRACT.md).

---

## Requirements

- Node.js 20.19+ or 22.12+
- npm 10 or newer
- Docker Desktop (recommended for local MongoDB) or another MongoDB replica set

Email, Cloudinary, and SSLCommerz credentials are optional for starting the
local app. They are needed only for the related integrations. Local image
uploads use the ignored `server/uploads` folder when Cloudinary is not
configured; production deployments should use Cloudinary or persistent object
storage.

---

## Local setup

### 1. Install dependencies

```powershell
npm ci
```

### 2. Create local environment files and secrets

```powershell
npm run setup
```

This creates `server/.env` and `client/.env` only when they do not exist. It
generates local JWT and coupon secrets and preserves existing environment
files. The local frontend API URL is `http://localhost:5000/api/v1`.
Production builds use `client/.env.production` or a deployment-provided
`VITE_API_BASE_URL`.

### 3. Start local MongoDB

With Docker Desktop running:

```powershell
npm run db:up
```

This starts a single-node MongoDB replica set on `127.0.0.1:27017`, which
supports checkout transactions. Alternatively, set `MONGODB_URI` in
`server/.env` to a hosted MongoDB replica-set URI.

### 4. Start frontend and backend

```powershell
npm run dev
```

Open `http://localhost:5173`. The API runs at `http://localhost:5000/api/v1`;
check `http://localhost:5000/api/v1/readiness` to confirm MongoDB is
connected. Run `npm run db:down` to stop the local database container.

### Optional integrations

Set integration credentials only in `server/.env`:

- **Email:** Resend transactional email uses its HTTPS API. Set
  `RESEND_API_KEY` and `RESEND_FROM` in the server environment; verify the
  sending domain in Resend before sending production email. For local testing,
  `onboarding@resend.dev` can send only to the Resend account's own email.
- **Images:** Cloudinary credentials enable cloud uploads. Without them,
  development uploads are served from `http://localhost:5000/uploads`.
- **Payments:** SSLCommerz sandbox credentials enable online-payment testing;
  COD works without gateway credentials.

The admin account can be created interactively after the database starts:

```powershell
npm run create:admin --workspace server
```

## Deployment configuration

The repository-root `render.yaml` deploys the backend as a Render Node web
service. It runs `npm ci` at the monorepo root, starts the server workspace,
uses `/api/v1/health` for Render's health check, and lets Render generate the
JWT and coupon identity secrets. It does not create a MongoDB service; provide
a MongoDB Atlas replica-set connection string because checkout uses MongoDB
transactions.

When Render prompts for Blueprint values, set `MONGODB_URI` to the Atlas URI,
`CLIENT_URL` and `CORS_ORIGINS` to the deployed frontend origin (for example,
`https://your-store.onrender.com`), and set `RESEND_API_KEY` and
`RESEND_FROM` to the Resend credentials and a sender on a verified domain.
`SERVER_URL` uses Render's `RENDER_EXTERNAL_URL` automatically, so payment
callback URLs point to the deployed API. Production cookies use Secure and
SameSite=None so the API can work with a separately hosted frontend; keep the
exact frontend origin in `CORS_ORIGINS`.

After the first deploy, add `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and
`CLOUDINARY_API_SECRET` in Render for persistent product image uploads. The
local filesystem on Render is ephemeral. Add `SSLCOMMERZ_STORE_ID` and
`SSLCOMMERZ_STORE_PASSWORD` only if enabling online payments, and set
`SSLCOMMERZ_SANDBOX` to `false` only for live credentials. Create the first
admin with the trusted admin provisioning script against the production
database; do not run demo seeding on production.

For a separately hosted frontend, set `VITE_API_BASE_URL` to the deployed
backend's full `/api/v1` URL.

The backend sends transactional email through Resend's HTTPS API, which works
from Render Free without SMTP ports. Set `RESEND_API_KEY` and `RESEND_FROM`
environment variables on Render. `RESEND_FROM` uses the format
`BazaarBD <no-reply@your-verified-domain.com>`.
Render's local filesystem is also ephemeral;
configure Cloudinary for product and avatar uploads in production.

---

## Available commands

```powershell
npm run setup
npm run db:up
npm run dev
npm run build
npm run lint
npm test
npm run check
npm run test:e2e
npm run db:down
npm start
```

Workspace-specific commands:

```powershell
npm run test --workspace client
npm run test --workspace server
npm run lint --workspace client
npm run lint --workspace server
```

---

## Testing

### Backend

```powershell
npm test
```

Backend tests use Node.js `node:test` and service-level model doubles.

### Frontend

```powershell
npm run test --workspace client
```

Frontend tests use Vitest and Testing Library.

### Browser E2E

```powershell
npm run test:e2e
```

The six commerce journeys require isolated synthetic fixtures and
`E2E_TEST_ONLY=1`. Never run them against production or real customer data.

### Postman

Import:

- `postman/ecommerce.postman_collection.json`
- `postman/ecommerce.postman_environment.json`

The environment contains no credentials or secrets.

---

## Test coverage

Existing tests cover:

- Authentication, refresh, roles, password reset
- Catalog/category and product validation
- Search/filter/sort
- Upload restrictions
- Cart, merge, and wishlist
- Checkout pricing and stock reservation
- Order idempotency and ownership
- Payment initiation, callback/IPN, mismatch, retry, COD collection
- Coupon limits and concurrency
- Review eligibility/moderation
- Admin authorization
- CORS, CSRF, rate limiting
- Secret leakage and unsafe input handling

Current limitation:

- Service-level tests do not prove real MongoDB cross-process concurrency,
  transaction behavior, or unique-index races.
- A dedicated disposable MongoDB integration environment is required before
  release.

---

## Current MVP limitations

- Real SSLCommerz refund execution is not wired
- Demo refund completion only updates stored refund/order state
- No real MongoDB concurrency integration suite yet
- No CI workflow yet
- E2E commerce journeys require synthetic fixtures
- No multi-vendor support
- No international shipping
- No warehouse/multi-location stock
- No cost/profit reporting
- No native mobile app

---

## Future roadmap

### Production hardening

- Real MongoDB integration test database
- Cross-process stock/coupon concurrency tests
- Unique-index race tests
- CI/CD workflow
- Monitoring and alerting
- Backup/restore and deployment runbook

### Payment completion

- Real SSLCommerz refund API integration
- Refund callback reconciliation
- Refund failure/retry handling
- Refund audit UI

### Growth

- Product recommendations
- Coupon campaigns
- Email/SMS notifications
- Advanced analytics
- Loyalty/rewards
- Customer support ticketing
- Multi-language support

### Scale

- Redis caching/session infrastructure
- Job queue for email/PDF/payment reconciliation
- CDN/image optimization
- Distributed rate limiting
- Search engine integration
- Horizontal API scaling

---

## Documentation

- [Detailed end-to-end project document](document.md)
- [Architecture](docs/ARCHITECTURE.md)
- [API contract](docs/API_CONTRACT.md)
- [Database schema](docs/DATABASE_SCHEMA.md)
- [Business rules](docs/BUSINESS_RULES.md)
- [Payment flow](docs/PAYMENT_FLOW.md)
- [Testing strategy](docs/TESTING_STRATEGY.md)
- [QA report](docs/QA_REPORT.md)

