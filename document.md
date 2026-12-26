<div align="center">

# BazaarBD — End-to-End Project Documentation

**Single-vendor, Bangladesh-focused MERN e-commerce platform**

Presentation, architecture, feature, workflow, security, testing, and future-roadmap document

</div>

---

## 1. Executive summary

BazaarBD is a modern, single-vendor e-commerce platform designed for the
Bangladesh market. One business owns and sells every product; it is not a
multi-vendor marketplace.

The MVP supports:

- Guest and registered-customer shopping
- Bangladesh-wide flat delivery pricing
- Cash on Delivery (COD) and SSLCommerz online payment
- Customer account, profile, addresses, wishlist, orders, and reviews
- Admin catalog, inventory, customer, coupon, order, payment, review, and
  store-management workflows
- Secure authentication, ownership checks, idempotency, stock reservation,
  payment verification, audit trails, and email notifications

The system is split into:

- A React/Vite frontend in `client/`
- An Express/Mongoose backend in `server/`
- Shared project documentation in `docs/`
- Playwright browser tests in `e2e/`
- Secret-free Postman smoke checks in `postman/`

---

## 2. Presentation narrative

A typical BazaarBD presentation can follow this story:

1. A guest visits the storefront and discovers products by category/search.
2. The guest adds a product to a local cart.
3. At checkout, the backend re-reads current prices, stock, delivery settings,
   and coupon rules.
4. The order is created atomically with stock reservation and an idempotency
   key.
5. COD orders remain unpaid until cash collection. Online orders are verified
   directly with SSLCommerz.
6. Customers can track orders, manage addresses, save favorites, and submit
   eligible reviews.
7. Admins manage the catalog, inventory, fulfillment, tracking, coupons,
   customers, and payment records.
8. Returns, refunds, and inventory restocking are audited and synchronized.

The core message is:

> BazaarBD is not a simple CRUD storefront. It is a commerce-integrity system
> where the backend is authoritative for price, stock, payment, order, and
> ownership decisions.

---

## 3. Product goals

### 3.1 Business goals

- Serve a single Bangladesh-based seller
- Support guest and registered checkout
- Provide a trustworthy, mobile-friendly shopping experience
- Keep prices and stock consistent across browser and backend
- Support COD and SSLCommerz
- Provide operational tools for fulfillment and customer support
- Preserve historical order/payment data

### 3.2 MVP scope

- Physical products only
- One seller/store
- Customer and admin roles
- Bangladesh phone format handling
- Nationwide flat delivery settings
- Integer BDT money values
- Customer cart persistence and guest localStorage cart
- One online gateway: SSLCommerz
- PDF order receipts and email notifications

### 3.3 Explicitly out of scope for the MVP

- Multi-vendor marketplace
- International shipping
- Multiple warehouses
- Product cost/profit accounting
- Real automated gateway refund execution
- Marketplace commission or seller payout
- Native mobile applications

---

## 4. Users and roles

| Role | Main capabilities |
| --- | --- |
| Guest | Browse catalog, use local guest cart, checkout, track guest order |
| Customer | Register, verify email, login, manage profile, addresses, cart, wishlist, orders, reviews |
| Admin | Manage products, categories, inventory, customers, coupons, orders, payments, reviews, settings |

### Role rules

- Public registration always creates `role=customer`.
- Admin accounts are provisioned only through trusted scripts.
- Backend authorization is authoritative.
- Frontend route guards improve UX but never replace backend checks.
- Customers can access only their own resources.

---

## 5. Technology stack

### Frontend

- React.js
- Vite
- React Router
- Tailwind CSS
- Axios
- TanStack Query
- React Hook Form
- Zod
- Sonner
- Lucide React
- Recharts

### Backend

- Node.js ES modules
- Express.js
- MongoDB and Mongoose
- JWT access tokens
- HttpOnly refresh-token cookies
- bcrypt password hashing
- express-validator
- Helmet
- CORS
- rate limiting
- cookie-parser
- Multer
- Cloudinary SDK
- Nodemailer
- PDFKit

### Testing and QA

- Node.js built-in `node:test`
- Vitest and Testing Library
- Playwright
- Fetch-based HTTP integration checks
- Postman collection/environment
- Synthetic test data and mock/sandbox payment responses

---

## 6. Repository architecture

