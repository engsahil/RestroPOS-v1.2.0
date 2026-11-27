# RestroPOS v1.2.0 QA report

Tested against the production Vite preview build using a fresh Chromium browser context on 2026-11-27. **58 of 58 browser smoke assertions passed** with the included Playwright suite (`npm run test:smoke`). Playwright is a development-only dependency; install the browser separately with `npx playwright install chromium`.

## Verified browser flows

- Signup and login copy, local account creation, first-run business setup, and an initial zero-data dashboard.
- Both Signup password fields start hidden; either accessible eye button reveals/hides both fields and synchronizes both icons/states without losing entered values. Login keeps an independent toggle. v1.2.0 indicators appear on Signup/Login and Setup, plus the app footer.
- Local Plus Jakarta Sans and DM Sans variable-font files load from the same origin; computed authentication weights are Plus Jakarta Sans 800, DM Sans input 400, and DM Sans button 600.
- Workspace typography uses page heading 700, section heading 600, navigation 500, action button 600, metric 600, and table headings/content 500/400. Modal headings, settings navigation, form labels, dropdowns, and actions use their selected weights.
- Category/subcategory creation; product creation with priced variants; adding a selected variant to the POS cart.
- POS checkout, persisted sales history, customer and inventory creation.
- Cashier account creation and login, restricted navigation, and administrator logout/re-login.
- Delivery checkout with partial payment/address, delivery assignment/status, receipt popup, and payment completion.
- CSV sales import keeps its original amount; duplicate and invalid rows are summarized without import. JSON product import maps category and variant data.
- CSV sales export, versioned JSON backup export, and backup merge without duplicating existing transaction IDs.
- Theme persistence and About version display.
- Responsive checks at 1440 px, 1024 px, 768 px, and 390 px; mobile table scrolling, menu open/close, and import dialog bounds.
- Production service worker registration, precaching of the self-hosted font files, offline shell reload, and requested font weights loaded offline after clearing Chromium's browser cache.

## Build and font checks

- `npm run typecheck` — passed.
- `npm run build` — passed.
- An isolated v1.1.0 local-data fixture advanced the application version to 1.2.0 while preserving schema version 1 and existing category/product/customer/inventory record IDs.
- No lint script is configured in `package.json`; lint is not applicable.
- Production HTTP checks confirmed the app, manifest, logo icons, hero photo, and service-worker shell.
- Fontsource package dependencies are removed. The four local variable WOFF2 subsets and OFL notices live in `public/fonts/`; production builds copy the assets and the service worker precaches them.
- No browser page errors or console errors were reported by the smoke suite.

## Not claimed

Physical thermal printer compatibility, actual PWA installation on iOS/Android hardware, browser-specific storage quotas, long-duration stress/performance testing, and cross-device synchronization were not tested. Cross-device synchronization is intentionally not implemented. Recipe-based ingredient deduction and payment gateway processing are also not implemented.
