// Shared, format-level copy for the "How to take this course" and "Which
// format?" sections on every training-course page. Formats work the same
// way regardless of which course they're attached to, so this is written
// once and reused everywhere a course lists that format -- only the
// course-specific copy (summary, whoIsThisFor, whatYoullLearn) lives in the
// content collection.
import type { Locale } from "@/lib/i18n";

export type TrainingFormat = "in-person" | "live-online" | "self-paced";

export const formatIcons: Record<TrainingFormat, string> = {
  "in-person":
    '<svg viewBox="0 0 24 24" fill="none" stroke="#0a0a0a" stroke-width="1.8" class="h-5 w-5"><circle cx="9" cy="8" r="3"/><path d="M2.5 20c0-3 3-5 6.5-5s6.5 2 6.5 5"/><circle cx="17" cy="9" r="2.3"/><path d="M15 13.5c2.8.3 5 2 5 4.3"/></svg>',
  "live-online":
    '<svg viewBox="0 0 24 24" fill="none" stroke="#0a0a0a" stroke-width="1.8" class="h-5 w-5"><rect x="2" y="6" width="14" height="11" rx="1.5"/><path d="M16 10.5 22 8v9l-6-2.5"/></svg>',
  "self-paced":
    '<svg viewBox="0 0 24 24" fill="none" stroke="#0a0a0a" stroke-width="1.8" class="h-5 w-5"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>',
};

export interface FormatCopy {
  label: string;
  description: string;
  // Only makes sense when a course offers more than one format -- rendered
  // as a continuation of `description`, omitted entirely on a single-format
  // course page where there's nothing to choose between.
  chooseIf: string;
  // The certification line, kept apart from `included` so a course that
  // carries no certificate (`noCertificate` in its training-courses entry)
  // can leave it out, and a course with its own certificate can replace it
  // (`certificateLine`). Use includedItems() to build the list.
  certificate: string;
  included: string[];
}

// `description`/`chooseIf` deliberately fold in "who should choose this" --
// that used to live in a separate "which format?" comparison section, but a
// section built entirely from a per-format sentence didn't hold up as its
// own piece, so the guidance now lives directly on the format it's about.
const formatDetailsEn: Record<TrainingFormat, FormatCopy> = {
  "in-person": {
    label: "In-Person",
    description: "A full cohort, in one room, hands-on and trainer-led.",
    chooseIf: "Choose this if you want live feedback and the energy of a structured group session.",
    certificate: "Certification credential",
    included: ["All course materials", "Small-group, trainer-led"],
  },
  "live-online": {
    label: "Live Online",
    description: "The same course, delivered live over video calls and a shared virtual whiteboard.",
    chooseIf: "Choose this if you want that same live, trainer-led format without travelling.",
    certificate: "Certification credential",
    included: ["Full digital materials", "Live trainer support"],
  },
  "self-paced": {
    label: "Self-Paced, On Demand",
    description: "Work through the full curriculum on your own schedule, with trainer support on hand.",
    chooseIf: "Choose this if your schedule doesn't allow consecutive days away, or you'd rather take your time.",
    certificate: "Certification credential",
    included: ["Trainer check-ins", "Indefinite access"],
  },
};

// Phase D: reviewed, approved German copy from
// betterchange-de-translation-draft-course-template.md. The draft gives
// description+chooseIf as one combined sentence pair per format; split here
// along the same boundary as the English fields. chooseIf is phrased as an
// impersonal "Ideal für alle, die..." rather than a literal "Choose this if
// you..." translation, per the site's collective-address house style.
const formatDetailsDe: Record<TrainingFormat, FormatCopy> = {
  "in-person": {
    label: "Vor Ort",
    description: "Eine vollständige Gruppe, in einem Raum, praxisnah und trainergeführt.",
    chooseIf: "Ideal für alle, die direktes Feedback und die Energie einer strukturierten Gruppensitzung schätzen.",
    certificate: "Zertifizierungsnachweis",
    included: ["Alle Kursunterlagen", "Kleingruppe, trainergeführt"],
  },
  "live-online": {
    label: "Live Online",
    description: "Derselbe Kurs, live per Videocall und gemeinsamem virtuellem Whiteboard.",
    chooseIf: "Ideal für alle, die dasselbe Live-Format ohne Anreise bevorzugen.",
    certificate: "Zertifizierungsnachweis",
    included: ["Vollständige digitale Unterlagen", "Live-Unterstützung durch den Trainer"],
  },
  "self-paced": {
    label: "Selbstlernkurs (On Demand)",
    description:
      "Den gesamten Kursinhalt im eigenen Tempo bearbeiten, mit Unterstützung durch den Trainer bzw. die Trainerin.",
    chooseIf: "Ideal, wenn zusammenhängende Tage nicht möglich sind oder mehr Zeit gewünscht ist.",
    certificate: "Zertifizierungsnachweis",
    included: ["Regelmäßige Check-ins mit dem Trainer", "Zeitlich unbegrenzter Zugang"],
  },
};

export function getFormatDetails(locale: Locale): Record<TrainingFormat, FormatCopy> {
  return locale === "de" ? formatDetailsDe : formatDetailsEn;
}

// The format copy for one course: the shared copy, except that a course with
// its own `selfPacedCopy` (FLIN) gets that in place of the shared self-paced
// description, choose-if line and included items.
export function getCourseFormatDetails(
  locale: Locale,
  course: { data: { selfPacedCopy?: { description: string; chooseIf: string; included: string[] } } }
): Record<TrainingFormat, FormatCopy> {
  const shared = getFormatDetails(locale);
  const own = course.data.selfPacedCopy;
  if (!own) return shared;
  return { ...shared, "self-paced": { ...shared["self-paced"], ...own } };
}

// The "Included" list for one format of one course: the certification line
// (unless the course sets `noCertificate`), the shared items, then the
// course's own `includedExtra` items. A course's `certificateLine` replaces
// the shared wording for that course only (the Better Change Kanban courses).
export function includedItems(
  copy: FormatCopy,
  course: { data: { noCertificate?: boolean; certificateLine?: string; includedExtra: string[] } }
): string[] {
  const certificate = course.data.certificateLine ?? copy.certificate;
  return [...(course.data.noCertificate ? [] : [certificate]), ...copy.included, ...course.data.includedExtra];
}