```text
e_commerce_project/
├── client/       React/Vite storefront and admin UI
├── server/       Express/Mongoose API
├── docs/         Architecture, API, database, rules, testing
├── e2e/          Playwright browser specs
├── postman/      Secret-free API smoke collection/environment
├── README.md     Setup and quick overview
└── document.md   Presentation-ready project documentation
```

### Frontend flow

```text
Pages / Components
    -> Context / Hooks
    -> API Services
    -> Axios
    -> REST API
```

Key frontend state:

- `AuthContext` manages access-token/user state
- `CartContext` manages guest cart localStorage and customer cart integration
- TanStack Query manages server state
- React Hook Form + Zod manage form state and validation

### Backend flow

```text
Routes
    -> Middleware
    -> Controllers
    -> Services
    -> Models
```

Controllers remain thin. Business rules and data changes live in services.

---

## 7. End-to-end customer journey

### 7.1 Discovery

Customer actions:

- Browse homepage
- Browse active categories
- Search products
- Apply category, price, stock, and sort filters
- Open product details
- Select a variant
- See current stock and pricing

Backend behavior:

- Only active, non-archived products are public
- Category must be active
- Prices and stock are read from MongoDB
- Public product queries are bounded and validated

### 7.2 Guest cart

Guest cart:

- Stored in browser localStorage
- Stores product ID, variant ID, and quantity only
- Never stores trusted prices or totals

When a guest authenticates:

- Guest items are merged into the customer cart
- A client-generated merge ID makes retries safe
- Item-level failures are returned without silently clearing the guest cart

### 7.3 Customer cart

Customer cart:

- Stored in MongoDB
- One cart per customer
- One product/variant pair appears once
- Current catalog price and stock are authoritative

The frontend can display server-populated product details, but the backend
always revalidates the quantity and availability.

### 7.4 Wishlist

Customers can:

- Add a product to wishlist
- Remove a product
- Move an available product to cart

Duplicate product references are prevented.

### 7.5 Address management

Saved address fields:

- Label
- Recipient name
- Phone
- Division
- District
- Upazila
- Area
- Postal code
- Full address
- Delivery instructions
- Default status

Phone formats:

- `01XXXXXXXXX`
- `+8801XXXXXXXXX`

Stored format is normalized to `+8801XXXXXXXXX`.

### 7.6 Checkout quote

`POST /checkout/quote`:

- Re-fetches current product/variant data
- Recalculates subtotal
- Revalidates coupon eligibility
- Calculates backend delivery fee and estimate
- Returns server-generated item snapshots and pricing

Client-supplied price, discount, fee, total, stock, and payment status are
ignored.

### 7.7 Order creation

Order creation:

- Requires `Idempotency-Key`
- Uses a MongoDB transaction
- Recalculates pricing
- Atomically reserves stock
- Creates immutable order item and shipping snapshots
- Creates a pending coupon redemption if used
- Creates an order number
- Stores independent order and payment states

Guest order replay:

- Requires the original guest access token
- Requires matching normalized phone
- Returns the replay only to the original guest holder

Customer replay:

- Returns the replay only to the same customer

### 7.8 Order confirmation

After commit:

- A PDF receipt is generated from immutable snapshots
- An order confirmation email is sent
- Email failure does not roll back the order
- Idempotent replay does not send duplicate confirmations

The email/PDF clearly labels pending payment and is not proof of payment.

---

## 8. Payment flows

### 8.1 COD

COD lifecycle:

1. Order starts `paymentStatus=pending`
2. Stock is reserved
3. Delivery can proceed
4. Admin confirms COD cash collection
5. Order payment status becomes `paid`
6. Coupon redemption becomes applied

COD payment never becomes paid merely because an order was delivered.

### 8.2 SSLCommerz

SSLCommerz lifecycle:

1. Customer/guest initiates a payment attempt
2. Backend creates a transaction snapshot
3. Browser is redirected to the gateway
4. Browser redirect is not trusted
5. Success/IPN callback is verified server-to-server
6. Transaction ID, amount, and currency are matched
7. Payment status is updated idempotently

Callbacks:

- `success`
- `fail`
- `cancel`
- `ipn`

Duplicate callback processing is safe.

### 8.3 Payment safety

- Separate payment attempts are stored
- Retry creates a new attempt
- Idempotency key prevents duplicate initiation
- A second verified paid attempt is retained for reconciliation
- Mismatched amount/currency/transaction is rejected
- Guest payment status requires guest access authorization

### 8.4 Refund limitation

The current MVP stores refund records and supports a demo refund-completion
action. Real SSLCommerz refund execution is not wired.

