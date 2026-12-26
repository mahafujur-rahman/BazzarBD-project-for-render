# API Contract

Base URL: `/api/v1`

## Public

- `GET /` - backend service status and health endpoint link
- `GET /health`
- `GET /categories`
- `GET /categories/:slug`
- `GET /products`
- `GET /products/featured`
- `GET /products/:slug`
- `GET /products/id/:id`
- `POST /auth/register` requires an email address; phone remains optional.
  Registration creates an unverified customer without signing them in and
  returns `verificationEmailSent` and `resendAfterSeconds`.
- `POST /auth/login`
- `POST /auth/refresh`
- `POST /auth/logout`
- `POST /auth/forgot-password` - accepts `{email}` and returns the same
  generic response whether or not an account exists
- `POST /auth/resend-password-reset-otp` - accepts `{email}` and enforces a
  120-second per-account resend cooldown
- `POST /auth/verify-password-reset-otp` - accepts `{email, code}`; a valid
  6-digit code returns a short-lived, single-use reset authorization
- `POST /auth/reset-password` - accepts
  `{resetAuthorization, newPassword}` and invalidates the authorization after
  a successful password update
- `POST /auth/verify-email` - accepts `{email, code}` with a 6-digit code;
  verification codes expire after 2 minutes and can be used once. Success
  signs in the customer and returns access-token/user data.
- `POST /auth/resend-email-verification` - accepts email, returns a generic
  response with `resendAfterSeconds`, and enforces a 2-minute resend cooldown
- `POST /checkout/quote`
- `POST /orders`
- `POST /orders/guest/lookup`
- `GET /products/:productId/reviews`
- `POST /coupons/validate`
- `POST /payments/sslcommerz/success`
- `POST /payments/sslcommerz/fail`
- `POST /payments/sslcommerz/cancel`
- `POST /payments/sslcommerz/ipn`

## Customer

- `GET /auth/me`
- `PATCH /auth/me`
- `POST /auth/me/email-verification/resend` - resends to the signed-in
  customer's current email; requires a bearer access token
- `PATCH /auth/change-password`
- `GET /cart`
- `POST /cart/items`
- `PATCH /cart/items/:itemId`
- `DELETE /cart/items/:itemId`
- `DELETE /cart`
- `POST /cart/merge`
- `GET /wishlist`
- `POST /wishlist/items`
- `DELETE /wishlist/items/:productId`
- `GET /addresses`
- `POST /addresses`
- `PATCH /addresses/:id`
- `DELETE /addresses/:id`
- `GET /orders/my-orders`
- `GET /orders/:id`
- `POST /orders/:id/cancel` - with `{ "action": "cancel" }` cancels an
  eligible unpaid order. `{ "action": "return", "reason": "..." }` submits a
  return request for a paid delivered/completed order and is idempotent.
- `POST /reviews`
- `GET /users/me/reviews`

## Payment

Customer or guest authorization is required for initiate, retry and status.

- `POST /payments/initiate` - body `{orderId, gateway}`; requires
  `Idempotency-Key`; guest orders also require `guestAccessToken` in the body
  or `X-Guest-Access-Token`. SSLCommerz orders require a valid customer email
  as part of the customer snapshot.
- `POST /payments/:id/retry` - requires `Idempotency-Key`; requires the same
  owner or guest-order authorization and an active stock reservation
- `GET /payments/:id/status` - guest callers provide
  `X-Guest-Access-Token`

`gateway` is `sslcommerz` or `cod`. SSLCommerz initiation returns only
`attemptId`, `transactionId`, `gateway`, status, amount/currency, and
`redirectUrl`. Browser callbacks are not trusted as proof of payment.
SSLCommerz listeners are `POST /payments/sslcommerz/success`, `/fail`,
`/cancel`, and `/ipn`. These provider callbacks do not use customer JWT; the
success and IPN paths validate the `val_id` server-to-server and match
`tran_id`, amount and currency against the internal attempt. Callback bodies
use SSLCommerz form fields and are rate limited. A duplicate successful charge
on a separate attempt is retained as `manual_review` for
`POST /admin/payments/:id/reconcile`.

## Admin

All admin routes require role `admin`.

- `GET /admin/dashboard`
- `GET /admin/dashboard/overview` - date-filtered KPI, top-products,
  recent-orders and low-stock aggregation
- `GET /admin/orders`
- `GET /admin/orders/:id`
- `PATCH /admin/orders/:id/status` - status updates include `returned` for
  approved return requests. `{ "action": "reject_return", "note": "..." }`
  rejects a pending request without creating a refund.
  `{ "action": "complete_refund" }` marks an approved return's demo refund
  record completed and synchronizes the order payment status.
