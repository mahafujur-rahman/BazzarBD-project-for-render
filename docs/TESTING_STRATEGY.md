# Testing Strategy

## Current test stack

- Backend: Node.js built-in `node:test`; HTTP checks use the app on an ephemeral localhost port and `fetch`.
- Client: Vitest 5 with Testing Library and jsdom. Vitest was upgraded from 3.2.7 after the advisory audit identified vulnerable transitive test-runner dependencies; the existing test suite was rerun unchanged.
- Database: backend service tests use isolated in-memory model doubles. They do not connect to MongoDB. `server/test/foundation.test.js` sets a test-only MongoDB URI for env validation; it does not start the database.
- Browser E2E: Playwright Test (`@playwright/test`) with Chromium. The storefront smoke test starts Vite inside the Playwright worker. The six commerce journey tests require an explicitly designated isolated environment (`E2E_TEST_ONLY=1`) and synthetic fixtures; they skip when prerequisites are missing.
- Repeatable API checks: import `postman/ecommerce.postman_collection.json` and `postman/ecommerce.postman_environment.json` into Postman. The environment contains no credentials or secrets.

## Commands

```powershell
npm test
npm run test --workspace client
npm run lint
npm run build
npx playwright install chromium
npm run test:e2e
```

The Playwright tests start the client locally by default. Set `E2E_BASE_URL` to use a separately running client and `E2E_API_URL` to match its `/api/v1` backend base URL. Supply `E2E_GUEST_CART_ITEM` as JSON containing test `productId` and `variantId`; create customer carts and order fixtures in the isolated test database. Supply synthetic customer/admin credentials, category/order IDs, tracking number, coupon code, and image fixture through the `E2E_*` variables used by the spec. Set `E2E_PAYMENT_SANDBOX=1` only when the backend uses SSLCommerz sandbox credentials and endpoints. Never point these tests at production or use real customer records. The E2E process does not create or clean database fixtures automatically.

## Coverage map and gaps

The existing backend suite covers auth registration/login/refresh/logout/reset and role checks; catalog/category validation; search/filter/sort query construction; upload content and size restrictions; cart merge and wishlist services; checkout pricing and stock reservation; payment initiation, callback/IPN idempotency, mismatch handling, retry, and COD collection; coupon limits; review eligibility/moderation; admin authorization; CORS, CSRF, rate limiting and startup secret redaction.

The backend tests use service-level doubles, not a real MongoDB transaction engine. Therefore they do not establish real cross-process stock/coupon concurrency or index behavior. Use a dedicated disposable MongoDB database for a separate integration run before release. Do not use `mongodb://127.0.0.1:27017/test` for destructive test setup; configure a unique database name and explicitly gate any cleanup.

Playwright commerce journeys are environment dependent until isolated synthetic fixtures are configured. They must not be counted as executed from the unit/API test commands above. Service-level tests now cover order/guest lookup ownership and payment status ownership; API integration coverage for those routes, cart merge, and address/delivery quote remains before declaring full Phase 11 coverage complete.

## Security test principles

- Use synthetic accounts for guest, customer and admin roles.
- Assert unauthorized object access is denied for orders, addresses, carts, reviews and payment attempts.
- Exercise operator-shaped NoSQL input as data and verify it cannot broaden queries.
- Treat HTML/script payloads as untrusted input and verify output encoding or validation.
- Keep CSRF, exact-origin CORS and rate-limit checks enabled in test configuration.
- Upload only synthetic image fixtures and verify both extension/MIME and file signatures.
- Inspect responses and logs for tokens, passwords, provider secrets and database URLs.
- Use mock/sandbox payment data only; test duplicate and mismatched callbacks without calling a live gateway.

## Defect handling

Classify findings Critical, High, Medium or Low. Block release on Critical or High defects. Preserve failing assertions and record the root cause; do not quarantine intermittent tests without a tracked issue and owner. Report skipped and environment-dependent cases separately from passed tests.
