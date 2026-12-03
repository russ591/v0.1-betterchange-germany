# Site status: betterchange-consulting.de

<<<<<<< HEAD
**This is the `content-project` branch: everything marked Live below up to PR #83 is held here and is NOT on production** (except the consent ticks, #87, the legal fixes, #89, and the Kanban date withdrawal, #92, live via `main`). Production (`main`) is held at `8d3c3dd` (1 Dec 2026) until the one big merge; see `docs/content-project.md`.

Last updated: 2026-12-03, after PR #83 (Article 1) and, from `main`, PR #86 (docs/com-rebuild.md), PR #87 (consent ticks), PR #89 (legal fixes) and PR #92 (Kanban dates withdrawn). "Live" means merged to `main` (Netlify builds from it; production is not checked from the repo).
=======
Last updated: 2026-12-03, after PR #93 (no certificate on the Kanban course pages). "Live" means merged to `main` (Netlify builds from it; production is not checked from the repo).
>>>>>>> origin/main

## Live

- **Site:** Astro on Netlify, English and German (`/de/`), 502 pages: home, services (four detail pages, each in English and German), the training hub (which is the full schedule), 6 category hubs, 22 courses, registration, About with Fellow profiles, contact, legal pages.
- **In-house flow workshops** and **The Exploration** (`/in-house-workshops/`, `/exploration/`, both with `/de/`): first and second in the Services menu, two cards on the Services page, linked from the Services steps; their booking buttons open an inline request form that posts to the contact form (the Exploration's is tagged "The Exploration").
- **Insights:** 182 English articles, 135 translated; `/de/insights` lists all and falls back to the English page. Russ's flagship article (dated 14 Dec 2026, three diagrams) has a German title and URL and leads the homepage. Articles can now carry an `imageAlt` and a hand-picked `relatedCourses` list.
- **Training:** 8 upcoming dated sessions booked here (Berlin, all Flight Levels and CAL-1/ICP-ACC), 18 on partner sites, 4 self-paced; no public Kanban (KMP) dates since 3 Dec, the four Berlin KMP sessions are `cancelled` and the Kanban hub's Berlin card offers in-house training instead; no German-language session scheduled; Flight Levels has 3-for-2.
- **Registration:** per-locale Netlify Forms, bilingual confirmation email, Lexware invoice, bank transfer only. The consent tick on every form (contact, workshops request, registration, waitlist) links to the privacy policy.
- **Legal (3 Dec, #89, live through `main`):** new AGB (lawyer review pending) and course FAQ agree on cancellation, rebooking and the payment term. The booking button reads "Zahlungspflichtig buchen" / "Book with obligation to pay" with an AGB line above it. A withdrawal page, `/widerruf/`, is linked from every footer ("Vertrag widerrufen" / "Withdraw from contract"); it emails the consumer a receipt (Berlin time) and notifies Russ. AGB § 6 (withdrawal notice and model form) is appended to the booking confirmation email in both languages, generated from the AGB so the two cannot drift.
- **Network switcher:** .com, Italy and the Netherlands live; Spain and Sweden "coming soon".
- **Automation:** nightly rebuild (22:00 UTC, needs `NETLIFY_BUILD_HOOK_URL`); daily .com sync (last state 2026-11-25).
- **Build guards:** the build fails on search titles over 45 or descriptions over 155 characters, and on any internal link, canonical, hreflang or redirect target without a trailing slash.
<<<<<<< HEAD
- **Latest:** workshops page #73 to #75, Services copy #76, The Exploration #77 (1 Dec); German service pages #78, title fixes #79 and #80, Article 1 #83 (2 Dec); consent ticks #87 and legal fixes #89 (3 Dec, both live through `main`); Kanban dates withdrawn, #92 (3 Dec, live through `main`).
=======
- **Latest:** SEO work #66 to #68 (20 Nov); a demonstration FL3D date added and removed, #70/#71 (26 Nov); this status page, #72 (1 Dec); consent ticks with privacy links, #87 (3 Dec); legal fixes, #89 (3 Dec); Kanban dates withdrawn, #92 (3 Dec); no certificate promised on the Kanban course pages, #93 (3 Dec).
>>>>>>> origin/main

## In progress

- **Open PRs:** none.
- **To check on Netlify:** `node scripts/check-live-redirects.mjs <url>` once on production (passed on a preview); one test each of the contact, request (workshops, Exploration) and booking forms, which cannot be tested from here; Rich Results Test on a Kanban, a Flight Levels and the workshops page.
- **Waiting on Russ:** lawyer review of the new AGB; whether and how prices are shown with or without MwSt. (separate decision); saved pages, theme and plugin list for the .com site switcher.
- **.com rebuild:** `docs/com-rebuild.md` lists what the future .com rebuild must carry over (started 3 Dec); not scheduled.
- **Not started:** 158 English descriptions ending in "…"; long registration-page titles and 160-character Fellow descriptions; about 76 SEO-filler articles; a Google Calendar booking link (needs the Datenschutz updated first).
- **To confirm:** CLAUDE.md lists German Fellow profile pages as deferred, but 20 exist. No "Flight Levels design" page exists (The Exploration names it unlinked, by decision).

## Analytics and tracking

- **Netlify Web Analytics:** server-side from CDN logs; no script, cookies or consent banner (Datenschutz, section 2).
- **Google Search Console:** 3 Oct to 18 Nov 2026 gave 13,610 impressions, 45 clicks, average position 44, the baseline for the November SEO work. Verification method not in the repo.
- **Nothing else:** no Google Analytics, tag manager, pixels or third-party embeds on public pages; fonts are self-hosted. Any new tracker needs the Datenschutz updated first. Data collected: Netlify Forms submissions (contact, workshops request, registration, waitlist, withdrawal), emailed via Google Workspace SMTP.

## Decisions

<<<<<<< HEAD
- **Content:** bank transfer only (Oct); FLIN link comes with the "course goes ahead" email, or on payment for self-paced (5 Oct); registration closes the evening before a start, past sessions are kept, `status: cancelled` delists; .com is the source of truth for partner sessions; German copy avoids direct address and keeps English course and article names; every site address is on .de (the .com office@ goes to Denmark); Russ is a "Kanban University Accredited Trainer"; Kanban courses are English only; from 3 Dec Russ holds no Kanban University licence, so no KMP date is advertised and no copy names him for Kanban or claims a Kanban University credential (renaming the courses and removing the branding is a later job); consent ticks link to `/datenschutz/` in a new tab; the booking button says it commits to pay and the withdrawal link stays in every footer (3 Dec); prices stay net ("zzgl. MwSt."); the Services overview speaks of getting work moving; the workshops and Exploration pages show no price or email address; the German service pages say delivery is mostly in English, with German as a fallback.
- **Navigation:** the workshops page is first and The Exploration second in the Services menu, each with a card above the four services, which now open in the visitor's language; copy links to pages by key (`src/data/pageLinks.ts`), always in the same language; schedule links go to `/training/#schedule`; the switcher shows a map pin and country name, never a flag or "DE"; on .com it links only to the .de site until the Italian and Dutch teams agree; `lg` is 960px.
- **SEO:** `metaTitle` at most 45 characters, `metaDescription` at most 155 as a whole sentence, German articles and courses have their own German title; the Kanban and Flight Levels hubs target "training in Berlin" with no venue named until one is on record; the workshops page targets "in-house Kanban and flow workshops, Berlin"; every internal link, canonical, hreflang, sitemap URL and redirect target ends in a slash.
=======
- **Content:** bank transfer only (Oct); FLIN link comes with the "course goes ahead" email, or on payment for self-paced (5 Oct); registration closes the evening before a start, past sessions are kept, `status: cancelled` delists; .com is the source of truth for partner sessions; German copy avoids direct address and keeps English course and article names; Kanban courses are English only; from 3 Dec Russ holds no Kanban University licence, so no KMP date is advertised and no copy names him for Kanban or claims a Kanban University credential and since 3 Dec the four Kanban course pages list no certificate and show no Kanban University FAQ (`noCertificate`); renaming the courses and removing the rest of the branding is a later job; consent ticks link to `/datenschutz/` in a new tab; the booking button says it commits to pay and the withdrawal link stays in every footer (3 Dec); prices stay net ("zzgl. MwSt.").
- **Navigation:** schedule links go to `/training/#schedule`; the switcher shows a map pin and country name, never a flag or "DE"; on .com it links only to the .de site until the Italian and Dutch teams agree; `lg` is 960px.
- **SEO:** `metaTitle` at most 45 characters, `metaDescription` at most 155 as a whole sentence, German articles and courses have their own German title; the Kanban and Flight Levels hubs target "training in Berlin" with no venue named until one is on record; every internal link, canonical, hreflang, sitemap URL and redirect target ends in a slash.
>>>>>>> origin/main

## Keeping this page current

Update it in the same PR, before asking to merge: move finished work to "Live", record new decisions or analytics changes, refresh counts, set the date and latest PR number. Self-merging daily sync PRs are exempt. Keep it to one page; replace stale lines rather than adding.
