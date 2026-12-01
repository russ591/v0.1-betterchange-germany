# Site status: betterchange-consulting.de

Last updated: 2026-12-01, after PR #76 (Services overview copy). "Live" means merged to `main` (Netlify builds from it; production is not checked from the repo).

## Live

- **Site:** Astro on Netlify, English and German (`/de/`), 493 pages: home, services, the training hub (which is the full schedule), 6 category hubs, 22 courses, registration, About with Fellow profiles, contact, legal pages.
- **In-house flow workshops** (`/in-house-workshops/`, `/de/in-house-workshops/`): first item in the Services menu, a card on the Services page, linked from the Training card's "In-house delivery" and the homepage's "Not sure where to start?" banner. No price on the page. Its "Book a 30-minute conversation" buttons open an inline request form that posts to the contact form.
- **Insights:** 181 English articles, 134 translated; `/de/insights` lists all and falls back to the English page.
- **Training:** 13 dated sessions booked here (Berlin), 19 on partner sites, 4 self-paced; none in German; Flight Levels has 3-for-2.
- **Registration:** per-locale Netlify Forms, bilingual confirmation email, Lexware invoice, bank transfer only. The consent tick on every form (contact, workshops request, registration) links to the privacy policy.
- **Network switcher:** .com, Italy and the Netherlands live; Spain and Sweden "coming soon".
- **Automation:** nightly rebuild (22:00 UTC, needs `NETLIFY_BUILD_HOOK_URL`); daily .com sync (last state 2026-11-25).
- **Build guards:** the build fails on search titles over 45 or descriptions over 155 characters, and on any internal link, canonical, hreflang or redirect target without a trailing slash.
- **Latest:** SEO work #66 to #68 (20 Nov); workshops page #73 and its form #74, privacy links #75, Services overview copy #76 (1 Dec).

## In progress

- **Open PRs:** none.
- **To check on Netlify:** `node scripts/check-live-redirects.mjs <url>` passed on the #73 preview (292 checks), so run it once on production; one contact-form test and one booking-form test (forms cannot be tested from here); Rich Results Test on a Kanban, a Flight Levels and the workshops page.
- **Waiting on Russ:** three AGB figures that differ from the FAQ wording (PR #54); saved pages, theme and plugin list for the .com switcher.
- **Not started:** a consent tick and privacy link on the waitlist form (it has neither); 158 English descriptions ending in "…"; long registration-page titles and 160-character Fellow descriptions; about 76 SEO-filler articles; a Google Calendar booking link for the form (an embed needs the Datenschutz updated first).
- **To confirm:** CLAUDE.md lists German Fellow profile pages as deferred, but 20 exist.

## Analytics and tracking

- **Netlify Web Analytics:** server-side from CDN logs; no script, cookies or consent banner (Datenschutz, section 2).
- **Google Search Console:** 3 Oct to 18 Nov 2026 gave 13,610 impressions, 45 clicks, average position 44, the baseline for the November SEO work. Verification method not in the repo.
- **Nothing else:** no Google Analytics, tag manager, pixels or third-party embeds on public pages; fonts are self-hosted. Any new tracker needs the Datenschutz updated first.
- **Data collected:** Netlify Forms submissions, emailed via Google Workspace SMTP.

## Decisions

- **Content:** bank transfer only (Oct); FLIN link comes with the "course goes ahead" email, or on payment for self-paced (5 Oct); registration closes the evening before a start, past sessions are kept, `status: cancelled` delists; .com is the source of truth for partner sessions; German copy avoids direct address and keeps English course and article names; every site address is on .de (russ@ and office@betterchange-consulting.de; the .com office@ goes to Denmark); his credential is "Kanban University Accredited Trainer"; Kanban courses are English only; no price and no email address on the workshops page (enquiries go through its form); consent ticks link to `/datenschutz/` in a new tab; the Services overview reads "We help organisations get work moving" with the steps Understand, Change, Make it stick (step 2 links to the workshops page).
- **Navigation:** the workshops page is first in the Services menu, with its own card above the four services; schedule links go to `/training/#schedule`; the switcher shows a map pin and country name, never a flag or "DE"; on .com it links only to the .de site until the Italian and Dutch teams agree; `lg` is 960px.
- **SEO:** `metaTitle` at most 45 characters, `metaDescription` at most 155 as a whole sentence, German articles and courses have their own German title; the Kanban and Flight Levels hubs target "training in Berlin" with no venue named until one is on record; the workshops page targets "in-house Kanban and flow workshops, Berlin" with FAQPage markup; every internal link, canonical, hreflang, sitemap URL and redirect target ends in a slash.

## Keeping this page current

Update it in the same PR, before asking to merge: move finished work to "Live", record new decisions or analytics changes, refresh counts, set the date and latest PR number. Self-merging daily sync PRs are exempt. Keep it to one page; replace stale lines rather than adding.
