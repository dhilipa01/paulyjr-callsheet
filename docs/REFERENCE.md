# Reference

## Time model

A time is one of three kinds:

| Kind | JSON | Meaning |
|---|---|---|
| Time | `{ "k": "t", "m": 450 }` | `m` is minutes from 00:00 of the sheet date, from 0 to 2879. 450 is 7:30 AM and 1500 is 1:00 AM the next day. |
| On call | `{ "k": "oc" }` | Be available, with no set time. Shown as O/C. |
| None | `{ "k": "-" }` | No call. Shown as a dash. |

Rows sort by kind first (times, then O/C, then none) and then by `m`. The AM/PM or 24-hour display is a setting of the viewer. It does not change what is stored.

## Sheet

A sheet is two JSON objects in one row of `sheets`.

`doc` is the public content: `title`, `subtitle`, `issuer`, `date` (ISO `YYYY-MM-DD`), `dayNo`, `dayTotal`, `generalCall`, `note`, `weather`, `keyTimes`, `locations`, `scenes`, `talent`, `extras`, `crew`, `instructions`, `hidden` (sections left out of the output), `draft` and `mock`. `examples/seed.json` shows every field.

`instructions` is the Special Instructions table: up to 40 rows of `{ id, dept, notes }`, with `dept` 1 to 120 characters, `notes` 1 to 500 characters and ids unique within the list. `hidden` may name `schedule`, `talent`, `extras`, `crew` or `instructions`; the `view` and `priv` projections empty a hidden section (hero crew stay), while `edit` keeps everything.

`src/core/totals.ts` holds pure helpers: `totalExtras(doc)` sums extras quantities, `countOf(doc, section)` counts rows (for `scenes`, only rows of kind `scene`), and `crewByDepartment(doc)` groups crew by department in order of first appearance.

`private` maps a person's id to `{ "phone", "email" }`. A person is a talent or crew row. Only the privileged and edit links ever read it.

A crew row with `"hero": true` appears in the contact block at the top of the sheet. A scene row has a `kind`: `scene`, `note` (load-in, lunch, wrap) or `move`.

Limits set in the schema: `doc` under 200 000 bytes and `private` under 50 000 bytes.

## Links

The link is `/s/<sheet id>#<token>`. The token is 16 random bytes, written in base64url. The page reads it from the fragment and sends it to the API in an `Authorization` header. The database stores `sha256(token)` and never the token.

| Tier | Reads | Writes |
|---|---|---|
| `view` | `doc` | nothing |
| `priv` | `doc` and `private` | nothing |
| `edit` | `doc`, `private` and `rev` | `doc`, `private`, and links |

A token can have a use limit (`uses_left`), an expiry (`expires_at`) and a revoke time (`revoked_at`). Using a limited token is a single atomic update, shown at the end of `supabase/schema.sql`.

## Planned API

All routes sit under `/api` and answer JSON.

| Route | Needs | Does |
|---|---|---|
| `POST /sheets` | nothing, rate limited | Creates a sheet and returns its first edit token once |
| `GET /sheets/:id` | any token | Returns the data for that token's tier. `?rev=N` answers 304 when nothing changed |
| `PUT /sheets/:id` | edit token | Saves `doc` and `private`. A stale `rev` answers 409 |
| `POST /sheets/:id/tokens` | edit token | Makes a new token with a tier, use limit and expiry, and returns it once |
| `DELETE /sheets/:id/tokens/:tokenId` | edit token | Revokes a token |
| `GET /places?q=` | nothing, 30 an hour per address | Searches OpenStreetMap (Nominatim) through the server. `q` is 2 to 120 characters, optional `countrycodes` such as `in`. Answers `{ results: [{ name, address, lat, lon }], attribution }` with at most 5 results and positions to 4 decimals. Cached 24 hours, one upstream call a second. Upstream trouble answers 503 `{ unavailable: true, reason: 'upstream', attribution }` |
| `GET /weather?lat=&lon=&date=` | nothing, 60 an hour per address | Returns one day from MET Norway through the server. `date` is `YYYY-MM-DD`, optional `offset` is the zone offset in minutes (default 330). Answers `{ hi, lo, sym?, src: 'met', fetchedAt, credit }`, with `sym` one of `clear`, `partlycloudy`, `cloudy`, `rain`. A date in the past or beyond the nine-day horizon answers 404 `{ unavailable: true, reason: 'horizon' }`; upstream trouble answers 503 `{ unavailable: true, reason: 'upstream' }`. Coordinates are truncated to 4 decimals and cached by them |
