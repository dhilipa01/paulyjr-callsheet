# Changelog

All notable changes to this project are listed here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added
- Stage 0, the plan: README, roadmap, reference, set-up and manual-check documents.
- `supabase/schema.sql`: the `sheets` and `share_tokens` tables, with row-level security on and no public access.
- `examples/seed.json`: a sample sheet for scene 31B, with fictional contact details.
- Stage 1, the first deploy: a Vite and React shell, a Hono API with `GET /api/health` that checks the database and row-level security, and `robots.txt`.
- `vercel.json`: a content security policy, HSTS, `nosniff`, `no-referrer`, a permissions policy, and `noindex` on `/s/*` and `/api/*`.