Current refund record:

- Linked to order
- Linked to customer
- Linked to paid payment attempt
- Keeps original gateway transaction reference
- Stores real amount/currency
- Remains pending until demo completion

---

## 9. Inventory and order integrity

### 9.1 Stock model

Each product variant stores:

- `stockOnHand`
- `reservedQty`

Available stock:

```text
available = stockOnHand - reservedQty
```

### 9.2 Reservation lifecycle

1. Order creation reserves stock
2. Pending orders hold stock until expiration
3. Cancellation releases reservation exactly once
4. Expired unpaid reservations are cleaned up
5. Shipment commits the reserved sale
6. Return approval restocks inspected items

Every stock change creates an inventory movement.

### 9.3 Concurrency safety

Critical operations use:

- Conditional MongoDB updates
- Transactions where supported
- Conditional filters
- Unique indexes
- Idempotency keys
- Exactly-once movement/usage logic

### 9.4 Order status vs payment status

Order status and payment status are independent:

- `orderStatus`: fulfillment lifecycle
- `paymentStatus`: financial lifecycle

Examples:

- COD order can be delivered while payment is pending
- Online order can be paid while fulfillment is processing
- Returned order can remain paid until refund completion

---

## 10. Coupon system

Coupon rules include:

- Normalized uppercase code
- Fixed or percentage discount
- Minimum order amount
- Maximum discount cap
- Global usage limit
- Per-customer limit
- Start/expiry window
- Active/inactive/archived status

### Coupon flow

1. Public validation is a preview only
2. Checkout quote revalidates and recalculates the coupon
3. Order creation revalidates again
4. Coupon redemption and usage counters are updated atomically
5. Payment success/COD collection marks redemption applied
6. Cancellation/expiry releases pending usage exactly once

Guest per-customer limits use a keyed HMAC identity derived from normalized
phone. Raw guest phone is not stored in the redemption identity field.

---

## 11. Reviews and moderation

### Customer review eligibility

A customer can review only when:

- The order is delivered/completed
- The order belongs to the customer
- The product appears in that order
- The customer has not reviewed the product before

### Moderation

Review status:

- `pending`
- `approved`
- `rejected`

Admin moderation:

- Updates review status
- Stores private moderation note and actor
- Recomputes product rating aggregates transactionally
- Does not recompute aggregates for repeated identical decisions

Public review APIs expose only approved display fields.

---

## 12. Admin workflows

### Catalog management

Admins can:

- Create/edit/archive categories
- Create/edit/archive products
- Publish or unpublish products
- Upload product images to Cloudinary
- Manage product variants and SKU
- Preserve existing stock during product edits

### Inventory management

Admins can:

- View on-hand, reserved, and available stock
- Adjust stock with a reason
- Set stock to zero directly
- View inventory movement history

Reserved stock cannot be removed.

### Order management

Admins can:

- Search/filter orders
- View order details
- Move order status through the server-side state machine
- Add tracking
- Confirm COD collection
- Review return requests
- Approve/reject returns
- Complete demo refund records

### Customer management

Admins can:

- Search customers
- View customer details and order history
- Block/unblock customers
- Edit customer identity fields
- Delete customer accounts where supported

The public UI does not offer customer creation; customer accounts come through
public registration or trusted provisioning flows.

### Coupon management

Admins can:

- Create/edit/archive coupons
- Configure usage limits and validity
- View usage count

### Dashboard

Dashboard data includes:

- Gross order value
- Collected revenue
- Pending COD
- Returned item quantity
- Net collected revenue
- Top products
- Recent orders
- Low-stock variants

Revenue fields are not profit metrics because product cost data is not stored.

---

## 13. Authentication and account security

### Registration

- Email required
- Phone optional
- Public role always customer
- Verification code emailed
- Account created before verification
- No session until verification succeeds

### Login

Accepts:

- Email
- Bangladesh mobile number

### Access and refresh tokens

- Access token short-lived and kept in memory
- Refresh token HttpOnly cookie
- Database stores only refresh-token hash
- Refresh rotation and reuse detection
- Refresh family can be revoked

### Password reset

- Generic response hides account existence
- OTP is hashed and short-lived
- At most five incorrect attempts
- Reset authorization is single-use
- Successful reset revokes refresh sessions

### Security middleware

- Helmet
- Exact-origin CORS allowlist
- Rate limiting
- CSRF/trusted-origin checks for applicable cookie-auth requests
- Input validation
- Stable API error responses
- Secret redaction in logs

