# Setup

Rules from the services the app calls, and the checklist for the first deploy. Read this at set-up.

## MET Norway weather

Checked on 2026-12-12 against the terms of service, the licence page and the Locationforecast 2.0 documentation.[^met]

- [ ] Send an identifying `User-Agent` on every request: the app name and a real contact, for example `PaulyJrCallsheet/0.1 you@example.com`. A missing or made-up one is answered with 403 and can lead to a permanent ban.
- [ ] Call MET only from the server route. The browser never calls it.
- [ ] Cut latitude and longitude to at most four decimals. Five or more is answered with 403.
- [ ] Cache by the truncated coordinates. Respect the `Expires` header and send `If-Modified-Since`. Outside the Nordic region, do not repeat an identical request within three hours.
- [ ] Do not poll, and do not refresh on every page view. Fetch when a sheet is published or when the user presses Refresh weather. Add random jitter to any scheduled job.
- [ ] Ask only for dates within the nine-day forecast. Beyond that, show "Tbd".
- [ ] Stay under 20 requests a second for the whole app.
- [ ] On 403 or 429, stop and back off.
- [ ] Credit MET Norway on the sheet footer and in the README: "Based on data from MET Norway", under CC BY 4.0. Say when the data was changed.
- [ ] The weather icons are MIT-licensed. Use them or draw new ones.
- [ ] The fallback, Open-Meteo, is free only for non-commercial use, and requests from shared hosting such as Vercel may be limited early.[^openmeteo]

## Place search

The default is the public OpenStreetMap Nominatim service.[^nominatim]

- [ ] Read the endpoint from an environment variable (`GEOCODER_URL`). The policy says the app must be able to switch provider without a code change.
- [ ] One request a second at most, for the whole app. Search only when the user presses Enter or the button. No autocomplete.
- [ ] Send an identifying `User-Agent`, never a library default.
- [ ] The server route sends `Cache-Control: s-maxage=86400` and never repeats an identical query.
- [ ] Show "© OpenStreetMap contributors" wherever a place or a map link appears.
- [ ] No bulk, grid or periodic geocoding.
- [ ] For heavy or commercial use, leave the public service. Use a paid provider or self-host.
- [ ] If the search fails, the sheet still saves and the weather shows "Tbd".

## First deploy

- [ ] A Vercel project and a Supabase project in nearby regions.
- [ ] Environment variables: `DATABASE_URL` (the Supabase transaction pooler string, server only, never with a `VITE_` prefix, stored in Vercel as a sensitive variable), `MET_USER_AGENT`, `GEOCODER_URL`.
- [ ] Supabase: switch the Data API off, switch automatic RLS on, and choose an alphanumeric database password. A password with characters such as `/`, `=` or `>` must be percent-encoded inside the URL, because Node's URL parser is stricter than `psql`.
- [ ] Server code that Node runs as an ES module needs explicit `.js` extensions on relative imports (`'./adapters/db.js'`). Without them the Vercel function fails with `ERR_MODULE_NOT_FOUND`.
- [ ] Security headers and a content security policy live on the first deploy: `default-src 'self'`, `connect-src 'self'`, `frame-ancestors 'none'`, `base-uri 'self'`, `form-action 'self'`, no inline scripts, HSTS, `nosniff`, a restrictive `Permissions-Policy`.
- [ ] `robots.txt` with `Disallow: /s/` and `Disallow: /api/`, plus `X-Robots-Tag: noindex, nofollow` and `Referrer-Policy: no-referrer` on `/s/*`.
- [ ] A health route that reads the database. The anon key must get nothing from the REST API, because row-level security is on and there are no policies.
- [ ] A scheduled request so that a free Supabase project does not pause. Check the current policy.
- [ ] Deployment protection on preview URLs.

[^met]: Norwegian Meteorological Institute, "Terms of Service", "Licensing and Data Policy" and "Locationforecast 2.0". https://api.met.no/doc/TermsOfService. Accessed 2026-12-12. Cited for every rule in the MET list above. The crediting text is on https://www.met.no/en/free-meteorological-data/Licensing-and-crediting.
[^openmeteo]: Open-Meteo, "Terms of Use". https://open-meteo.com/en/terms. Accessed 2026-12-12. Cited because the free tier is limited to non-commercial use and the page warns that Vercel and similar hosts may be rate-limited earlier.
[^nominatim]: OpenStreetMap Foundation, "Nominatim Usage Policy". https://operations.osmfoundation.org/policies/nominatim/. Accessed 2026-12-12. Cited for the one-request-a-second limit, the identification and attribution rules, the ban on autocomplete and the caching advice.

## Connect Vercel to GitHub

- [ ] GitHub: Settings, Applications, Installed GitHub Apps, Vercel, Configure, and give it access to the repository.
- [ ] Vercel: the project's Settings, Git, Connected Git Repository. Production branch is `main`.
- [ ] Open a pull request. A preview deployment should appear on it within a minute. Merging to `main` deploys to production.
- [ ] Node version: set to 22.x in Settings, General, to match `engines.node`.
