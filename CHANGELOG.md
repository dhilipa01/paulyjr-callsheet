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

### Changed
- TypeScript is pinned to 6.0, because typescript-eslint does not support TypeScript 7 yet.
