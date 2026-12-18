# Umucyo Service Marketplace

A Cloudflare Worker with static assets and a D1 database, using the existing `umucyo` Worker name. It includes separate customer, seller, and super-admin portals. Customers can request the six existing Umucyo services; sellers can publish offers and handle bookings; administrators manage accounts, listings, and bookings. Payments are arranged offline.

## Run locally

1. Install dependencies: `npm install`.
2. Create a D1 database: `npx wrangler d1 create umucyo-marketplace`.
3. Copy the database ID from Wrangler's output into `wrangler.jsonc`, replacing `REPLACE_WITH_D1_DATABASE_ID`.
4. Apply the schema and seed services: `npm run db:migrate:local`.
5. Copy `.dev.vars.example` to `.dev.vars` and set a long, unique `BOOTSTRAP_ADMIN_KEY`.
6. Start the site: `npm run dev`.
7. Open `/admin-portal.html` to create the first super-admin, then sign in at `/portal.html`.

The local D1 database is stored in `.wrangler/` and is not committed.

## Deploy to Cloudflare Workers

1. Create a D1 database in Cloudflare or run `npx wrangler d1 create umucyo-marketplace`.
2. Set its database ID in `wrangler.jsonc`, replacing `REPLACE_WITH_D1_DATABASE_ID`.
3. Apply the production schema: `npm run db:migrate:remote`.
4. Add the one-time setup key: `npx wrangler secret put BOOTSTRAP_ADMIN_KEY`. Use a long random value and do not commit it.
5. In the existing `umucyo` Workers Builds project, use `/` as the root, no build command, and `npx wrangler deploy` as the deploy command. The GitHub push will then build and deploy using the Worker config.
6. Visit `/admin-portal.html`, create the first super-admin, and remove the bootstrap secret with `npx wrangler secret delete BOOTSTRAP_ADMIN_KEY`.

The worker's D1 binding and static asset configuration are defined in `wrangler.jsonc`. The `.assetsignore` file prevents Worker source, migrations, and local configuration from being served as public assets.

## Portals

- `/portal.html`: customer registration and sign-in. New accounts are customers; only an administrator can grant seller access.
- `/customer-portal.html`: browse services, request bookings, and cancel pending requests.
- `/seller-portal.html`: publish service offers and manage requests for those offers.
- `/admin-portal.html`: one-time first-admin setup, then account, listing, and booking administration.

The API enforces account roles and ownership on the server. Sessions use `HttpOnly`, `SameSite=Lax` cookies; passwords are salted and hashed with PBKDF2. Do not expose the bootstrap key or change the D1 binding to a public client-side credential.

## Current MVP limits

This version supports booking requests, not online payments. It does not yet include email verification, password reset, or multi-factor authentication; add those before using it for sensitive or high-value transactions. Booking dates and prices are requests/labels only, and the provider must confirm them with the customer.

## Existing site customization

Edit the `SITE` block and `SERVICES` list in `js/main.js` to update the brand and public service descriptions. Change the palette in `css/styles.css`.
