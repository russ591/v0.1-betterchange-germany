# Workshop photo style

How the workshop photos on the training pages are chosen and prepared. The 23 prepared photos live in `src/assets/workshop-photos/` (keep the file names); the alt text and the page placements are in `src/data/workshopPhotos.ts` and the pages' frontmatter (`photo`, `heroPhoto`, `howPhoto` with a `...Position` focal point each).

## Which photos to use

Russ's own workshop photos, with people working together. Shots taken from behind or from the side are preferred over faces. Empty rooms are fine for the faded "How it runs" background.

## What the script does

`scripts/workshop-photo-grade.py` softens faces and grades the photo in a warm paper tone, so new photos match the existing ones. Do not re-grade a photo that has already been through it.

## Always check by eye

Open the review file the script writes and check every face. If one is still recognisable, blur it harder or choose another photo.

## Never show

- a recognisable face,
- a client name or logo,
- readable client material (boards, posters, screens),
- Kanban University wording on the walls (STATIK, KSD and the like).

## Using a photo

- Course page strip: `photo` and `photoPosition` on the course. Hub hero: `heroPhoto` on the category (or the training hub page). Faded "How it runs" background: `howPhoto` (decorative, empty alt).
- Every photo shown as content needs alt text in English and German in `workshopPhotos.ts`; the build fails without it.
- Check each crop in the browser, desktop and phone, so no head is cut off, and set the focal point accordingly.
