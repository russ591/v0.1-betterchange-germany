# Site status: betterchange-consulting.de

Last updated: 2026-12-01, after PR #77 (The Exploration page). "Live" means merged to `main` (Netlify builds from it; production is not checked from the repo).

## Live

- **Site:** Astro on Netlify, English and German (`/de/`), 495 pages: home, services, the training hub (which is the full schedule), 6 category hubs, 22 courses, registration, About with Fellow profiles, contact, legal pages.
- **In-house flow workshops** (`/in-house-workshops/`, `/de/in-house-workshops/`): first in the Services menu, a card on the Services page, linked from the Training card, the Services steps and the homepage banner; its booking buttons open an inline request form that posts to the contact form.
- **The Exploration** (`/exploration/`, `/de/exploration/`): organisational diagnostic page with a four-perspectives diagram, FAQ and the workshops page's request form (tagged "The Exploration"). Second in the Services menu, a card beside the workshops card, linked from Services step 1 and the workshops example.
- **Insights:** 181 English articles, 134 translated; `/de/insights` lists all and falls back to the English page.
- **Training:** 13 dated sessions booked here (Berlin), 19 on partner sites, 4 self-paced; none in German; Flight Levels has 3-for-2.
- **Registration:** per-locale Netlify Forms, bilingual confirmation email, Lexware invoice, bank transfer only. The consent tick on every form (contact, workshops request, registration) links to the privacy policy.
- **Network switcher:** .com, Italy and the Netherlands live; Spain and Sweden "coming soon".
- **Automation:** nightly rebuild (22:00 UTC, needs `NETLIFY_BUILD_HOOK_URL`); daily .com sync (last state 2026-11-25).
- **Build guards:** the build fails on search titles over 45 or descriptions over 155 characters, and on any internal link, canonical, hreflang or redirect target without a trailing slash.
- **Latest:** workshops page #73, its form #74, privacy links #75, Services copy #76, The Exploration #77 (1 Dec).

## In progress

- **Open PRs:** none.
- **To check on Netlify:** `node scripts/check-live-redirects.mjs <url>` once on production (passed on a preview); one test each of the contact, request (workshops, Exploration) and booking forms, which cannot be tested from here; Rich Results Test on a Kanban, a Flight Levels and the workshops page.
- **Waiting on Russ:** three AGB figures that differ from the FAQ wording (PR #54); saved pages, theme and plugin list for the .com switcher.
- **Next:** German versions of the four service pages (Training, Coaching, Consulting, Facilitation), which today are English only, so the German menu and Services cards open English pages.
- **Not started:** consent tick and privacy link on the waitlist form; 158 English descriptions ending in "…"; long registration-page titles and 160-character Fellow descriptions; about 76 SEO-filler articles; a Google Calendar booking link (needs the Datenschutz updated first).
- **To confirm:** CLAUDE.md lists German Fellow profile pages as deferred, but 20 exist. No "Flight Levels design" page exists yet (The Exploration names it unlinked, by decision).

## Analytics and tracking

- **Netlify Web Analytics:** server-side from CDN logs; no script, cookies or consent banner (Datenschutz, section 2).
- **Google Search Console:** 3 Oct to 18 Nov 2026 gave 13,610 impressions, 45 clicks, average position 44, the baseline for the November SEO work. Verification method not in the repo.
- **Nothing else:** no Google Analytics, tag manager, pixels or third-party embeds on public pages; fonts are self-hosted. Any new tracker needs the Datenschutz updated first. Data collected: Netlify Forms submissions, emailed via Google Workspace SMTP.

## Decisions

- **Content:** bank transfer only (Oct); FLIN link comes with the "course goes ahead" email, or on payment for self-paced (5 Oct); registration closes the evening before a start, past sessions are kept, `status: cancelled` delists; .com is the source of truth for partner sessions; German copy avoids direct address and keeps English course and article names; every site address is on .de (the .com office@ goes to Denmark); Russ is a "Kanban University Accredited Trainer"; Kanban courses are English only; the workshops page shows no price and no email address (enquiries use its form); consent ticks link to `/datenschutz/` in a new tab; the Services overview speaks of getting work moving (Understand, Change, Make it stick); The Exploration page has no price or email address and its German copy has no "Sie"/"du" for the reader.
- **Navigation:** the workshops page is first and The Exploration second in the Services menu, each with a card above the four services; copy links to pages by key (`src/data/pageLinks.ts`), always in the same language; schedule links go to `/training/#schedule`; the switcher shows a map pin and country name, never a flag or "DE"; on .com it links only to the .de site until the Italian and Dutch teams agree; `lg` is 960px.
- **SEO:** `metaTitle` at most 45 characters, `metaDescription` at most 155 as a whole sentence, German articles and courses have their own German title; the Kanban and Flight Levels hubs target "training in Berlin" with no venue named until one is on record; the workshops page targets "in-house Kanban and flow workshops, Berlin"; every internal link, canonical, hreflang, sitemap URL and redirect target ends in a slash.

## Keeping this page current

Update it in the same PR, before asking to merge: move finished work to "Live", record new decisions or analytics changes, refresh counts, set the date and latest PR number. Self-merging daily sync PRs are exempt. Keep it to one page; replace stale lines rather than adding.
