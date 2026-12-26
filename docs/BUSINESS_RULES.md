# Business Rules

## Roles and auth

- Guest, customer, and admin are the supported roles.
- Public registration always creates `role=customer`.
- Admin accounts are provisioned only by a trusted script.
- Backend authorization is authoritative.
- Access tokens stay in memory; refresh tokens are HttpOnly cookies with
  hashed database sessions.
- Customer registration requires email and creates an active account with
  `emailVerified=false`. Successful email verification completes signup and
  creates the customer's authenticated session.
- Verification uses a randomly generated 6-digit code, stored as a keyed hash,
  that expires after 2 minutes and is atomically consumed once. Resending
  invalidates the previous code and is limited to once every 2 minutes;
  verification and resend endpoints are rate limited, and a code is locked
  after five incorrect attempts. Email delivery failure must not undo account
  creation, and the customer can request another code.
- Public registration always creates a customer; email verification never
  grants elevated privileges.

## Bangladesh-specific rules

- Phone input accepts `01XXXXXXXXX` or `+8801XXXXXXXXX`.
- Stored phone format is `+8801XXXXXXXXX`.
- Delivery fee and estimated delivery range come from backend nationwide
  delivery settings, with a default fee of ৳60 and estimate of 2–3 days.
- Enabled payment methods come from backend Store Settings. Checkout hides
  disabled methods, and order creation rejects a disabled method.
- Monetary values are integer BDT units.

## Commerce integrity

- Never trust frontend prices, discounts, delivery charge, stock, totals,
  or payment status.
- Use atomic conditional stock updates and MongoDB transactions for
  multi-document checkout operations.
- Checkout is idempotent through `Idempotency-Key`.
- Order items and shipping address are immutable snapshots.
- After a new order transaction commits, email an order confirmation with a
  PDF generated from the immutable order snapshots. Use the account email for
  customers and require an email for guests. Idempotent replays do not send a
  second confirmation.
- A confirmation is not proof of payment: pending COD/online orders must show
  `paymentStatus=pending` in the email and PDF. Email provider failure never rolls back
  the order and is recorded as a receipt-email delivery failure.
- COD starts pending and becomes paid only after cash collection is confirmed.
- SSLCommerz callbacks are verified directly and matched by transaction ID,
  amount, and currency.
- Payment callback processing is idempotent.
- Historical financial orders are never hard-deleted or silently changed.

## Inventory reservation lifecycle

- Order creation atomically reserves available stock for every item.
- `stockOnHand` is physical stock. `reservedQty` is stock allocated to an
  active order. Available stock is `stockOnHand - reservedQty`.
- Pending COD and pending online orders reserve stock until
  `reservationExpiresAt`. The default reservation window is 30 minutes.
- A server cleanup task checks expired unpaid reservations every 60 seconds.
  The expiration filter and cancellation update are conditional on the order
  still being pending, unpaid, and reserved, so concurrent cleanup runs cannot
  release the same reservation twice.
- A pending order may be cancelled by the customer or admin. Cancellation
  releases its reservation exactly once. A second cancellation/release is a
  no-op.
- Expiry releases reservations for orders still pending and not paid.
- Paid orders keep their reservation. A paid order must not be released
  merely because it is cancelled; cancellation/refund requires a deliberate
  refund policy and a separate inventory decision.
- Shipment moves the reservation to a committed sale: `stockOnHand` decreases
  by the reserved quantity and `reservedQty` decreases by the same quantity.
  The committed sale is recorded as an inventory movement.
- Cancelled orders release only active reservations. A shipped or delivered
  order cannot be cancelled through the customer cancellation API.
- Admin approval of a return restocks every returned item atomically and
  records a `restock` inventory movement. Approval is the physical-inspection
  confirmation for the MVP.
- Returned goods that pass inspection create a restock movement and increase
  `stockOnHand`; the order's `stockReservationStatus` remains committed.
- Every stock change must be atomic and create an inventory movement.
- Reservation, release, and shipment commit movements record the variant's
  before/after stock and reserved quantities from the transaction's database
  view.
- Payment status is independent from order status. COD starts pending and
  becomes paid only after cash collection is confirmed.

## Returns and refunds

- A customer can submit one return request for a paid delivered/completed
  order. A repeated request returns the existing request.
- Admin approval changes the order to `returned` and creates one pending
  refund record from the real paid payment attempt. The refund amount,
  currency, gateway and original transaction reference are never supplied by
  the frontend.
- Refund records are idempotent by paid-attempt reference. Re-approving an
  already returned order does not create a duplicate.
- Admin rejection records the review and creates no refund.
- Refund gateway execution is not wired. Refund records remain pending
  (or processing if an integration later updates them); order payment status
  is not changed to refunded until an actual gateway result is recorded.

## Reviews

- A customer can review a product only after that customer's order is
  delivered and the product appears in that order.
- One customer can submit one review per product in the MVP.
- Reviews start pending and are hidden from public APIs until approved.
- Approval/rejection updates product rating aggregates exactly once.
- Moderation notes are private and never exposed by public APIs.
- Public and customer review-history responses expose only the fields needed
  for display; moderation actor and note fields remain admin-only.
- Review ratings are recomputed from approved reviews in the same transaction
  as a moderation status change. Repeating the same decision updates its audit
  note/time without recomputing the product rating.

## Coupons and redemption

- Coupon codes are normalized to uppercase.
- Percentage discounts cannot exceed 100 percent.
- Coupon validation is backend-authoritative and is revalidated during order
  creation.
- Global usage and per-user usage limits are enforced atomically.
- A coupon redemption is unique by coupon and order.
- A coupon is consumed only for a successfully created order.
- Order creation reserves one usage atomically with the order transaction.
  Pending COD and online orders hold that usage while their stock reservation
  remains active; payment failure alone does not release it because the order
  can still be retried.
- A verified online payment or audited COD collection changes the redemption
  from pending to applied. Cancellation or reservation expiry releases pending
  usage exactly once. Paid orders are not automatically released; refunds need
  a separate policy and audited decision.
- Guest coupon limits use the normalized Bangladesh phone as a keyed HMAC
  identity. Configure `COUPON_IDENTITY_SECRET` as a stable server secret; when
  unset, the refresh-token secret is used for compatibility. The raw phone is
  not stored in redemption identity fields or logged. A shared household number
  shares the limit, and changing numbers can appear as a new guest identity.
  Rotating the selected HMAC key requires a planned redemption-identity
  migration to preserve limits.
- The public coupon validation endpoint is a preview. Its submitted subtotal is
  not used to create an order; checkout quote and order creation independently
  calculate the subtotal and discount from current catalog data.
