# Rebuilding betterchange-consulting.com

The running list of everything the future rebuild of betterchange-consulting.com must take into account. The rebuild will be done in Claude Code with this repository as the model, so this file is where that work starts.

betterchange-consulting.com is WordPress on SiteGround. It is the Better Change network's site and also the Danish site. It will be rebuilt the way betterchange-consulting.de was: a coded site in a repository, deployed on Netlify. The current .com and the daily .com-to-.de sync keep running until the new site has a replacement for each of them.

How this file is kept: whenever a change on .de affects .com or the network links, the same PR adds a dated one-line entry below (the rule is in `CLAUDE.md`, next to the `docs/site-status.md` rule).

## Must carry over

Decided 3 Dec 2026:

- **Old German URLs.** Redirect every old .com `/de/` URL to .de with a permanent 301. Today a WPCode snippet on .com does this with a temporary 302, and German is switched off in TranslatePress.
- **The .com-to-.de sync.** The WPCode PHP snippet that pushes the snapshot (`docs/com-snapshot-snippet.php`) disappears with WordPress. On the day the new .com goes live, the `com-snapshot` Netlify Function, the daily sync routine and `docs/sync-runbook.md` need a replacement, or must be switched off.
- **Countries switcher and German-speaker banner.** Today these are a WordPress menu and WPCode snippets. On the new site, drive them from a shared list like `src/data/networkSites.ts` here.
- **"Better Change worldwide" footer block.** Built from the same list, so countries can be added later without touching the layout.
- **Germany paragraph on the This is us / Fellows page:** "Better Change in Germany. For training in Germany, including courses in German and in-person workshops in Berlin, visit betterchange-consulting.de, run by Fellow Russell Hill."
- **Sweden.** If .se goes live before the rebuild, Sweden goes into the new .com's Countries list.

## Must carry over (prices)

Decided 7 Dec 2026: if the rebuilt .com sells to consumers, prices follow the same rule as .de. The VAT rate, the currency it applies to and an on/off switch for VAT-inclusive display live in one place, `src/data/siteSettings.js` (`vat.showInclusive`, `vat.ratePercent`, `vat.currency`), read by `PriceDisplay.astro`, the registration summary, the booking emails and the course structured data. Copies of this site (Sweden, the new .com) set their own rate or switch the display off there; the price maths is `src/lib/vat-core.js`. Prices in the content stay net, gross is calculated, and sessions sold by another site are never converted.

## Must carry over (Countries menu)

Decided 7 Dec 2026: the rebuilt .com's Countries menu lists the same sites in the same order as .de: Germany, International & Denmark, Sweden (live, betterchange-consulting.se), Italy, then coming soon: Netherlands, Spain and Croatia (the Netherlands moved to coming soon on 11 Dec 2026). Take the list from `src/data/networkSites.ts`, including the Croatian flag.

## Open decisions

None yet.

## Log

Dated one-line entries for changes on .de that the rebuild should know about.

- 2026-12-03: this file created.
- 2026-12-03: every consent tick on .de links to the privacy policy through `ConsentCheckbox.astro` (label text `[privacy policy](privacy)`, link opens in a new tab, the build fails without it); the rebuilt .com's forms need the same, pointing at the .com privacy policy.
- 2026-12-03: .de has a withdrawal page `/widerruf/` (§ 356a BGB) linked from every footer as "Vertrag widerrufen" / "Withdraw from contract", a booking button labelled "Zahlungspflichtig buchen" / "Book with obligation to pay" with an AGB line above it (§ 312j BGB), and the AGB's § 6 withdrawal notice appended to the booking confirmation email. If the rebuilt .com sells to consumers it needs the same three, with its own terms.
- 2026-12-04: .de sessions now carry a `language` (en default, shown as "Taught in Italian" on the location line, `inLanguage` in structured data); .com has no language field and the sync guesses it from "in italiano"/"na hrvatskom"/"en espanol" in the title or URL. **The rebuilt .com needs a language field per event** (and should show it the same way); until then the guess is the only source.
- 2026-12-04: the Better Change badge is one design at every size (no `small` variant), with a 1 px non-scaling rim floor; copy it as is.
- 2026-12-03: .de now teaches its own Kanban courses (KFT, A-KFT) with a Better Change identity badge (`CourseBadge.astro`, always the logo dot outline from `blobShape.ts`) and an in-page team enquiry panel (`TeamEnquiry.astro`); .com still lists Kanban University courses, so decide whether .com follows, and copy the badge and panel if it does.
- 2026-12-04: .de gained workshop photos in the house style (`docs/workshop-photo-style.md`, `scripts/workshop-photo-grade.py`, `WorkshopPhoto.astro`) and a date format for multi-day online sessions ("6–9 September 2027 · four half days, 9:00–13:00"); copy both conventions if .com shows training sessions or workshop photos.
- 2026-12-07: `src/data/networkSites.ts` now has Sweden live (betterchange-consulting.se) and Croatia as coming soon, in the order Germany, International & Denmark, Sweden, Italy, Netherlands, Spain, Croatia; the .com Countries menu needs both (see "Must carry over (Countries menu)").
- 2026-12-07: .de shows prices including VAT (net price beside them) for its own sessions; rate, currency and the on/off switch are in `src/data/siteSettings.js`, so .com and .se set their own (see "Must carry over (prices)").
- 2026-12-07: `BaseLayout`'s `noindex` prop also takes `"follow"` (`noindex, follow`, no hreflang or x-default on noindexed pages); .de uses it for booking pages and keeps them out of the sitemap. Copy the option and `scripts/check-sitemap-robots.mjs` (sitemap and robots tags must agree) for .com.
- 2026-12-08: the .de training schedule filter is Topic, Location (was "Country"; its values include "Online"), Language (flag-in-bubble pills, `LanguageBubble.astro`, from each session's `language`) and Trainer. The rebuilt .com schedule needs the same Location and Language filters, and so does every country site (.se, .it, .dk and the rest), since each lists online and local dates in several languages; copy `LanguageBubble.astro`, `sessionLanguage.ts` and the filter group from `ScheduleList.astro`.
- 2026-12-11: the Netherlands is "coming soon" in `src/data/networkSites.ts` (no link, empty domain; betterchange-consulting.nl is empty and no Dutch site is planned for now). The network repository picks this up at its next catch-up.
