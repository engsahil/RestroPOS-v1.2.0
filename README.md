# RestroPOS v1.2.0

A lightweight, installable restaurant POS and management application. The project is local-first: business records and accounts are stored in the current browser profile using a versioned `localStorage` JSON document.

## Version 1.2.0

The package, PWA metadata, application UI, and current release docs use version 1.2.0. A small `v1.2.0` label appears at the authentication/setup screen corner and in the application footer. The two Signup password visibility buttons share one state so both fields and icons show or hide together; Login keeps its own visibility toggle.

## Requirements

- Node.js 18.18+ or 20+
- npm 9+
- A modern browser with Web Crypto support (secure context: `localhost` or HTTPS)

## Install and run locally

```bash
unzip RestroPOS-v1.2.0.zip
cd RestroPOS-v1.2.0
npm install
npm run dev
```

Open the local URL printed by Vite (normally `http://localhost:5173`). The first administrator creates the workspace from the Create Account screen and completes the one-time business/logo/theme setup.

## Build and preview

```bash
npm run typecheck
npm run build
npm run preview
```

`npm run build` produces the static application in `dist/`. `npm run preview` serves that production build locally (normally `http://localhost:4173`). The service worker is registered in production builds, not the Vite development server. Install the production preview from a supported browser, load it once successfully, then test offline mode.

To run the included browser smoke suite, first install Chromium with `npx playwright install chromium`, start `npm run preview` in one terminal, then run `npm run test:smoke` in another. Set `BASE_URL` to test a different preview host/port.

## Data, accounts, and backups

- The local database key is `restropos.localdb`. Its JSON includes `schemaVersion`, `appVersion`, and `updatedAt`.
- Passwords are never stored in plaintext. Accounts store a random salt and a PBKDF2-HMAC-SHA-256 hash (210,000 iterations) through the Web Crypto API.
- The first signup becomes the protected administrator. Cashier accounts are created and permissioned by an administrator.
- Accounts, sales, menu data, and settings are local to this browser profile. Separate devices, browsers, and private browsing sessions do not share or synchronize data.
- Export a **Complete application backup** regularly. Backup files contain business data and password hashes; store them somewhere private.
- Restore supports merging without overwriting matching IDs or replacing the current workspace after a confirmation.
- Clearing browser/site data can remove the local workspace. Browser storage quotas vary by platform; failed writes report an error and do not advance the in-memory database.

## Core capabilities

- Local administrator and cashier accounts with module permissions.
- First-run business setup, logo/theme customization, and responsive dashboard.
- POS checkout for dine-in, takeaway, and delivery with variants, quantity controls, item notes, discounts, tax, payments, saved customers, and receipt printing.
- Menu, category/subcategory, customer, inventory, order, delivery, sales, payments, and reporting screens.
- Sales/product/category/customer/inventory import from JSON or CSV with field mapping, preview, validation, duplicate detection, and an import summary.
- CSV exports and a versioned RestroPOS JSON backup.
- Offline application shell, manifest, and installable PWA icon.

## Typography and interface

The approved Group 02 pairing is self-hosted with Plus Jakarta Sans Variable for headings and DM Sans Variable for interface and body text. The local variable WOFF2 files provide real requested weights; the fallback stack includes system and Arabic/Urdu-capable fonts where available. Fonts are copied into the production build and precached with the offline shell. Their OFL notices are in `public/fonts/`; no font package or runtime Google Fonts request is required.

## Technical limitations

- No backend, cloud service, external API, or payment gateway is included. Two devices do not synchronize.
- Inventory is manual. Checkout does not consume ingredient stock because a recipe/ingredient mapping system is not included.
- POS taxes are a configurable percentage and discounts are entered as a percentage; they are not tax/accounting advice.
- Receipts use the browser print dialog; thermal printer drivers and paper cutting are controlled by the device/browser.
- Password hashes cannot be reversed. A cashier password must be reset by an administrator. The app cannot recover a forgotten primary administrator password; protect the local workspace and backups.
- Browser install prompts and offline behavior vary by browser. An already-installed PWA may need reinstalling to pick up a changed custom icon.
- Local storage is synchronous and has browser-specific capacity. Large image uploads are compressed, but keep regular backups and avoid oversized image sets.

## Validation performed for this delivery

- `npm install` completed successfully (0 reported vulnerabilities).
- `npm run typecheck` passed.
- `npm run build` passed and emitted the production HTML, hashed JS/CSS, manifest, offline service worker, images, and self-hosted variable-font assets.
- 58 automated Chromium browser smoke assertions passed on the production preview. Coverage includes the synchronized Signup password eyes, the independent Login toggle, v1.2.0 indicators and metadata, locally loaded fonts and specified weights, setup and core POS/business workflows, imports/exports and backup merge, permission restrictions, responsive layouts, and offline reload/font loading after clearing the browser cache. See [`TESTING.md`](./TESTING.md) for the exact scope.
- Production HTTP smoke checks confirmed the app HTML, manifest version/display mode, service-worker precache list, logo icons, and local hero image are served.
- Physical thermal printer compatibility, iOS/Android home-screen installation, long-duration stress/performance testing, and cross-device synchronization were not tested or claimed.
