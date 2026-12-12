# Verify manually

Checks that tests cannot cover. Tick each one on a real device before the final tag.

## Mobile editor
- [ ] The bottom sheet for one row opens and closes on iOS Safari and Android Chrome, at 375 and 360 pixels wide.
- [ ] The keyboard does not cover the focused field, and Save and Cancel stay reachable.
- [ ] The time picker shows AM/PM and the O/C option, and a saved row sorts into the right place.

- [ ] Edit mode at 375 pixels wide: every row's Edit button opens the sheet, and Done closes it without losing the change.
- [ ] Reload during edit mode keeps the draft. Reset to sample clears it.

## Links
- [ ] Send a view link by SMS (Android and iOS) and by email (Gmail, Outlook, Proton). The link is not cut or wrapped, and it opens the sheet.
- [ ] A view link's network response holds no phone or email, not merely hidden ones.
- [ ] A privileged link shows contacts. The share dialog on a view link offers only the view link.
- [ ] A revoked link and a used one-time link both show a clear "link no longer valid" page.
- [ ] The Share button on a phone: Send by SMS, email and WhatsApp open the right app with the link in the message.
- [ ] A sheet link is not indexed: `X-Robots-Tag: noindex` is present and `robots.txt` is served.

## Print and PDF
- [ ] Save as PDF from Chrome (Linux and Windows), Firefox, Android Chrome and iOS Safari. The page is A4, fonts are embedded, the logo is sharp, there is no browser header or footer, rows do not split across pages and table headers repeat.
- [ ] Zoom a saved PDF to 400%. The text stays sharp.

## Night shoot
- [ ] Calls after midnight sort after the evening ones, and O/C rows sort last.

## Link preview and print (manual)

- Paste the production link into WhatsApp, iMessage and Slack. Each should show the navy-on-paper card from `public/og.png` (1200x630) with the title and description. Crawlers cache previews, so re-test with a fresh query string if a card looks stale. Regenerate the image with `CHROME=/path/to/chrome node scripts/make-og.mjs`.
- Open `/?sample=busy`, print to A4 (or save as PDF). The schedule, talent, extras and crew column headers repeat at the top of every page a table continues to, the watermark shows on each page, no row is split across a page break and the title block columns stay aligned.
