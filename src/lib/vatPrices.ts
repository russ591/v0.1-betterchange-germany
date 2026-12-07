// Astro-side helpers for VAT-inclusive prices. The maths and formatting live
// in vat-core.js (shared with the booking emails); this file knows about the
// content collections.
import { getCollection } from "astro:content";
import { baseSlug } from "@/lib/i18n";
import { parseNetCents } from "@/lib/vat-core.js";

let ownPriceFromCache: Promise<Map<string, Set<number>>> | undefined;

/** Net prices (cents) of the sessions this site sells itself, per course id. */
function ownSessionPrices() {
  ownPriceFromCache ??= getCollection("training-schedules").then((sessions) => {
    const map = new Map<string, Set<number>>();
    for (const s of sessions) {
      if (s.data.isExternal) continue;
      const cents = parseNetCents(s.data.price);
      if (cents === undefined) continue;
      const id = baseSlug(s.data.course.id);
      if (!map.has(id)) map.set(id, new Set());
      map.get(id)!.add(cents);
    }
    return map;
  });
  return ownPriceFromCache;
}

/**
 * True when a course's `priceFrom` equals the price of one of the course's
 * own (not sister-site) sessions, so it is a price this site charges and gets
 * the VAT-inclusive display. A `priceFrom` that can only come from a
 * sister-site session (CSM, CSPO, CAL-1's €1,295 ...) stays as it is.
 */
export async function priceFromIsOwn(courseId: string, priceFrom: string | undefined): Promise<boolean> {
  if (!priceFrom) return false;
  const cents = parseNetCents(priceFrom);
  if (cents === undefined) return false;
  return (await ownSessionPrices()).get(baseSlug(courseId))?.has(cents) ?? false;
}