- `PATCH /admin/orders/:id/tracking`
- `POST /admin/orders/:id/cod/collect`
- `POST /admin/payments/:id/reconcile`
- `GET /admin/reviews`
- `PATCH /admin/reviews/:id/moderation`
- `GET /admin/coupons`
- `POST /admin/coupons`
- `PATCH /admin/coupons/:id`
- `DELETE /admin/coupons/:id`
- `GET /admin/customers`
- `GET /admin/customers/:id`
- `PATCH /admin/customers/:id/status`
- `GET /admin/inventory`
- `GET /admin/inventory/movements`
- `POST /admin/inventory/adjust`
- `GET /admin/payments` - accepts `recordType=payment|refund`; refund records
  expose the original order, customer, gateway, transaction reference,
  amount/currency, status and request date.
- `GET /admin/settings`
- `PATCH /admin/settings`
- `POST /admin/categories`
- `GET /admin/categories`
- `PATCH /admin/categories/:id`
- `PATCH /admin/categories/:id/status`
- `DELETE /admin/categories/:id`
- `GET /admin/products`
- `GET /admin/products/:id`
- `POST /admin/products`
- `PATCH /admin/products/:id`
- `PATCH /admin/products/:id/status`
- `DELETE /admin/products/:id`
- `POST /admin/uploads/product-images`
- `DELETE /admin/uploads/product-images`

COD collection requires an admin actor and stores an audit timestamp/note.
Payment reconciliation resolves duplicate-success/manual-review attempts.

`POST /reviews` is customer-authenticated and requires the caller's delivered
order to contain the product. One customer may review a product once. Public
reviews expose approved display fields only; customer review history omits
moderation notes/actors. `PATCH /admin/reviews/:id/moderation` accepts a status
and optional private moderation note. Rating average/count/distribution are
recomputed transactionally when moderation changes status; repeating an
identical decision only updates moderation audit fields.

Coupon validation accepts `code`, integer BDT `subtotal`, and optional
`guestPhone`. This endpoint is a preview only; the subtotal and returned
discount are not accepted as order values. Checkout quote and final order
creation re-read the coupon and calculate its discount from current server
product prices. Guests must provide a valid Bangladesh phone when the coupon
has a per-customer limit. Admin coupon CRUD accepts integer BDT amounts and a
valid start/expiry window; code uniqueness conflicts return 409.

Order creation reserves global and per-identity coupon usage in its MongoDB
transaction. The redemption remains pending through provider failure while the
order can still be retried. Verified online payment or audited COD collection
marks it applied. Cancellation or reservation expiry releases usage once.
Guest identity is an HMAC of the normalized phone using the server refresh
secret; no raw phone is stored or logged. Shared phone numbers share a limit;
changing the number creates a different identity. Keep the HMAC key stable or
migrate existing identity counters during key rotation.

Dashboard overview accepts optional `from` and `to` ISO dates. It returns
gross order value, collected revenue, pending COD, `returnedItems`, net
collected revenue, top products, recent orders and low-stock variants.
`returnedItems` is the sum of returned order item quantities. Revenue fields
are not profit metrics because product cost data is not stored.

Admin orders accept `search`, `paymentStatus`, `orderStatus`, `from`, `to`,
`page`, and `limit`; date ranges are validated and `to` cannot precede `from`.
Admin product listing accepts `search`, `status`, `category`, `page`, and
`limit`; `GET /admin/products/:id` returns a single draft or published product.
Customer, inventory, product, and payment lists return `{ items, pagination }`.
Inventory accepts `search`, `filter` (`low` or `out`), `page`, and `limit`.
Payments accept transaction search, gateway, status, page, and limit. Inventory
adjustment is transactional and writes its movement record with the stock
update. Product edits cannot change existing stock; newly added variants start
with zero stock and must be stocked through the inventory API.

Customer management exposes only admin-needed identity/status fields.
Inventory adjustment requires a reason and updates stock atomically through
an inventory movement. Settings responses never include gateway secrets.

## Categories and products

Public category endpoints return active, non-archived categories. Admin
category deletion archives the category; it never removes the database record.
Product deletion also archives the product. Product creation and publication
require an active category. Category nesting is limited to three levels and
cannot contain cycles.

`GET /products` accepts only `q`, `category`, `minPrice`, `maxPrice`,
`inStock`, `sort`, `page`, and `limit`. Prices are integer BDT amounts;
`minPrice` cannot exceed `maxPrice`. Sort values are `newest`, `price_asc`,
and `price_desc`. Pagination defaults to page 1 and 12 items, with a maximum
limit of 50. Public queries include active products in active categories only.
Product variants require a positive integer BDT price and enforce
`reservedQty <= stockOnHand`.

Admin product listing accepts validated `search`, `status`, `category`,
`page`, and `limit` filters and returns `{ items, pagination }`.
`GET /admin/products/:id` returns a non-archived product, including drafts.
Product edits cannot change existing stock or reservation quantities. Use
`POST /admin/inventory/adjust` for stock changes; the stock update and its
movement record are committed in one transaction.

`POST /admin/uploads/product-images` accepts multipart form data with one to
five `images` files (JPEG/JPG, PNG, or WebP; up to 5 MB each). It returns image
metadata `{ url, publicId, format, width, height }`; the returned metadata can
be included in product create/edit requests. Uploads are restricted to admins
and stored under the managed `ecommerce/products` Cloudinary folder.

