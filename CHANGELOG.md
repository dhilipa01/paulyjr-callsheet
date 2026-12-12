# Changelog

All notable changes to this project are listed here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added
- Stage 0, the plan: README, roadmap, reference, set-up and manual-check documents.
- `supabase/schema.sql`: the `sheets` and `share_tokens` tables, with row-level security on and no public access.
- `examples/seed.json`: a sample sheet for scene 31B, with fictional contact details.
- Stage 1, the first deploy: a Vite and React shell, a Hono API with `GET /api/health` that checks the database and row-level security, and `robots.txt`.
- `vercel.json`: a content security policy, HSTS, `nosniff`, `no-referrer`, a permissions policy, and `noindex` on `/s/*` and `/api/*`.
- Stage 2, the core, in `src/core`: the call time model (sorting with O/C last and a midnight wrap, and 12-hour or 24-hour formatting), a strict sheet schema with cross-checks and size limits, a tier projection that gives a view link no contact details and fails closed on an unknown tier, and a URL allowlist (`https`, `tel`, `sms`, `mailto`).
- Vitest tests for all of the above, ESLint rules for the layer boundaries and the `.js` import extension, a CI workflow (typecheck, lint, test, build) and npm updates in Dependabot.

- Stage 3, the sheet screens: a hero with a hexagon badge and the general call time; key times; a location with one Get directions button (Apple Maps in Safari, Google Maps elsewhere); the schedule as a time rail on a phone and a table from 48 rem; talent, extras and crew, with collapsible crew departments and a Contact reveal that exists only for privileged links; weather; page titles; and a `PaulyJr` brand watermark plus a DRAFT watermark.
- `docs/DESIGN.md`: the design language, the rules, the anti-pattern list and a log of three experiments with the choices made, with screenshots in `docs/media`.
- Link builders for `tel:`, `sms:`, `mailto:` and map links, all checked against the URL allowlist, with tests.
- A page-level test that a view link carries no phone number, email or contact action anywhere on the page.
- Page metadata on the landing page: a unique title, a description, share-image tags and `WebApplication` structured data.
- Self-hosted Atkinson Hyperlegible Next and Mono fonts.

- Stage 4, the editor: every section is editable in the browser. Times are buttons that open an hour, minute and AM/PM picker with Next day, No call and On call. On wide screens fields sit inline in the table, and on a phone a row opens in a bottom sheet. Rows can be added, moved and removed, a section can be hidden from the sheet, and department notes (special instructions) are a new table. Drafts are saved in the browser with undo.
- Print: an A4 layout with page breaks between rows and the `PaulyJr` watermark on every page, saved as PDF from the print dialog.
- Links: an API to publish a sheet and mint view, privileged and edit tokens (SHA-256 hashed, one-use, expiry, revoke), with an in-memory store for tests and a Postgres store, a rate limit and ETag polling. A viewer page at `/s/<id>#<token>`.
- Share dialog with a recipients list and messages for SMS, email, WhatsApp and copied text.
- The landing page opens the privileged view by default so the demo shows contacts. `?tier=view` shows the plain view.

- Drag to reorder for talent, extras, crew (within a department) and department notes, with the up and down buttons kept as the keyboard route.
- File attachments (PDF, PNG, JPEG, 2 MB each, 8 per sheet) on published sheets, checked by file signature on the server, with an option to show a file only on privileged links. Needs the `sheet_files` table in `supabase/schema.sql`.
- Weather from MET Norway and place search from OpenStreetMap, both called from the server with an identifying User-Agent (`MET_USER_AGENT`, `GEOCODER_URL`), plus sunrise and sunset worked out in `src/core/sun.ts`.
- Live viewer: polls every 5 seconds while the tab is visible, resumes on focus or reconnect, and shows an Updated or Offline status.
- A share image (`public/og.png`) with a script to rebuild it, and a favicon.
- Table headers repeat on every printed page.

### Changed
- TypeScript is pinned to 6.0, because typescript-eslint does not support TypeScript 7 yet.
- Node is pinned to 22.x.
- The wide breakpoint is 40 rem, down from 48 rem.

### Removed
- The day timeline graphic and the OpenStreetMap and second map options on a location.
