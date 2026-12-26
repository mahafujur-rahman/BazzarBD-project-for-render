# Payment flow

## SSLCommerz hosted checkout

The server creates a `Payment` attempt from the immutable order total and
currency, then POSTs form-urlencoded data to SSLCommerz's v4 session endpoint:

- Sandbox: `https://sandbox.sslcommerz.com/gwprocess/v4/api.php`
- Live: `https://securepay.sslcommerz.com/gwprocess/v4/api.php`

The request includes `store_id`, `store_passwd`, `total_amount`, `currency`,
unique `tran_id`, success/fail/cancel URLs, IPN URL, customer fields,
`shipping_method`, `num_of_item`, and product name/category/profile. The
provider response's `GatewayPageURL` is returned to the browser; credentials,
session keys, and raw provider data are not returned. Online initiation
requires a valid customer email as SSLCommerz marks `cus_email` mandatory.

The official integration contract lists POST session initiation, form callback
fields such as `status`, `tran_id`, `val_id`, `amount`, and `currency`, and a
server-side GET validation request using `val_id`, `store_id`, `store_passwd`,
and `format=json`. The server accepts only `VALID` or `VALIDATED` validation
results and matches the validation ID, transaction ID, amount, and BDT currency
against the stored attempt. See the [official v4 integration guide](https://developer.sslcommerz.com/doc/v4/) and [SSLCommerz developer docs](https://developer.sslcommerz.com/docs.html).

Browser callbacks are notifications only. The success route independently
validates with the gateway before settlement. IPN uses the same verification
path. Failed/cancelled callbacks can update only an unpaid attempt and never
mark the order paid. Provider downtime leaves the order unpaid; the payment
attempt records a verification failure for later retry/notification.

## Idempotency and duplicate charges

Each initiation/retry uses a required `Idempotency-Key`; every retry creates a
new payment attempt and provider transaction ID. The same key cannot create
another attempt. A repeated success notification for an already-paid attempt
does not repeat order or coupon side effects. The first verified attempt
conditionally changes `Order.paymentStatus` from `pending` to `paid` in a
MongoDB transaction and applies any pending coupon redemption in that
transaction.

Order creation sends an order-confirmation email with a PDF receipt after the
order transaction commits. The document is based on the saved order snapshot;
pending payment is labeled as pending and is not represented as a payment
receipt. Email provider failure is tracked separately and does not change order/payment
state.

If a different attempt is verified after the order has already been paid, its
charge is retained as a paid attempt and marked `reconciliationStatus:
manual_review`. It is not silently discarded or automatically refunded. An
admin reviews the provider transaction and records a resolution through
`POST /api/v1/admin/payments/:id/reconcile` with a required note.

Approved return requests create a pending refund record linked to the order,
customer and paid payment attempt. The record keeps the original gateway and
transaction reference and real order amount/currency. Refund execution is not
implemented in this phase, so the record remains pending and order payment
status is not changed to refunded.

## COD

COD orders and payment attempts start `pending`. Delivery does not imply cash
collection. An authenticated admin confirms collection through
`POST /api/v1/admin/orders/:id/cod/collect`; actor, timestamp, and note are
stored on both the order audit data and payment metadata. Repeated collection
is rejected once the order is paid.

## Retry and reservation

An owner (or a guest with the order access token) may retry a failed or
cancelled attempt while its order has a valid `reserved` stock reservation and
a payable order state. A still-pending attempt cannot be retried because its
gateway result may still settle. Expired/released reservations cannot be
reactivated by payment retry. Late verified provider charges that cannot settle
through the pending order transition are held for manual review; stock is not
re-reserved or committed twice.

## Sandbox verification

Unit tests use a mocked provider. To run a live sandbox session, set server-only
`SSLCOMMERZ_STORE_ID`, `SSLCOMMERZ_STORE_PASSWORD`, sandbox mode, and publicly
reachable callback/IPN URLs. Never place credentials in frontend variables or
automated test fixtures. A sandbox run is not a real-money verification.
