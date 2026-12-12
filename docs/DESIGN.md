# Design

How the call sheet looks and moves, and why. The decisions here are the ones the interface is checked against.

## The question every screen answers

> When and where do I need to be, and who do I call?

Everything on the sheet serves that question, in that order: the general call time, the place, the schedule, then people and their numbers. The design starts from the answer, not from components.

## Who uses it

| Person | Where | What they need |
|---|---|---|
| Crew or cast member | On a phone, often outdoors, early, on a weak signal, with one hand free | Their time, the place, a number to call |
| First assistant director or producer | Phone or laptop | Change a time, see that it reached everyone |
| Production office | Desktop and printer | A clean A4 page that holds together |

The phone view is the main design. The editor and the print layout follow from it.

## Design language

Four registers, each with a place where it applies and a place where it does not.

| Register | Applies to | Does not apply to |
|---|---|---|
| Industrial precision | Schedule, talent and crew tables: a strict grid, aligned times, no ornament | Headings and the title block |
| Editorial | The title block and section headings: a clear type scale, generous hierarchy | Table cells |
| Scientific | Weather, sunrise and sunset: plain numbers with units and a credited source | Anything decorative |
| Cinematic | Motion only, and sparingly: the general call time arriving | Layout, colour and copy |

Three review lenses, used to check work and never as personas to imitate:

- **Focus (Deakins).** One thing dominates each view. On the sheet it is the general call time. The eye should travel from it downward without detours.
- **Restraint (Villeneuve).** Atmosphere comes from type, paper tone and space. No effects added for texture.
- **Alignment and rhythm (Anderson).** Columns line up across sections, spacing repeats, the title block is symmetrical.

## Rules

1. **Nothing animates because animation exists.** Each motion has one job: Entrance, Focus, Reveal, Exit, Hierarchy or Eye guidance. Only `transform` and `opacity` animate. Durations come from tokens. Reduced motion shows the final state immediately.
2. **Colour carries meaning, never decoration.** Navy and paper are structure. Three semantic colours exist: night (a night scene), attention (the next row, a change) and alert (a draft). Nothing else is coloured.
3. **One primary action per screen.** The viewer has none, because it is for reading. The editor has Save. The share dialog has Copy link.
4. **Density serves scanning.** One scene is one row. The time comes first and is aligned. Tables become cards on a phone and never scroll sideways.
5. **No unlabelled icons and no emoji as icons.** Actions show a word. Icons are SVG and decorative ones are hidden from screen readers.
6. **Scales, not values.** Spacing is 4, 8, 12, 16, 24, 32 and 48. Type is 12, 14, 16, 18, 24, 32 and 48. Corners are one small radius. Shadows are used only on dialogs.
7. **Contrast and targets.** Text, including muted text, keeps 4.5:1. Touch targets are at least 44 px with 8 px between them.[^wcag]
8. **A section may be hidden, and the layout closes up.** Hidden sections leave no gap.
9. **Every expander shows a chevron at the end of its control**, pointing down when closed and up when open. The state is also exposed through `aria-expanded`, and the chevron is decorative.

### Anti-patterns checked at review

A review fails on any of these: decorative gradients without hierarchy, colour used as decoration, glass effects that cost legibility, oversized cards that waste a screen, equal weight for unequal importance, animations that compete with the content, inconsistent spacing, low-contrast secondary text, a view with no clear primary action, generic illustrations in place of real content, excess shadows, tables that do not support scanning, icons without labels, decorative numbers with no use, mixed component styles, and a call to action that interrupts reading.

### Borrow, do not borrow, how

| Source | Borrow | Do not borrow | How it is built |
|---|---|---|---|
| Call-sheet walkthroughs studied for this project | Section order (header, key times, schedule, talent, extras, crew), time-first rows, O/C for on call, department bars, tap a person for call, SMS and email | Seven-column tables on a phone, tiny grey text, toolbars that cover content | Subgrid tables from 40 rem, cards below, 44 px actions |
| The project's own research notes | A DRAFT watermark on printed pages, copy as text, hiding a section | Live merge and review tooling | A watermark layer, a text export later, the `hidden` field |
| A UI design database[^db] | Swiss-style minimalism, a legibility-first typeface, subtle motion, cards for tables on mobile | A marketing-page structure with a sales call to action | Atkinson Hyperlegible, small motion tokens |

