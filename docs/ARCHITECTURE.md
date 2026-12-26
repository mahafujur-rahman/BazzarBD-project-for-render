# Architecture

The project is a monorepo with independently deployable frontend and backend
workspaces.

## Frontend

- React with Vite
- React Router
- Tailwind CSS
- Axios
- TanStack Query
- React Hook Form and Zod
- Sonner
- Lucide React
- Recharts

The frontend flow is pages/components -> context/hooks -> API service ->
Axios -> REST API. AuthContext keeps the access token in memory. CartContext
uses localStorage for guests and the API for customers.

## Backend

- Node.js ES modules
- Express REST API under `/api/v1`
- Mongoose and MongoDB
- JWT authentication
- bcrypt password hashing
- express-validator
- Helmet, CORS, rate limiting, cookie-parser
- Multer and Cloudinary

The backend flow is routes -> middleware -> controllers -> services ->
models. Controllers are intentionally thin. Business rules and data changes
live in services.

## Phase 1 backend foundation

- `app.js` constructs the Express app; `server.js` owns database startup,
  HTTP listening, and graceful shutdown.
- `config/env.js` validates required startup variables and parses exact CORS,
  body-limit, and rate-limit settings.
- `config/cors.js` uses an exact allowlist with credentials enabled. Wildcard
  origins are rejected.
- Morgan logs the HTTP method, response status, and response time without
  request URLs, query strings, headers, or bodies. Nodemon restarts the
  development server when source files change.
- `middleware/errorHandler.js`, `notFound.js`, and `validateRequest.js`
  produce standard error responses, map known HTTP statuses to stable error
  codes, and hide unexpected server error details.
- `utils/ApiResponse.js` produces standard success responses.
- `middleware/rateLimiter.js` applies API-wide request limits.
- `/api/v1/health` is liveness; `/api/v1/readiness` checks database readiness.
- Startup does not listen until database connection succeeds.
- Shutdown closes HTTP listening and disconnects MongoDB on SIGTERM/SIGINT.
- Secrets and credential-bearing values are never logged.

## Phase 2 authentication and authorization

- `models/User.js` stores required email and optional phone identity, password hash,
  customer/admin role, active/blocked status, addresses, verification flags,
  login timestamp, soft-deletion timestamp, and timestamps.
- `models/RefreshSession.js` stores only refresh-token hashes plus token-family
  and revocation metadata.
- `models/PasswordResetToken.js` stores keyed hashes for password-reset OTPs
  and hashed, single-use reset authorizations, with expiry and attempt metadata.
- `models/User.js` stores the private password-reset OTP send timestamp used to
  enforce the resend cooldown atomically.
- `services/authService.js` owns registration, login, refresh rotation,
  logout, current-user lookup, OTP-based forgot/reset-password, and password
  change.
- `middleware/auth.js` provides `authenticate` and `authorizeRoles`.
- `middleware/csrf.js` applies CSRF and trusted-Origin checks to cookie-auth
  refresh/logout endpoints.
- Auth routes use express-validator schemas and route-specific rate limits.
- Public registration cannot set an admin role.
- Admin provisioning is isolated in `server/scripts/createAdmin.js`.
- Password reset responses do not reveal account existence; OTP verification
  and password-reset endpoints have route-specific rate limits.

## Critical flows

- Checkout uses an idempotency key and a MongoDB transaction.
- Stock is reserved atomically with a conditional MongoDB update.
- Order items and shipping address are immutable snapshots.
- SSLCommerz callbacks are verified directly and processed idempotently.
- Customer cart and auth data are server-managed; guest cart is local-only.
