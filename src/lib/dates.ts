import type { CollectionEntry } from "astro:content";
import type { Locale } from "@/lib/i18n";

// de-DE's Intl output already renders the day with a trailing period
// ("22. Oktober 2026") -- exactly the standard German date style, no
// manual formatting needed beyond picking the locale.
const formatters: Record<Locale, Record<"long" | "short", Intl.DateTimeFormat>> = {
  en: {
    long: new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric" }),
    short: new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" }),
  },
  de: {
    long: new Intl.DateTimeFormat("de-DE", { day: "numeric", month: "long", year: "numeric" }),
    short: new Intl.DateTimeFormat("de-DE", { day: "numeric", month: "short", year: "numeric" }),
  },
};

// A single session record only stores a start date, but an in-person
// session is a fixed block of consecutive days -- showing just the first
// day reads as a one-day event. Live-online runs as separate half-days
// spread across weeks, so a computed end date would be wrong there; it
// gets a "Starts .../Beginn: ..." label instead, paired with the course's
// own durationText (e.g. "4 x ½ days") wherever that's already shown.
const NUMBER_WORDS: Record<Locale, string[]> = {
  en: ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"],
  de: ["", "ein", "zwei", "drei", "vier", "fünf", "sechs", "sieben", "acht", "neun", "zehn"],
};
const EN_DASH = "\u2013";

// "Four half days, 9:00–13:00" (DE "Vier halbe Tage, 9:00–13:00 Uhr") for a
// live-online session with `endDate` and `times`; "" otherwise. Shown on its
// own smaller line in tight spaces, after the date everywhere else.
export function onlineDetail(session: CollectionEntry<"training-schedules">, locale: Locale = "en"): string {
  const { date, endDate, times, format } = session.data;
  if (format !== "live-online" || !date || !endDate || !times) return "";
  const days = Math.round((endDate.getTime() - date.getTime()) / 86_400_000) + 1;
  const word = NUMBER_WORDS[locale][days] || String(days);
  const count = word.charAt(0).toUpperCase() + word.slice(1);
  // Word joiners and a no-break space keep "9:00–13:00 Uhr" on one line.
  const timeText = times.replace("-", `\u2060${EN_DASH}\u2060`);
  return locale === "de" ? `${count} halbe Tage, ${timeText}\u00A0Uhr` : `${count} half days, ${timeText}`;
}

// `withTimes` (default true) adds the " · four half days, 9:00-13:00" tail to
// a live-online range; the hidden booking fields pass false so the emails and
// invoice carry the plain range.
export function formatSessionDate(
  session: CollectionEntry<"training-schedules">,
  course: CollectionEntry<"training-courses">,
  monthStyle: "long" | "short" = "long",
  locale: Locale = "en",
  withTimes = true
): string {
  const { date, format, endDate, times } = session.data;
  const formatter = formatters[locale][monthStyle];
  if (!date) return locale === "de" ? "Jederzeit verfügbar" : "Start anytime";

  const range = (end: Date): string => {
    const sameMonthAndYear = date.getMonth() === end.getMonth() && date.getFullYear() === end.getFullYear();
    if (sameMonthAndYear) {
      // A day-only Intl format doesn't add German's trailing period on its
      // own (unlike the full "long"/"short" formats), so add it here.
      const dayOnly = new Intl.DateTimeFormat(locale === "de" ? "de-DE" : "en-GB", { day: "numeric" }).format(date);
      const dayLabel = locale === "de" ? `${dayOnly}.` : dayOnly;
      return `${dayLabel}${EN_DASH}${formatter.format(end)}`;
    }
    return `${formatter.format(date)} ${EN_DASH} ${formatter.format(end)}`;
  };

  if (format === "in-person" && course.data.durationDays > 1) {
    return range(new Date(date.getTime() + (course.data.durationDays - 1) * 86_400_000));
  }

  if (format === "live-online") {
    if (endDate) {
      const plain = range(endDate);
      if (!withTimes || !times) return plain;
      const detail = onlineDetail(session, locale);
      return `${plain} · ${detail.charAt(0).toLowerCase()}${detail.slice(1)}`;
    }
    return locale === "de" ? `Beginn: ${formatter.format(date)}` : `Starts ${formatter.format(date)}`;
  }

  return formatter.format(date);
}

// Registration for a dated session closes at the end of the day before it
// starts (Russ, 2026-10-10): on the start day itself it is too late, so the
// session must no longer be listed anywhere. The site is rebuilt by the
// nightly build at 22:00 UTC (netlify/functions/nightly-rebuild.js, schedule
// in netlify.toml), which is the evening before in Europe/Berlin all year,
// so the cutoff is placed in that evening: a session drops out of any build
// that runs at or after 18:00 UTC on the day before its start day. A
// daytime build on the day before (a merge, say) still lists it, which is
// the "up until the night before" Russ asked for.
//
// Past sessions keep their files: the data stays as a record of what was
// scheduled, only the listings (and the registration form) go. Nothing
// deletes a session because its date has passed.
//
// This is a static build: the comparison only re-runs when the site is
// built, not on every visit. Deliberately takes only the session: every
// call site passes these functions directly as an Array.prototype.filter
// callback, which also hands the callback an index and the array; a second
// `now` parameter here would silently collide with that index instead of
// ever being the Date it looks like.
const LISTING_CUTOFF_HOURS_BEFORE_START_DAY = 6;

export function listingCutoff(start: Date): Date {
  const cutoff = new Date(start);
  cutoff.setUTCHours(0, 0, 0, 0);
  cutoff.setUTCHours(cutoff.getUTCHours() - LISTING_CUTOFF_HOURS_BEFORE_START_DAY);
  return cutoff;
}

// True once registration has closed: the listing cutoff has passed. Self-
// paced sessions have no date and never close.
export function isRegistrationClosed(session: CollectionEntry<"training-schedules">): boolean {
  if (!session.data.date) return false;
  return new Date() >= listingCutoff(session.data.date);
}

// A cancelled date (status: cancelled) is delisted at once, whatever its
// date; its file stays as a record like a past one.
export function isCancelled(session: CollectionEntry<"training-schedules">): boolean {
  return session.data.status === "cancelled";
}

function isPastListingCutoff(session: CollectionEntry<"training-schedules">): boolean {
  return isCancelled(session) || isRegistrationClosed(session);
}

// For a "full schedule" or a single course's own session list, where
// self-paced ("start anytime") is a genuine option alongside dated ones.
export function isUpcomingOrSelfPaced(session: CollectionEntry<"training-schedules">): boolean {
  return !isPastListingCutoff(session);
}

// For surfaces that highlight a specific upcoming calendar date (the
// homepage teaser, a category's "next dates") -- a dateless self-paced
// session has nothing to highlight there, so it's excluded rather than
// always shown.
export function isUpcomingDatedSession(session: CollectionEntry<"training-schedules">): boolean {
  return Boolean(session.data.date) && !isPastListingCutoff(session);
}
