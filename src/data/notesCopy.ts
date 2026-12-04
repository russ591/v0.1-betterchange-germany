// Session `notes` text (training-schedules content) is free-text English --
// it isn't a locale-split collection, so the stored data must stay
// English. Two recurring templates are covered by the reviewed
// translation draft (betterchange-de-translation-draft-register-pages.md):
// the substituted-course-code self-paced blurb, and FLIN's own differently-
// worded self-paced note -- anything else falls through unchanged rather
// than guessing at a translation.
import type { Locale } from "@/lib/i18n";

const SELF_PACED_RE = /^Self-paced online version of (.+)\.$/;
const FLIN_NOTE_EN = "Self-paced online course. Included free with every FL2D, FL3D or FLSA booking.";
const FLIN_NOTE_DE = "Selbstlernkurs (online). Kostenlos inklusive bei jeder Buchung von FL2D, FL3D oder FLSA.";

// The online Kanban workshop dates: "Four half days, 6 to 9 September 2027,
// 9:00 to 13:00 Berlin time." in the session's own `notes`.
const HALF_DAYS_RE = /^Four half days, (\d{1,2}) to (\d{1,2}) ([A-Za-z]+) (\d{4}), 9:00 to 13:00 Berlin time\.$/;
const MONTHS_DE: Record<string, string> = {
  January: "Januar",
  February: "Februar",
  March: "März",
  April: "April",
  May: "Mai",
  June: "Juni",
  July: "Juli",
  August: "August",
  September: "September",
  October: "Oktober",
  November: "November",
  December: "Dezember",
};

export function translateNotes(notes: string, locale: Locale): string {
  if (locale !== "de") return notes;
  if (notes === FLIN_NOTE_EN) return FLIN_NOTE_DE;
  const match = notes.match(SELF_PACED_RE);
  if (match) return `Online-Selbstlernversion von ${match[1]}.`;
  const halfDays = notes.match(HALF_DAYS_RE);
  if (halfDays && MONTHS_DE[halfDays[3]]) {
    const [, from, to, month, year] = halfDays;
    return `Vier halbe Tage, ${from}. bis ${to}. ${MONTHS_DE[month]} ${year}, 9:00 bis 13:00 Uhr (Berliner Zeit).`;
  }
  return notes;
}
