<div align="center">

# PaulyJr call sheet

Build a call sheet once, then share it as a link that opens cleanly on any phone.

A small web app for film shoots: general call, schedule, talent, extras and crew, in time order.

[![Licence](https://img.shields.io/badge/licence-MIT-3A4A66?style=flat-square&labelColor=14213D)](LICENSE)

</div>

```text
BETHLEHEM KUDUMBA UNIT · Scene 31B · Mon 16 Mar 2026 · Day 1 of 2
General call 8:00 AM    Crew 7:30 AM    Talent 8:30 AM    Est. wrap 5:30 PM

Time     Sc   Description                                            D/N  Cast
7:30 AM  -    Equipment load-in and set-up at the foot of the steps
9:00 AM  31B  EXT. CHURCH STEPS. Justin drops Ashley by car;         D    Justin, Ashley
              she climbs the winding stairs, elated.
1:00 PM  -    Lunch
5:30 PM  -    Wrap and clear the site
O/C      -    Producers' set visit
```

The sample is made up. The film, the cast and the location come from public sources, but the date, the times and every phone number and email are fictional. See [Sample data](#sample-data).

> Status: stage 3. The sheet screens (everything a person sees when they open a link) are built and read from the sample sheet, on top of the tested core rules. Creating, editing, publishing and sharing a sheet are not built yet. See the [roadmap](docs/ROADMAP.md).

<p align="center">
  <img src="docs/media/stage-3-phone.png" alt="The sheet on a phone: a hexagon badge reading BKU, the title Bethlehem Kudumba Unit, the general call time 8:00 AM, and a timeline of the day with the first shot marked" width="300">
  <img src="docs/media/stage-3-phone-crew.png" alt="The crew section on a phone: department bars with a chevron at the right end, the open Production group listing six people with call times and a Contact button each" width="300">
</p>

<p align="center">
  <img src="docs/media/stage-3-desktop.png" alt="The sheet on a desktop: issuer, title and date across the top, key contacts on the left, the general call time in the centre, weather on the right, and the day timeline below" width="640">
</p>

## Why

A call sheet tells everyone on a shoot where to be and when. It usually travels as a PDF that is out of date within a day, and it either shows every phone number to everyone or none at all. This project aims for one clean sheet that anyone can open on a phone, always in time order, with contact details shown only to the people who should see them, and a print layout that saves to PDF.

## Features

Planned, by stage. The sheet screens are built (read-only, from the sample). Creating, editing, publishing, sharing and printing are not.

- Shoot day set-up: date, location, general call and the key times (crew, talent, breakfast, lunch, wrap).
- A schedule with scene, description, day or night, cast and location. A call time is a time of day or O/C (on call). Times after midnight on a night shoot sort after the evening ones.
- Talent with pick-up, call and on-set times, extras with a quantity, and crew grouped by department.
- Phones and emails are private fields. They are never in the data a plain view link receives.
- Three kinds of link: view, privileged view (sees contacts) and edit. A link can be revoked, limited to one use or given an expiry.
- Saved in the browser while you work. No account and no sign-in.
- Print layout for A4 with page breaks, saved as PDF from the print dialog.
- Place search from OpenStreetMap,[^nominatim] a forecast from MET Norway[^met] and sunrise and sunset worked out on the device.
- Share by SMS, email, WhatsApp or as copied text.
- Updates reach open sheets without a reload.[^realtime]

## How sharing works

Each sheet has random 128-bit tokens, one for each kind of link. The link is `/s/<sheet id>#<token>`. The part after `#` is never sent to a server, so a message preview cannot use up a one-time link. The database keeps only a SHA-256 hash of each token. The server decides what to return from the token it receives:

| Link | Receives | Can change the sheet |
|---|---|---|
| View | Public content | No |
| Privileged view | Public content and contact details | No |
| Edit | Everything, and can create or revoke links | Yes |

A person who holds a view link can only share that view link, because the server never stores the other tokens, only their hashes. Details are in [docs/REFERENCE.md](docs/REFERENCE.md).

## Sample data

`examples/seed.json` is the sample sheet. The film is *Bethlehem Kudumba Unit* (2026). Names of the cast and crew come from public credit pages. Scene 31B is the church steps beat, shot at Christ the King Monastery Parish Church in Karukutty according to press reports. The shoot ran from January to May 2026. Which scene was filmed on which day is not public, so the date and every time on the sample sheet are invented. All phone numbers use `+91 90000 000NN` and all emails use `@mock.test`, a reserved domain. The file lists its sources.

## Documentation

- [Roadmap](docs/ROADMAP.md): the stages, what is decided and what is open.
- [Reference](docs/REFERENCE.md): the data model, the time model, the links and the planned API.
- [Setup](docs/SETUP.md): rules from the services the app will call, and the first-deploy checklist.
- [Verify manually](docs/VERIFY_MANUALLY.md): checks that cannot be automated.

## Development

Node 22 or newer is required (see `.nvmrc`). Copy `.env.example` to `.env`, set `DATABASE_URL`, then:

```bash
npm install
npm run typecheck
npm run lint
npm test
npm run build
```

```text
src/core/      pure TypeScript: time model, sheet schema, who sees what, URL allowlist
src/server/    the Hono API: routes, and adapters for outside services
src/web/       the React app
api/           mounts the API as the one Vercel function behind /api/*
docs/          reference, roadmap, set-up and manual-check lists
examples/      the sample sheet, seed.json
supabase/      the database schema, schema.sql
```

The dependency rule: `web` and `server` may import `core`, `core` imports nothing, and `web` reaches `server` only over HTTP. Lint enforces these rules.

## Contributing

Open an issue before a large change. Start commit messages with `feat:`, `fix:`, `docs:`, `chore:`, `ci:` or `refactor:`.

## Licence

MIT. See [LICENSE](LICENSE).

[^nominatim]: OpenStreetMap Foundation, "Nominatim Usage Policy". https://operations.osmfoundation.org/policies/nominatim/. Accessed 2026-12-12. Cited because it sets the limits the app has to keep: one request a second, an identifying User-Agent, attribution, no autocomplete, and user-triggered searches only.
[^met]: Norwegian Meteorological Institute, "Terms of Service" and "Licensing and Data Policy", api.met.no. https://api.met.no/doc/TermsOfService. Accessed 2026-12-12. Cited because the data is free to use under CC BY 4.0 and NLOD 2.0 with credit to MET Norway, and because the terms require an identifying User-Agent, coordinates cut to four decimals, caching, and requests from a server rather than a browser. The forecast reaches nine days ahead.
[^realtime]: Supabase, "Realtime Limits" and "Broadcast". https://supabase.com/docs/guides/realtime/limits. Accessed 2026-12-12. Cited because it gives the free-plan limits (200 connections, 100 messages a second) and shows that a server can send a Broadcast message over REST without holding a connection open. Vercel's WebSocket support is still in beta (https://vercel.com/kb/guide/do-vercel-serverless-functions-support-websocket-connections), which is why the plan starts with polling.