---

## 14. Data model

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

### Embedding vs referencing

Embedded:

- User addresses
- Product images and variants
- Cart items
- Immutable order snapshots

Referenced:

- Payments
- Reviews
- Inventory movements
- Refresh sessions
- Independently managed records

### Important indexes

- Unique user email and phone
- Unique category slug
- Unique product slug
- Unique variant SKU
- Unique order number/idempotency key
- Unique user/cart pair
- Unique product/user review pair
- Unique coupon/order redemption
- Unique payment idempotency/transaction keys
- Unique refund reference

---

## 15. API structure

Base URL:

```text
/api/v1
```

### Public APIs

- Health/readiness
- Categories
- Products
- Registration/login/refresh/logout
- Email verification
- Forgot/reset password
- Checkout quote
- Order creation
- Guest order lookup
- Coupon preview
- SSLCommerz callbacks

### Customer APIs

- Profile and password
- Cart and merge
- Wishlist
- Addresses
- Orders
- Reviews
- Payment initiation/retry/status

### Admin APIs

- Dashboard
- Categories
- Products
- Customers
- Inventory
- Orders
- Payments/refunds
- Coupons
- Reviews
- Store settings
- Cloudinary uploads

### Response format

Success:

```json
{
  "success": true,
  "message": "Human-readable message",
  "data": {}
}
```

Error:

```json
{
  "success": false,
  "message": "Human-readable message",
  "code": "ERROR_CODE",
  "errors": []
}
```

---

## 16. Frontend experience

### Public storefront

- Modern responsive navbar
- Desktop/mobile navigation
- Category navigation
- Product search suggestions
- Product cards
- Product detail/variant selection
- Cart/wishlist interactions

### Customer account

The six account pages use a consistent shared layout:

- My profile
- Privacy & security
- Orders
- Addresses
- My reviews
- Wishlist

Common elements:

- Dark emerald account hero
- Shared account navigation
- Consistent max-width and spacing
- Rounded cards and modern shadows
- Responsive mobile behavior

### Authentication pages

- Login
- Registration
- Email verification
- Forgot/reset password

### Payment pages

- Payment success
- Payment pending
- Payment failed
- Generic payment result

Each payment page uses a consistent status-card hierarchy.

---

## 17. Email and notification system

Email templates exist for:

- Email verification code
- Password reset OTP
- Order confirmation receipt
- Completed order receipt
- Order status updates

Email HTML uses:

- Responsive table-based layout
- Dark emerald branded header
- Clear preheader
- Structured status cards
- Safe HTML escaping
- Consistent footer

Text fallback is also sent.

---

## 18. Testing strategy

### Backend tests

Node.js built-in `node:test`:

- Auth/roles
- Validation
- Catalog/category
- Cart/wishlist
- Checkout/stock
- Payment/idempotency
- Coupon limits
- Review moderation
- Admin authorization
- Security middleware
- Upload restrictions
- Email templates

### Frontend tests

Vitest + Testing Library:

- Component behavior
- Form validation
- Auth state
- Cart/wishlist
- Checkout
- Payment pages
- Account pages
- Admin pages

### Browser E2E

Playwright:

- Public storefront smoke
- Guest COD checkout
- Customer online sandbox checkout
- Admin product creation/upload
- Admin fulfillment/tracking
- Customer tracking/review
- Coupon checkout usage

The six commerce journeys are environment-dependent and require:

- `E2E_TEST_ONLY=1`
- Synthetic isolated backend/database
- Synthetic customer/admin accounts
- Synthetic product/cart/order fixtures
- Sandbox payment configuration

### Postman

The Postman collection is secret-free and designed for repeatable smoke checks:

- Health
- Public catalog
- Synthetic product detail
- Invalid guest quote
- Guest admin denial
- Operator-shaped query rejection

### Current test limitation

Service-level tests use model doubles. They do not prove real MongoDB
cross-process concurrency, transaction behavior, or unique-index races.

Before release:

- Run against a dedicated disposable MongoDB database
- Verify concurrent stock/coupon operations
- Verify index behavior
- Verify cleanup and exactly-once releases

---

## 19. Security model

### Authentication and authorization

- JWT access token
- Hashed refresh session
- Role checks
- Resource ownership checks
- Admin trusted provisioning

### Input and data safety

- express-validator on routes
- Zod on frontend forms
- MongoDB operator-shaped input rejected
- HTML/script payloads escaped
- File MIME/extension/signature checks
- Public IDs restricted to managed Cloudinary folder