## Tokens

- **Type:** Atkinson Hyperlegible Next for text and Atkinson Hyperlegible Mono for times, so that a column of times lines up like a printed schedule. Both are self-hosted.
- **Colour:** ink `#14213d`, muted ink `#3a4a66`, paper `#fbfaf7`, rule `#d9dde6`, with a dark scheme. Night, attention and alert as above.
- **Motion:** 120 ms, 200 ms and 320 ms, with one ease-out curve.

## How the design is tested

There are no real users here, so the tests are ones we can run ourselves and record:

1. **Five-second test.** A screenshot is shown for five seconds, then one question is asked, such as "what time is the first shot, and where?" The answer and the time it took are written down.
2. **Task test.** A task is set, such as "find the phone number of the director of photography", and counted in taps and screens scrolled.
3. **Measures.** Rows visible on a 375 by 812 screen, taps to a phone number, contrast, and whether it still reads in print.

| Experiment | A | B | Decides |
|---|---|---|---|
| E1 Schedule on a phone | Cards, the time large at the start of each | Compact rows on a vertical time rail | Which is faster to scan |
| E2 Crew on a phone | Departments as collapsible groups | One flat list with sticky department headings | Which reaches a number sooner |
| E3 Time typeface | Text face with tabular figures | Monospace face | Which aligns and reads better |

Results and the choice made go in the decision log below.

### Decision log

| Experiment | Result | Chosen | Date |
|---|---|---|---|
| E1 | On a busy day the rail showed about nine entries on a first phone screen against six for cards, and its vertical rule carries the eye down the day | B, the rail | 2026-12-12 |
| E2 | Groups show every department in one screen; the flat list shows more people but hides the structure. The owner preferred groups, on condition that each shows a chevron | A, collapsible groups with a chevron | 2026-12-12 |
| E3 | Both faces align. A desk review favoured the text face, because the mono face spaces the colon wide, but the owner chose mono for its printed-schedule look | B, the mono face | 2026-12-12 |

The pairs as they were shown, at phone size (A on the left, B on the right):

![E1: the schedule as cards on the left and as a time rail on the right](media/experiments/E1-schedule.png)

![E2: the crew as collapsible department groups on the left and as a flat list on the right](media/experiments/E2-crew.png)

![E3: times in the text face on the left and in the monospace face on the right](media/experiments/E3-time-typeface.png)

## Sharing, search and maps

- **Titles and descriptions.** Each page has its own title: the landing page has a fixed one, and a sheet is titled from its own content (`Title · Day 1 of 2 · date`), which also names the saved PDF. The landing page has a meta description.
- **Search.** Sheets are never indexed: `noindex` and `robots.txt`. Only the landing page is indexable, and it carries structured data of type `WebApplication`.
- **Share image.** One fixed, generic image. A sheet link never shows sheet content in a preview, because the link carries its token after the `#` and previews do not see it.
- **Maps and directions.** A location offers one Get directions button. It opens Apple Maps in Safari and Google Maps in other browsers, is built from the stored coordinates and is checked against the URL allowlist. OpenStreetMap is only used behind the scenes for place search and is never offered to viewers.
- **Alt text.** Informative images have text alternatives. Decorative ones are hidden from assistive technology. The brand badge and the watermark are decorative.

## Watermark

Two decorative layers, hidden from assistive technology, drawn behind the content, never intercepting taps, and kept faint enough that text contrast stays at 4.5:1.

- **Brand.** The sheet's `issuer` text (the sample uses `PaulyJr`, a fictional brand) as a diagonal tile on the printed pages and the sheet view.
- **Draft.** The word DRAFT on every printed page while `doc.draft` is true.

Both print with `print-color-adjust: exact`.

[^wcag]: W3C, "Understanding Success Criterion 2.5.8: Target Size (Minimum)", WCAG 2.2. https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html. Accessed 2026-12-12. Cited because it sets the 24 by 24 CSS pixel minimum that this project exceeds with 44 px targets, and because 4.5:1 is the text contrast minimum used throughout.
[^db]: UI/UX Pro Max design database, queried 2026-12-12 for a mobile-first utility product. Cited for its Swiss-style, Atkinson Hyperlegible and card-over-table recommendations. Its marketing-page pattern was set aside.
