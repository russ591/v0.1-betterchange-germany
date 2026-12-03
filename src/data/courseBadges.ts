import type { ImageMetadata } from "astro";
import fl2d from "@/assets/badges/fl2d.png";
import fl3d from "@/assets/badges/fl3d.png";
import flsa from "@/assets/badges/flsa.png";
import flin from "@/assets/badges/flin.png";
import csm from "@/assets/badges/csm.png";
import cspo from "@/assets/badges/cspo.png";
import aCsm from "@/assets/badges/a-csm.png";
import aCspo from "@/assets/badges/a-cspo.png";
import cspSm from "@/assets/badges/csp-sm.png";
import aiForScrumMasters from "@/assets/badges/ai-for-scrum-masters.png";
import aiForProductOwners from "@/assets/badges/ai-for-product-owners.png";
import icpAcc from "@/assets/badges/icp-acc.png";
import icpAtf from "@/assets/badges/icp-atf.png";
import icpCat from "@/assets/badges/icp-cat.png";
import cal1 from "@/assets/badges/cal-1.png";
import cal2 from "@/assets/badges/cal-2.png";
import leadingSafe from "@/assets/badges/leading-safe.png";
import safeForTeams from "@/assets/badges/safe-for-teams.png";

// Certification badges, keyed by training-course id (the content
// collection slug, e.g. src/content/training-courses/fl2d.md -> "fl2d").
// Every certified course has one; the UI skips the sticker for any id missing
// here rather than showing a mismatched generic image. Better Change's own
// courses (KFT, A-KFT) have no institution badge: they get the Better Change
// identity badge instead (`ownCourseBadges`, drawn by CourseBadge.astro).
export const courseBadges: Record<string, ImageMetadata> = {
  fl2d,
  fl3d,
  flsa,
  flin,
  csm,
  cspo,
  "a-csm": aCsm,
  "a-cspo": aCspo,
  "csp-sm": cspSm,
  "ai-for-scrum-masters": aiForScrumMasters,
  "ai-for-product-owners": aiForProductOwners,
  "icp-acc": icpAcc,
  "icp-atf": icpAtf,
  "icp-cat": icpCat,
  "cal-1": cal1,
  "cal-2": cal2,
  "leading-safe": leadingSafe,
  "safe-for-teams": safeForTeams,
};

// Better Change's own, non-certified courses, keyed the same way. `level` sets
// the three dots (1 Practitioner, 2 Advanced); a later own course needs only a
// code and a level here.
export const ownCourseBadges: Record<string, { code: string; level: 1 | 2 | 3 }> = {
  kft: { code: "KFT", level: 1 },
  "a-kft": { code: "A-KFT", level: 2 },
};