### Browser security

- Helmet
- Exact CORS allowlist
- Credentials support
- CSRF/trusted-origin checks for cookie-auth state changes
- Rate limiting

### Secret protection

- SMTP credentials server-only
- Gateway credentials server-only
- No frontend `VITE_` secrets
- Passwords hashed
- Refresh tokens hashed
- Guest order token stored only as hash
- Logs do not expose credentials or sensitive request bodies

### Commerce integrity

- Never trust frontend prices or totals
- Never trust browser payment status
- Verify gateway callbacks server-to-server
- Match transaction ID, amount, currency
- Use idempotency for order/payment operations
- Preserve historical financial records

---

## 20. Known current limitations

The following are intentional MVP limitations or deferred integrations:

- Real SSLCommerz refund execution is not wired
- Demo refund completion only marks a stored refund record completed
- No real MongoDB concurrency integration suite yet
- No CI workflow exists yet
- E2E commerce journeys require isolated synthetic fixtures
- No multi-vendor support
- No international shipping
- No warehouse/multi-location stock
- No cost/profit reporting
- No real-time WebSocket notifications
- No mobile app

---

## 21. Future roadmap

### Phase 12 — Production hardening

- Real MongoDB integration test database
- Cross-process stock/coupon concurrency tests
- Unique-index race tests
- Transaction rollback tests
- CI workflow for backend/client/E2E
- Environment-specific fixture setup

### Phase 13 — Payment completion

- Real SSLCommerz refund API integration
- Refund callback/status reconciliation
- Refund audit UI
- Automated refund failure/retry handling

### Phase 14 — Operational excellence

- Centralized structured logging
- Monitoring and alerting
- Health/readiness dashboards
- Error tracking
- Backup/restore procedure
- Deployment runbook

### Phase 15 — Growth features

- Product recommendations
- Wishlist-based marketing
- Coupon campaigns
- Email/SMS notifications
- Advanced analytics
- Customer support ticketing
- Loyalty/reward points
- Multi-language support
- Improved search ranking

### Phase 16 — Scale

- Read replicas or reporting database
- Redis cache/session infrastructure
- Job queue for email/PDF/payment reconciliation
- CDN and image optimization
- Distributed rate limiting
- Search engine integration
- Horizontal API scaling

---

## 22. Deployment architecture

Recommended deployment:

```text
React/Vite frontend
    -> CDN / static hosting

Express API
    -> Container / Node host
    -> MongoDB replica set
    -> Cloudinary
    -> SMTP
    -> SSLCommerz
```

Production requirements:

- Exact CORS origin allowlist
- Secure cookie settings
- HTTPS-only deployment
- MongoDB replica set
- Secret manager/environment injection
- Backups
- Health/readiness probes
- Graceful shutdown
- Log retention

---

## 23. Presentation demo checklist

### Guest demo

1. Open homepage
2. Browse category
3. Open product
4. Add guest cart item
5. Checkout
6. Enter guest address
7. Choose COD
8. Place order
9. Show order confirmation
10. Show guest order lookup

### Customer demo

1. Register and verify email
2. Login
3. Add customer cart item
4. Save address
5. Apply coupon
6. Place COD or sandbox online order
7. Open order history
8. Track order
9. Submit eligible review

### Admin demo

1. Login as admin
2. Create/publish product
3. Upload image
4. Adjust inventory
5. View order
6. Update status
7. Add tracking
8. Confirm COD collection
9. Moderate review
10. View dashboard and payment records

---

## 24. Suggested slide structure

1. Project title and problem statement
2. Single-vendor Bangladesh market focus
3. User roles
4. Customer journey
5. Admin journey
6. Feature matrix
7. Frontend architecture
8. Backend architecture
9. Database model
10. Checkout/stock transaction
11. Payment verification
12. Security controls
13. Testing strategy
14. Current limitations
15. Future roadmap
16. Demo flow
17. Closing summary

---

## 25. Final project statement

BazaarBD is designed as a trustworthy commerce platform rather than a
presentation-only storefront. It combines a modern React experience with
server-authoritative commerce rules, atomic inventory operations, idempotent
order/payment flows, secure authentication, and auditable admin operations.

The MVP is suitable for a controlled Bangladesh market launch with synthetic
or sandbox testing. Production readiness requires real database integration,
real payment refund handling, CI/CD, monitoring, backup, and deployment
hardening.