`DELETE /admin/uploads/product-images` accepts JSON `{ "publicId": "..." }`.
Only public IDs in the managed product folder can be deleted, and deletion is
rejected while any product references the image. Product edits preserve images
unless an `images` array is explicitly supplied. Removed and failed-write
uploads are cleaned up only when no product references them.

Authentication accepts email or Bangladesh mobile identifiers. Registration
always creates an unverified customer and requires email; submitted roles are
rejected. Registration does not create a session. The customer must enter the
6-digit code emailed to them before they are signed in automatically and
redirected to account editing. Codes expire after 2 minutes, are single-use,
and are stored as keyed hashes; resend is available after a 2-minute cooldown.
Email delivery failure does not delete the account. Verification returns an
access token in the response body and a refresh token in an HttpOnly cookie.
Refresh and logout require a trusted `Origin` and matching CSRF cookie/header.
Forgot-password and resend always return the same generic message for known and
unknown accounts. Password-reset OTPs are cryptographically generated, stored
only as keyed hashes, expire after 120 seconds, and allow at most five incorrect
attempts. OTPs and reset authorizations are single-use; each authorization
expires after 10 minutes. A successful reset updates the password hash and
revokes all active refresh sessions.

`GET /auth/me`, `PATCH /auth/me`, and `PATCH /auth/change-password` require a
valid bearer access token. Admin APIs require the `admin` role on the backend.

## Cart and wishlist details

Customer cart endpoints require a customer access token. `GET /cart` returns
the caller's cart with current product and variant data populated. Add requests
use `{ "productId", "variantId", "quantity" }`; update requests accept
`{ "quantity" }`. Prices and product details are always read from the current
catalog. A product/variant pair is stored once, and quantities must fit the
variant's current available stock.

Guest carts remain in browser local storage as product IDs, variant IDs, and
quantities only. After authentication, `POST /cart/merge` accepts
`{ "mergeId": "<UUID>", "items": [{ "productId", "variantId", "quantity" }] }`.
The same merge ID is safe to retry. The response reports item-level failures;
the browser clears guest data only after a successful complete merge. A later
guest-cart snapshot uses a new merge ID.

Wishlist endpoints require a customer access token. Add requests accept
`{ "productId" }`; duplicate product references are ignored. Wishlist and cart
responses populate current catalog data rather than trusting browser storage.

## Addresses, checkout, and orders

`GET /addresses`, `POST /addresses`, `PATCH /addresses/:id`, and
`DELETE /addresses/:id` are customer-only. Saved addresses support `label`,
`recipientName`, `phone`, `division`, `district`, `upazila`, `area`, optional
`postalCode`, `fullAddress`, `deliveryInstructions`, and `isDefault`; at most
10 are stored per customer. Phone input accepts `01XXXXXXXXX` or
`+8801XXXXXXXXX` and is normalized to `+8801XXXXXXXXX`.

`POST /checkout/quote` accepts `{ items, address, couponCode? }`. The quote
re-fetches active products and variants, prices, available stock, coupon
eligibility and the configured flat nationwide delivery fee and estimate. It
returns item snapshots, integer BDT `pricing`, delivery fee/estimate,
configured `enabledPaymentMethods`, and verified coupon data. Client-supplied
prices, discounts, fees, totals, and payment state are ignored. The quote does
not reserve stock; `POST /orders` recalculates it inside order creation.
Guest checkout quotes require a valid delivery email; customer checkout uses
the signed-in account email.

`POST /orders` accepts guest or customer checkout and requires an
`Idempotency-Key` header. The key is unique and a replay is returned only to
the same customer; a guest replay must also present the original 32-byte hex
`guestAccessToken` and matching normalized phone. The guest token is returned
once in the create response and only its hash is stored. New COD and online
orders both start with `paymentStatus: pending`; online orders are not paid by
order creation or browser redirect. After the order transaction commits, the
server emails an order confirmation with an attached PDF receipt to the
customer/guest email. The PDF uses immutable item, shipping, and pricing
snapshots and clearly marks pending payment; it is not proof of payment.
`receiptEmailStatus` reports `pending`, `sent`, or `failed`. Email failure does
not undo the order, and idempotent replays do not send duplicate confirmations.
Order creation rejects payment methods disabled in Store Settings.

Guest lookup uses `POST /orders/guest/lookup` with order number, normalized
phone input, and the high-entropy access token. Order number alone never
returns order data. Customers use `GET /orders/my-orders` and
`GET /orders/:id`; ownership is checked by the API. Customer cancellation is
limited to pending, confirmed, or processing unpaid orders. Admin status
transitions follow the server-side state machine and append actor, note, and
timestamp history. Shipment commits reserved stock; delivery does not change
stock, and returns require physical inspection before any restock operation.

Admins configure `deliveryFee`, `deliveryDaysMin`, and `deliveryDaysMax`
through `/admin/settings`. Quotes apply the same fee and estimated day range
nationwide; address fields remain part of the immutable shipping snapshot.

## Response format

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
