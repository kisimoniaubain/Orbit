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
- Run `cd server && npm run seed` only for an empty database. It adds the starter
  catalog without deleting existing products. Starter listings do not include
  deliverable packages and cannot be purchased until an admin uploads one.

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
  an uploaded ZIP package; preview pages never expose that package directly.
- Profile names and passwords can be updated from Settings. Two-factor
  authentication, session revocation, account deletion, and saved billing methods
  are not currently supported.
- Admin access: configure the exact administrator email in `server/.env` as
  `ADMIN_EMAILS`. Email substrings never grant administrator access.
- Brand colors: Cyan/Teal primary, near-black background, off-white text.
- MongoDB must be running or use Atlas URI in .env.
