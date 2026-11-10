# ORBIT Hub

Digital design marketplace (UI8-inspired) built with React + Vite + Bootstrap 5. Backend: Node.js + Express + MongoDB.

## Frontend

```bash
npm install
npm run dev
```

Open http://localhost:5173

For Google sign-in, set `VITE_GOOGLE_CLIENT_ID` in the root `.env` file and add
`http://localhost:5173` to **Authorized JavaScript origins** for that OAuth client
in Google Cloud Console. The Vite dev server is pinned to port 5173 so the origin
stays consistent. If you access the app through another hostname or IP address,
add that exact origin as well.

## Backend

```bash
cd server
npm install
cp .env.example .env
npm run dev
```

API: http://localhost:5000

The admin Notifications page sends announcements to active registered email addresses
using BCC batches. Account sign-in verification emails are sent to the individual
account's email address. Configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`,
and `SMTP_FROM` in `server/.env` before sending.

### Live marketplace setup

- Configure a strong `JWT_SECRET` and add the administrator's exact email address to
  `ADMIN_EMAILS` (comma-separated). New accounts using those addresses receive the
  admin role; never grant admin by a name or email substring.
- Set `ORBIT_APP_URL` and `FRONTEND_URL` to the public HTTPS website address. Live
  checkout intentionally refuses localhost or unencrypted URLs.
- Add Stripe **live-mode** secret and webhook signing keys to `server/.env`. In the
  Stripe Dashboard, register `https://your-public-domain.example/api/stripe-webhook`
  for `checkout.session.completed`, `checkout.session.expired`,
  `checkout.session.async_payment_succeeded`, and
  `checkout.session.async_payment_failed`. Do not put secret keys in frontend
  variables or commit them.
- Product records and upload files are required before an item can be purchased.
  Admins can upload a product image and ZIP package from the product editor; ZIPs
  are only served through an authenticated purchase download.
- For hosted file storage, set `AWS_BUCKET_NAME` and `AWS_REGION` in
  `server/.env` and provide AWS credentials through an IAM role or
  `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY`. The bucket should remain private;
  UI8 does not publish its storage provider, so this uses standard S3-compatible
  object storage rather than claiming to use UI8's internal service. The server
  signs short-lived image URLs and streams purchased ZIPs only after
  checking ownership. Grant the server role `s3:PutObject` and `s3:GetObject` on
  the bucket's `media/*` and `packages/*` keys. Set `AWS_S3_ENDPOINT` for an
  S3-compatible provider. Without a bucket configured, development continues to
  use `server/uploads/`. Running the seed with object storage configured migrates
  existing local product images and packages, and generates managed starter ZIPs
  in the bucket.
- Catalog entries without a live demo URL show a category-based visual concept
  preview with desktop, tablet, and mobile layouts. The preview is illustrative;
  the uploaded product package is the final source of truth.
- Run `cd server && npm run seed` to add missing starter catalog listings and
  generate a downloadable ZIP for each seeded listing that has no package yet.
  The seed is idempotent, does not delete existing products, and preserves
  existing admin-uploaded packages. Without a configured bucket, generated ZIPs
  are stored in the ignored `server/uploads/` directory; with object storage,
  they   are stored under the private `packages/` bucket prefix. Each generated listing
  has its own palette, typography, component treatment, and product-specific page
  copy, as well as
  layouts and interactions matched to its type: portfolio project filters and
  lightboxes, a persistent demo shop basket, restaurant menu switching, searchable
  journal stories, icon galleries, booking or enrollment inquiries, searchable
  dashboards with CSV export, event or product landing pages, and mobile or
  design-system prototypes. Contact and reservation forms open a prepared
  email; they do not submit to a backend. Shop, dashboard, and finance data are
  local demo data, not real payments or private records. Product images use
  remote image URLs and need internet access unless replaced with licensed local
  assets. Run the seed again to create refreshed versioned starter packages while
  preserving admin-uploaded ZIPs.

The local checkout UI is not a payment simulator. Without live Stripe keys, a webhook
secret, and a public HTTPS site URL, paid checkout is disabled. Free products can be
added to a user's downloads once a matching published product record exists.

## Build

```bash
npm run build
npm run preview
```

## Notes

- The catalog, purchases, and downloads use the backend API. Guest favorites and
  cart contents are kept in localStorage; signed-in favorites are synchronized
  with the account.
- Customers with a completed purchase can submit a product review. Reviews remain
  hidden until an administrator approves them.
- Product and category management is persisted in MongoDB. Published products need
  a ZIP package; generated starter packages and admin-uploaded packages are served
  only through authenticated purchase downloads. Generated downloads are complete,
  editable front-end starters, but they do not include a production backend,
  payment processing, or native Figma documents. Connect those services and replace
  sample content before using a site for real customers or transactions.
- Profile names and passwords can be updated from Settings. Two-factor
  authentication, session revocation, account deletion, and saved billing methods
  are not currently supported.
- Admin access: configure the exact administrator email in `server/.env` as
  `ADMIN_EMAILS`. Email substrings never grant administrator access.
- Brand colors: Cyan/Teal primary, near-black background, off-white text.
- MongoDB must be running or use Atlas URI in .env.
