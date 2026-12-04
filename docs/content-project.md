# Content project: parked (from 4 Dec 2026)

**Status (Russ, 4 Dec 2026): parked, and it may never be merged.** The `content-project` branch stays exactly as it is, untouched, with its draft PR #82 left open. **All new work, content included, now branches from `main` and goes to `main`.** Do not merge `main` into `content-project` after changes any more; if Russ revives the project, the branch is caught up with `main` once, at that point.

## History (1 to 4 Dec 2026)

Production (`main`) was held at the state of commit `8d3c3dd` (PR #72, 1 Dec 2026) from 2 Dec, with the content project on the branch **`content-project`**, to go live in one big merge. That hold is over: `main` moved on again with the Kanban for Teams work (PR #98) and the daily sync.

### What is on the `content-project` branch (PRs #73 to #80, 1 to 2 Dec 2026)

- In-house flow workshops page (EN and DE), its inline 30-minute conversation form, privacy links on every consent checkbox, no email address on that page (#73 to #75)
- Services overview copy rewrite (#76)
- The Exploration page (EN and DE), Services menu and card, the `pageLinks.ts` link registry (#77)
- German versions of the four service pages and German-language links to them (#78)
- Title and hyphen fixes (#79, #80)

None of this is on the live site. The in-house page photo (`room-walls-covered`) belongs to it as well.

## If the project is revived

1. Merge `main` into `content-project` once and resolve what the sync and other work changed. (`main` was restored by a commit whose tree equals `8d3c3dd` and `content-project` merged that commit with `-s ours`, so the final merge still brings the branch's content back.)
2. Delete this file on the branch, run the pre-merge checklist in `CLAUDE.md`, update `docs/site-status.md`, mark PR #82 ready, and ask Russ before merging.
