# Roadmap

The project is built in stages. Each stage is a branch merged into `main` and marked with a tag, so the history reads in order.

| Stage | Contents | Tag | Status |
|---|---|---|---|
| 0 | Plan, documentation, database schema, sample sheet | `stage-0-plan` | Done |
| 1 | First deploy: app shell, security headers, `robots.txt`, a health route that reads the database | `stage-1-deploy` | Done |
| 2 | Types, the time model and its sort, first test, continuous integration | `stage-2-core` | Done |
| 3 | Read-only sheet view from the sample, desktop and mobile grid, hero graphics and watermarks, design experiments | `stage-3-view` | Done |
| 4 | Editor, print, link API and share dialog together: browser saving, a bottom-sheet editor on a phone, A4 print with page breaks, view, privileged and edit links with revoke, SMS, email, WhatsApp and copied text | `stage-4-editor` | Done |
| 5 | Reorder, attachments, live polling, weather, place search, share image, print headers | `stage-5-extras` | In review |
| 8 | Weather, sunrise and sunset, place search | `stage-8-geo` | |
| 9 | Live updates: polling first, then a Broadcast ping | `stage-9-live` | |
| 10 | Manual check pass, final documentation | `v1.0` | |

## Decided

- No accounts. Access comes from random link tokens, 128 bits each, stored only as SHA-256 hashes.
- The server returns data by tier. Phones and emails live in a separate `private` column that a view link never reads.
- Encryption in transit is TLS 1.3 from the hosts. The project writes no cryptography of its own beyond hashing tokens.
- Times are whole minutes from midnight of the sheet date, so a night shoot sorts correctly. O/C sorts last.
- Print is CSS: A4 portrait, saved as PDF from the print dialog.
- Place search uses OpenStreetMap's Nominatim on a search button, never as autocomplete. The endpoint comes from an environment variable so it can be swapped.
- Weather comes from MET Norway through the project's own server route. Sunrise and sunset are computed on the device. Dates beyond the nine-day forecast show "Tbd".
- Live updates start as polling of the sheet revision. A Supabase Broadcast ping that carries no data follows if time allows.
- The sample sheet is mock data.
- Stack: Vite, React and TypeScript for the app, and Hono for the API as one Vercel function behind `/api/*`. The share token sits after the `#`, so the sheet page has to render in the browser.
- The server reaches Postgres through the Supabase transaction pooler with the `postgres` package. The Supabase Data API is switched off, so no REST surface exists (see `docs/SETUP.md`).
- TypeScript is pinned to 6.0 because typescript-eslint does not support TypeScript 7 yet. Dependabot ignores major and minor TypeScript updates until it does.
- Lint enforces the layer boundaries: `core` imports nothing from the other layers, `web` never imports `server`, and relative imports in `core`, `server` and `api` carry a `.js` extension.
- Stage branches are named `feat/stage-N-name`, so that they never share a name with the stage tag.

## Open

- Whether the optional Broadcast ping in stage 9 fits the time left.

## Not planned

- Accounts, passwords or sign-in with a third party.
- WebSockets on Vercel Functions, which are in beta.
- A PDF library. Print to PDF from the browser instead.
