# Quick local setup

এই manual follow করলে নতুন computer-এ source code না বদলিয়েই BazaarBD locally চালানো যাবে। প্রয়োজন: Git, Node.js 22.12+ (বা supported Node version), npm এবং MongoDB। সহজ local database-এর জন্য Docker Desktop ব্যবহার করুন।

## 1. Project install করুন

```bash
git clone https://github.com/mahafujur-rahman/BazzarBD-project.git
cd BazzarBD-project
npm ci
```

## 2. Environment files তৈরি করুন

```bash
npm run setup
```

এতে `client/.env` ও `server/.env` example থেকে তৈরি হবে। আগে থেকে `.env` থাকলে সেটি overwrite হবে না। `server/.env` খুলে অন্তত নিচের মানগুলো দিন:

```env
MONGODB_URI=mongodb://127.0.0.1:27017/ecommerce?replicaSet=rs0
JWT_ACCESS_SECRET=<নিজস্ব দীর্ঘ random secret>
JWT_REFRESH_SECRET=<অন্য একটি দীর্ঘ random secret>
COUPON_IDENTITY_SECRET=<নিজস্ব স্থায়ী random secret>
```

`npm run setup` secret placeholder-গুলো নিজে generate করে দিতে পারে। `client/.env`-এ default API URL `http://localhost:5000/api/v1`; সাধারণত এটি বদলাতে হবে না।

## 3. MongoDB চালু করুন

Docker Desktop চালু করে project root-এ:

```bash
npm run db:up
```

এটি MongoDB replica set চালু করে, যা order transaction-এর জন্য দরকার। Docker না থাকলে local MongoDB replica set বা MongoDB Atlas connection string ব্যবহার করে `MONGODB_URI` বদলান।

## 4. App চালান

```bash
npm run dev
```

Frontend: `http://localhost:5173`  
Backend API: `http://localhost:5000/api/v1`  
Health check: `http://localhost:5000/api/health`

Admin account তৈরি করতে আলাদা terminal-এ চালান:

```bash
npm run create:admin --workspace server
```

Prompt-এ admin details দিন; password repository বা `.env.example`-এ রাখবেন না।

## Cloudinary setup (image upload)

Local development-এ Cloudinary না দিলেও image upload হবে: ফাইল `server/uploads/`-এ সংরক্ষিত হবে। Cloudinary ব্যবহার করতে Cloudinary account-এর dashboard থেকে **Cloud name**, **API key**, **API secret** নিন। তারপর `server/.env`-এ বসান:

```env
CLOUDINARY_CLOUD_NAME=your-cloud-name
CLOUDINARY_API_KEY=your-api-key
CLOUDINARY_API_SECRET=your-api-secret
```

Backend restart করুন। Credentials কখনো GitHub-এ commit করবেন না। Production deploy-এ এই তিনটি value hosting provider-এর environment variables/secrets-এ দিন; production image যেন ephemeral local disk-এ না থাকে।

## Render server deployment

The root `render.yaml` is a Blueprint for the backend only. Push the project
to a Git repository, create a Blueprint in Render, and select this repository.
Keep the repository root as the service root because npm workspaces and the
lockfile are at the root. Render runs `npm ci` and
`npm run start --workspace server`.

Use a replica-set MongoDB Atlas URI for `MONGODB_URI`; the app uses MongoDB
transactions. At Blueprint setup, set `CLIENT_URL` and `CORS_ORIGINS` to the
exact deployed frontend origin. Set `RESEND_API_KEY` and `RESEND_FROM` using a
Resend key and a sender on a verified domain. Render generates the JWT and
coupon identity secrets. The API callback base URL is derived from Render's
`RENDER_EXTERNAL_URL`.

After deployment, add the three Cloudinary variables in Render to keep product
images outside Render's temporary filesystem. Add SSLCommerz credentials only
when online payments are ready. Create the first admin using the trusted admin
provisioning script and production database; do not run demo seeding against
production.

## ঐচ্ছিক integrations

- **Email verification/password reset:** Resend-এর API key এবং sender `server/.env`-এ `RESEND_API_KEY` ও `RESEND_FROM` হিসেবে দিন। Local test-এর জন্য `RESEND_FROM=BazaarBD <onboarding@resend.dev>` ব্যবহার করা যায়; এতে শুধু Resend account-এর নিজের email address-এ পাঠানো যাবে। অন্য recipient-এ পাঠাতে নিজের domain Resend-এ verify করে `BazaarBD <no-reply@your-verified-domain.com>` format-এ sender দিন। `npm run email:check --workspace server` শুধু config আছে কি না যাচাই করে।
- **MongoDB Atlas বিকল্প:** Atlas-এ database/user তৈরি করে network access-এ আপনার IP allow করুন, তারপর connection string `server/.env`-এর `MONGODB_URI`-তে দিন। App transaction ব্যবহার করে, তাই Atlas cluster replica-set compatible হতে হবে।
- **SSLCommerz:** sandbox test-এর জন্য `SSLCOMMERZ_STORE_ID`, `SSLCOMMERZ_STORE_PASSWORD` এবং `SSLCOMMERZ_SANDBOX=true` configure করুন। না দিলে COD ব্যবহার করা যাবে।

## সমস্যা হলে

- Port busy: 5000 বা 5173 ব্যবহার করা process বন্ধ করুন। Frontend port ইচ্ছাকৃতভাবে স্থির রাখা হয়েছে।
- Database connection/transaction error: MongoDB healthy কি না দেখুন (`docker compose ps`); URI-তে `replicaSet=rs0` আছে কি না নিশ্চিত করুন।
- Browser CORS error: `CLIENT_URL` ও `CORS_ORIGINS`-এ `http://localhost:5173` রাখুন এবং backend restart করুন।
- Email auth error: Resend API key, verified sending domain, `RESEND_FROM`, এবং Render-এর environment variables যাচাই করুন। `gmail.com`/`yahoo.com`-এর মতো provider domain sender হিসেবে verify করা যায় না।

App বন্ধ করতে `npm run db:down` চালালে local MongoDB container বন্ধ হবে; named volume-এ database data থাকবে।
