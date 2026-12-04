# Site status: betterchange-consulting.de

Last updated: 2026-12-04, course language per date ("Taught in Italian" on the location line, draft PR pending); one Better Change seal at every size, level pill first on every course header and no language line under the Kanban titles (PR #101, merged); named Kanban testimonials and sitemap/noindex tidy-up in draft (PR #100 pending); trainer notes per category in draft (PR #99); Kanban for Teams merged (PR #98, with workshop photos, the usability fixes and Russ's review follow-ups); content project parked, after PR #95 (fix for the Lexware lookup in the withdrawal notification), following #91 (withdrawal follow-ups), #93, #92 and #89 (legal fixes). "Live" means merged to `main` (Netlify builds from it; production is not checked from the repo).

## Live

- **Site:** Astro on Netlify, English and German (`/de/`), 492 pages: home, services, the training hub (which is the full schedule), 6 category hubs, 22 courses with self-paced pages, registration, About with Fellow profiles, contact, legal pages.
- **Insights:** 181 English articles, 134 translated; `/de/insights` lists all and falls back to the English page.
- **Training:** 8 upcoming dated sessions booked here (Berlin, all Flight Levels and CAL-1/ICP-ACC), 18 on partner sites, 4 self-paced; the Kanban courses are Better Change's own, Kanban for Teams (KFT) and Advanced Kanban for Teams (A-KFT), replacing KMP1, KMP2, Flow Manager and ESK (PR #98, merged 4 Dec): €990 net, Berlin April 2027 and online September 2027, in-house on request, with 3-for-2 and a 20 % Kanban package (one offer per booking); the four old KMP sessions stay as `cancelled` records; the Kanban pages, schedule rows, lists and menus carry one Better Change seal at every size (no simplified small version), the course pages an illustration, and the hub's "For your team" card and both course pages' "Talk to us" buttons open an in-page enquiry panel (posts to the contact form); online dates read in full ("6–9 September 2027 · four half days, 9:00–13:00"); workshop photos sit on 15 training pages (course strips, hub heroes, faded "How it runs" backgrounds, see `docs/workshop-photo-style.md`); no German-language session scheduled; Flight Levels has 3-for-2.
- **Trainer notes (draft PR #99, 4 Dec):** a short per-category paragraph on each trainer's experience (9 notes for Russ, Bent, Giuseppe and Nino, Russ's wording, EN and DE) shows under "Your trainer" on registration pages, in the hub "Meet the trainers" cards, on the Kanban course pages and in a "Training with <first name>" section on their profile; display copy only. Russ's first name reads "Russ" everywhere (full name "Russell Hill"; rule in CLAUDE.md).
- **Registration:** per-locale Netlify Forms, bilingual confirmation email, Lexware invoice, bank transfer only. The consent tick on every form (contact, registration, waitlist) links to the privacy policy.
- **Legal (3 Dec):** new AGB (lawyer review pending) and course FAQ agree on cancellation, rebooking and the payment term. The booking button reads "Zahlungspflichtig buchen" / "Book with obligation to pay" with an AGB line above it. A withdrawal page, `/widerruf/`, is linked from every footer ("Vertrag widerrufen"; "Withdraw from contract (Vertrag widerrufen)" on English-layout pages, which include the German legal pages); it emails the consumer a receipt (Berlin time), then notifies Russ with a read-only Lexware lookup of the booking and a pre-filled German and English reply to the customer. AGB § 6 (withdrawal notice and model form) is appended to the booking confirmation email in both languages, generated from the AGB so the two cannot drift.
- **Network switcher:** .com, Italy and the Netherlands link live; Spain and Sweden "coming soon".
- **Automation:** nightly rebuild (22:00 UTC, needs `NETLIFY_BUILD_HOOK_URL`); daily .com sync (last state 2026-11-25).
- **Build guards:** the build fails on search titles over 45 or descriptions over 155 characters, and on any internal link, canonical, hreflang or redirect target without a trailing slash.
- **Latest:** SEO work #66 to #68 (20 Nov); a demonstration FL3D date added and removed, #70/#71 (26 Nov); this status page, #72 (1 Dec); consent ticks with privacy links, #87 (3 Dec); legal fixes, #89, and withdrawal follow-ups, #91, and the Lexware lookup fix, #95 (3 Dec); Kanban dates withdrawn, #92 (3 Dec); no certificate promised on the Kanban course pages, #93 (3 Dec).

## In progress

- **Named Kanban testimonials and search tidy-up (draft PR, awaiting Russ):** six named LinkedIn quotes (three each on the KFT page, the A-KFT page and the Kanban hub, EN and DE, quotes stay English; data in `training-hub-page` `testimonials` with `name`, `href`, `placements`; the overview keeps its anonymous quotes; no review or rating markup). The eight old KMP booking pages and the four thank-you pages are out of the sitemap; the thank-you pages are `noindex`.
- **Content project:** parked (4 Dec). `content-project` and its draft PR #82 stay untouched and open; all new work, content included, goes from `main` to `main`. If revived, the branch is caught up with `main` once, then (`docs/content-project.md`).
- **To check on Netlify (no access from here):** a withdrawal test against the real Lexware account (once with the test invoice number plus the booking email, once with the email only) after #95; the lookup's requests are now checked against Lexware's docs, and `LEXWARE_APP_BASE_URL` in `lexware-lookup.js` is the documented app.lexware.de, still to be confirmed against the address Russ sees; `node scripts/check-live-redirects.mjs <url>`; one contact-form test (its thank-you redirect changed); Rich Results Test on a Kanban and a Flight Levels page.
- **Waiting on Russ:** lawyer review of the new AGB; whether and how prices are shown with or without MwSt. (separate decision); saved pages, theme and plugin list for the .com site switcher.
- **.com rebuild:** `docs/com-rebuild.md` lists what the future .com rebuild must carry over (started 3 Dec); not scheduled.
- **Not started:** 158 English descriptions that still end in "…"; long registration-page titles and 160-character Fellow descriptions; about 76 SEO-filler articles.
- **To confirm:** CLAUDE.md lists German Fellow profile pages as deferred, but 20 exist.

- **Follow-ups, not in PR #98:** the in-house page photo (`room-walls-covered`) belongs to the parked `content-project`; the German labels still wrong site-wide ("Berlin, Germany" on German pages, "Trainer:in Russell Hill", prices "€1.890" style) are a separate fix.

## Analytics and tracking

- **Netlify Web Analytics:** server-side from CDN logs; no script, cookies or consent banner (Datenschutz, section 2).
- **Google Search Console:** 3 Oct to 18 Nov 2026 gave 13,610 impressions, 45 clicks, average position 44, the baseline for the November SEO work. Verification method not in the repo.
- **Nothing else:** no Google Analytics, tag manager, pixels or third-party embeds on public pages; fonts are self-hosted. Any new tracker needs the Datenschutz updated first.
- **Data collected:** Netlify Forms submissions (contact, registration, waitlist, withdrawal), emailed via Google Workspace SMTP.

## Decisions

- **Content:** bank transfer only (Oct); FLIN link comes with the "course goes ahead" email, or on payment for self-paced (5 Oct); registration closes the evening before a start, past sessions are kept, `status: cancelled` delists; .com is the source of truth for partner sessions; German copy avoids direct address and keeps English course and article names; Kanban courses are English only; from 3 Dec Russ holds no Kanban University licence, so the Kanban courses are Better Change's own (KFT, A-KFT) with a Better Change certificate of completion and no Kanban University names, codes or badges anywhere; consent ticks link to `/datenschutz/` in a new tab; the booking button says it commits to pay and the withdrawal link stays in every footer (3 Dec); prices stay net ("zzgl. MwSt.").
- **Navigation:** schedule links go to `/training/#schedule`; the switcher shows a map pin and country name, never a flag or "DE"; on .com it links only to the .de site until the Italian and Dutch teams agree; `lg` is 960px.
- **SEO:** `metaTitle` at most 45 characters, `metaDescription` at most 155 as a whole sentence, German articles and courses have their own German title; the Kanban and Flight Levels hubs target "training in Berlin" with no venue named until one is on record; every internal link, canonical, hreflang, sitemap URL and redirect target ends in a slash.

## Keeping this page current

Update it in the same PR, before asking to merge: move finished work to "Live", record new decisions or analytics changes, refresh counts, set the date and latest PR number. Self-merging daily sync PRs are exempt. Keep it to one page; replace stale lines rather than adding.
