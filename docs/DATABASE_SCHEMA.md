# Database Schema

MongoDB collections are managed by Mongoose.

## Core collections

- `users` - customer/admin identity, password hash, private password-reset
  resend timestamp, embedded addresses
- `categories` - category hierarchy, image metadata, status, sort order,
  soft-delete timestamp
- `products` - catalog product, embedded images and variants, status,
  featured flag, SEO metadata, soft-delete timestamp
- `carts` - one customer cart with a unique user, bounded embedded items, and
  merge idempotency keys
- `orders` - checkout snapshot with pricing, address, status history,
  guest access-token hash, delivery snapshot, receipt-email delivery status,
  reservation status, and tracking
- `inventoryMovements` - atomic reserve/release/commit/restock records
- `payments` - provider transaction state and payload
- `refreshSessions` - hashed refresh tokens with expiry/revocation
- `passwordResetTokens` - keyed OTP hashes and hashed single-use reset
  authorizations with expiry, attempt count, delivery status, and use timestamp
- `emailVerificationTokens` - keyed hashes of single-use email codes with expiry
  with expiry and delivery status (`pending`, `sent`, or `failed`)
- `wishlists` - customer wishlist with unique user and embedded product references
- `reviews` - customer product reviews, moderation audit and purchase proof
- `coupons` - coupon rules and atomic usage counters
- `couponRedemptions` - one order's pending/applied/released coupon use

## Categories

`Category` fields include `name`, lowercase unique `slug`, description,
`image { url, publicId }`, `parentCategory`, `sortOrder`, status
(`active`, `inactive`, `archived`), `deletedAt`, and timestamps.
Category images are metadata only at this phase; API requests do not upload
files or call Cloudinary.

Category hierarchy is limited to three levels. A category cannot be its own
parent or create a cycle. Archive is a soft delete and may leave historical
product references intact.

## Products

`Product` fields include `name`, lowercase unique `slug`, description,
`shortDescription`, category reference, brand, image metadata array,
embedded variants, status (`draft`, `active`, `archived`), `isFeatured`,
SEO metadata, `deletedAt`, and timestamps.
Product images are metadata only at this phase. Products must reference an
existing active category when created or published.

Every product has at least one variant. A variant contains:

- unique uppercase SKU
- attributes `{ name, value }`
- positive integer BDT price
- optional positive integer BDT compare-at price
- integer `stockOnHand` greater than or equal to zero
- integer `reservedQty` greater than or equal to zero
- `reservedQty <= stockOnHand`
- integer `lowStockThreshold`
- `isActive`

Available stock is `stockOnHand - reservedQty`.
SKU values are normalized to uppercase and unique across products. A product
must contain at least one variant.

## Public visibility

Public product endpoints only return `status=active` and `deletedAt=null`.
The category referenced by a public product filter must be active.

## Cart and wishlist

Cart items reference a product and embedded variant ID, with a positive integer
quantity. A product/variant pair appears only once. Server-side current
product status, variant status, price, stock, and reserved quantity are
authoritative; price is never persisted as browser input. Cart merge keys are
scoped by a client-generated merge UUID and product/variant pair, so retries
of one guest snapshot do not add quantities twice while a later snapshot can
merge independently. Failed items remain available for a later retry.

Wishlist products are embedded references with a unique user and duplicate
product prevention.

## Reviews and product ratings

`Review` references a product, customer and delivered order; it stores an
integer rating from 1 to 5, title/comment, `pending`/`approved`/`rejected`
status, `verifiedPurchase`, and private moderation actor/note/time. The unique
`{ product, user }` index enforces one review per customer/product. Public
queries only select approved display fields. Customer history excludes
moderation notes and actor identifiers.

`Product.rating` stores the recomputed average, approved count and five-slot
rating distribution. Moderation and recomputation run in one MongoDB
transaction. A repeated moderation decision updates the audit fields but does
not recompute aggregates.

## Coupons and redemptions

`Coupon` stores a normalized uppercase code, fixed or percentage discount,
integer BDT minimum/cap, global and per-customer limits, usage counters,
validity window and active/inactive/archived status. Percentage discounts are
limited to 100; `maximumDiscount: 0` is a valid zero cap.

`CouponRedemption` references a unique `{ coupon, order }`, optional user,
discount amount and `pending`/`applied`/`released` status. Authenticated
identity limits index `{ coupon, user, status }`; guest limits use
`guestIdentityHash`. `identityHash` is a server-only keyed HMAC and excluded
from default projections. Raw guest phone numbers are never stored in the
redemption record.

Order creation creates the redemption and increments conditional global and
per-identity counters in the same transaction. A payment failure leaves the
redemption pending for retry. Verified online payment or COD collection marks
it applied; order cancellation or reservation expiry releases it and decrements
the counters exactly once. The HMAC key must remain stable or existing guest
identity counters need migration during key rotation.

## Order snapshots

Orders retain a unique order number and idempotency key, optional customer
reference, customer/guest snapshot, item and shipping snapshots, integer BDT
pricing, coupon and delivery snapshots, independent payment/order states,
status history, tracking, reservation state/expiry, and cancellation/delivery
timestamps. Guest access-token hashes are stored; tokens are never stored in
plaintext. Order items and shipping address are immutable.
Orders also store `receiptEmailStatus` (`pending`, `sent`, or `failed`) and
`receiptEmailSentAt` for confirmation-PDF delivery tracking. Email delivery
does not affect payment status or roll back an order.

`Payment` stores a separate record for each gateway attempt, with a gateway
transaction reference and unique idempotency key, order/amount/currency snapshot, gateway,
attempt/retry references, payment and verification statuses, safe response
metadata, and paid/refunded timestamps. Orders may have multiple attempts.
Refund records use the same collection with `recordType=refund`, `refundOf`
referencing the paid attempt, `customer`, original gateway/transaction
reference, refund status/request date and reason. `refundOf` is unique for
refund records. The original transaction reference is reused; no synthetic
gateway transaction reference is created.
Card numbers and security codes are never stored. Replayed notifications for
the same paid attempt are no-ops; a second verified charge is flagged for
manual reconciliation.

## Checkout and inventory

Order items, shipping address, pricing, coupon, and delivery details are
immutable snapshots. `Order` stores `stockReservationStatus` and
`reservationExpiresAt`. `InventoryMovement` records reserve, release,
commit, and restock operations with before/after stock and reservation values.

Paid delivered/completed orders may store `returnRequest` with
`requested`/`approved`/`rejected` status, reason, request/review timestamps,
reviewer and review note. Approval changes the order status to `returned` and
creates one pending refund record; rejection changes only the request status.

Nationwide delivery pricing is configured in `StoreSettings` using integer
`deliveryFee` and an estimated range (`deliveryDaysMin`, `deliveryDaysMax`).
New installations default to ৳60 and 2–3 days. Order pricing and the delivery
estimate are snapshotted at checkout; existing order fees, estimates, shipping
addresses, and customer/product snapshots are preserved independently of later
settings changes. Client delivery fees are never authoritative.

Run `npm run migrate:remove-delivery-zones --workspace server` to preview the
legacy database cleanup. Review the counts, then add `-- --apply` to remove
the obsolete order reference/snapshot label and drop the unused
`deliveryzones` collection. The migration preserves order pricing, delivery
charges, estimated days, addresses, and all other order data.

## Indexes

- Unique user email and phone
- Unique category slug
- Unique product slug
- Unique product variant SKU across products
- Category status/parent/sort order
- Product status/category/featured
- Text index for product name, description, and short description
- Unique refresh-token hash
- Unique order number and idempotency key
- Unique user/cart pair
- Unique product/user review pair
