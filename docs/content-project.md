# Content project: held on a branch (from 2 Dec 2026)

**Production (`main`) is deliberately held at the state of commit `8d3c3dd` (PR #72, 1 Dec 2026, 12:34 CET).** Everything done in the content project since then is on the branch **`content-project`** and goes live in **one big merge** when Russ says the project is finished. Nothing from it is on the live site until then.

## What is on the branch (PRs #73 to #85, 1 to 3 Dec 2026)

- In-house flow workshops page (EN and DE), its inline 30-minute conversation form, privacy links on every consent checkbox, no email address on that page (#73 to #75)
- Services overview copy rewrite (#76)
- The Exploration page (EN and DE), Services menu and card, the `pageLinks.ts` link registry (#77)
- German versions of the four service pages and German-language links to them (#78)
- Title and hyphen fixes (#79, #80)
- Insights "Article 1" by Russ, "Things used to get done round here" / "Früher wurde hier noch was fertig", with hero photo and three diagrams in both languages (#83)
- Consent tick with privacy link on the waitlist form (#85)

## Rules while the project is held

- **Do not merge content work to `main`.** New content work branches from `content-project`, and its PR targets `content-project`.
- Unrelated urgent fixes to production go to `main` as usual; then merge `main` into `content-project` so the two do not drift.
- The daily .com sync keeps merging into `main`. Merge `main` into `content-project` now and then (and before the final merge).
- To look at the whole project: the draft PR from `content-project` to `main` has a Netlify deploy preview that updates on every push to the branch. Never mark it ready or merge it without Russ saying so.

## How the branch was set up (so the final merge is clean)

`main` was restored by a commit whose tree equals `8d3c3dd`, not by rewriting history. `content-project` then merged that restore commit with `-s ours`, which records it as already accounted for while keeping the branch's content. That is what lets the final merge bring everything back in one go; without it, git would see the restore as the latest word and merge nothing.

## Finishing the project

1. Merge `main` into `content-project`; resolve anything the sync changed.
2. Delete this file and the "Content project" paragraph in `CLAUDE.md` on the branch.
3. Run the pre-merge checklist in `CLAUDE.md`, update `docs/site-status.md`, mark the PR ready, and ask Russ before merging.
