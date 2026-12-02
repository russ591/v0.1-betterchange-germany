import type { Locale } from "@/lib/i18n";
import { withSlash } from "@/lib/withSlash";

// Shared verbatim copy (spec §6) used on both the Home and Services pages,
// defined once so the two pages can't drift apart. `blurb` is a compressed
// one-line summary of the same approved `items` list, for the homepage's
// compact icon-card teaser -- not new marketing copy, just a shorter format
// of what's already in `items`. `icon` is a stable, language-neutral key
// shared with serviceIcons below (and with services.astro's serviceLinks
// map) so lookups keep working regardless of `name`'s language.
export const serviceIcons: Record<string, string> = {
  training:
    '<svg viewBox="0 0 24 24" fill="none" stroke="#0a0a0a" stroke-width="1.8" class="h-5 w-5"><path d="M2 8l10-4 10 4-10 4-10-4Z"/><path d="M6 10.5V16c0 1.5 2.5 3 6 3s6-1.5 6-3v-5.5"/></svg>',
  coaching:
    '<svg viewBox="0 0 24 24" fill="none" stroke="#0a0a0a" stroke-width="1.8" class="h-5 w-5"><circle cx="8.5" cy="10" r="4"/><path d="M14 14.5c2.8.4 5 2.1 5 4.5"/><path d="M3.5 19c0-2.5 2.2-4.5 5-4.5s5 2 5 4.5"/></svg>',
  consulting:
    '<svg viewBox="0 0 24 24" fill="none" stroke="#0a0a0a" stroke-width="1.8" class="h-5 w-5"><path d="M4 12a8 8 0 0 1 14-5"/><path d="M18 4v4h-4"/><path d="M20 12a8 8 0 0 1-14 5"/><path d="M6 20v-4h4"/></svg>',
  facilitation:
    '<svg viewBox="0 0 24 24" fill="none" stroke="#0a0a0a" stroke-width="1.8" class="h-5 w-5"><rect x="3" y="4" width="7" height="7" rx="1"/><rect x="14" y="4" width="7" height="7" rx="1"/><rect x="3" y="15" width="7" height="5" rx="1"/><rect x="14" y="15" width="7" height="5" rx="1"/></svg>',
  // Not a services-collection entry: the standalone in-house workshops page
  // (its own card on the Services page, see ServicesPageContent.astro).
  workshops:
    '<svg viewBox="0 0 24 24" fill="none" stroke="#0a0a0a" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="h-5 w-5"><circle cx="6" cy="18" r="2"/><circle cx="18" cy="6" r="2"/><path d="M8 18h6a3 3 0 0 0 3-3v-3a3 3 0 0 0-3-3h-6"/></svg>',
  // The Exploration, the standalone diagnostic page (clipboard with a tick).
  exploration:
    '<svg viewBox="0 0 24 24" fill="none" stroke="#0a0a0a" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="h-5 w-5"><rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v1"/><path d="M9 13l2 2 4-4"/></svg>',
};

// A card item is plain text, or a label that links to a standalone page
// (resolved to a locale-aware URL in ServicesPageContent.astro).
export type ServiceItem = string | { label: string; page: "workshops" };

const servicesEn: { icon: string; name: string; blurb: string; items: ServiceItem[] }[] = [
  {
    icon: "training",
    name: "Training",
    blurb: "Kanban, Flight Levels and Scrum courses, in-person in Berlin, live online, or self-paced.",
    items: ["Kanban KMP1 · KMP2", "Flight Levels FL2D · FL3D · FLSA", "ICP-ACC", { label: "In-house delivery", page: "workshops" }],
  },
  {
    icon: "coaching",
    name: "Coaching",
    blurb: "Team coaching, leadership coaching and Scrum Master mentoring, for long-term engagements.",
    items: ["Team coaching", "Leadership coaching", "Scrum Master mentoring", "Long-term engagements"],
  },
  {
    icon: "consulting",
    name: "Consulting & Transformation",
    blurb: "Flight Levels design, portfolio management and strategy activation across the organisation.",
    items: ["Flight Levels design", "Portfolio management", "Strategy activation", "Enterprise transformation"],
  },
  {
    icon: "facilitation",
    name: "Facilitation",
    blurb: "Retrospectives, design sprints and user story mapping, run by expert facilitators.",
    items: ["Retrospectives", "Design sprints", "User story mapping", "Leadership workshops"],
  },
];

// Phase B: name, blurb and items are reviewed, approved German copy from the
// translation draft (betterchange-de-translation-draft-homepage-services.md).
// The draft's homepage table rows combine name + blurb with em dashes
// ("Training - Kanban, ... - in-person..."); split apart here into the two
// fields, with the em dashes converted to commas/full stops per CLAUDE.md's
// house style.
const servicesDe: { icon: string; name: string; blurb: string; items: ServiceItem[] }[] = [
  {
    icon: "training",
    name: "Training",
    blurb: "Kanban-, Flight Levels- und Scrum-Kurse, vor Ort in Berlin, live online oder im Selbststudium.",
    items: ["Kanban KMP1 · KMP2", "Flight Levels FL2D · FL3D · FLSA", "ICP-ACC", { label: "Inhouse-Training", page: "workshops" }],
  },
  {
    icon: "coaching",
    name: "Coaching",
    blurb: "Team-Coaching, Leadership-Coaching und Scrum-Master-Mentoring, auch über längere Zeit.",
    items: ["Team-Coaching", "Leadership-Coaching", "Scrum-Master-Mentoring", "Langfristige Zusammenarbeit"],
  },
  {
    icon: "consulting",
    name: "Consulting & Transformation",
    blurb: "Flight-Levels-Design, Portfoliomanagement und Strategieaktivierung für die gesamte Organisation.",
    items: ["Flight-Levels-Design", "Portfoliomanagement", "Strategieaktivierung", "Unternehmensweite Transformation"],
  },
  {
    icon: "facilitation",
    name: "Facilitation",
    blurb: "Retrospectives, Design Sprints und User Story Mapping, durchgeführt von erfahrenen Facilitator:innen.",
    items: ["Retrospectives", "Design Sprints", "User Story Mapping", "Leadership-Workshops"],
  },
];

export function getServices(locale: Locale) {
  return locale === "de" ? servicesDe : servicesEn;
}

// The detail page of one service, in the page's own language: /services/<slug>/
// or /de/services/<slug>/ (keyed by the same stable `icon` id as everything
// above). Every link to one of the four service pages goes through this, so
// the menu, the cards and the pages themselves can never disagree.
export function serviceHref(icon: string, locale: Locale): string {
  return withSlash(`${locale === "de" ? "/de" : ""}/services/${icon}`);
}

// The CTA at the bottom of each /services/<slug> detail page. `secondary` is
// optional: only Training has a second, less prominent destination worth
// surfacing (in-house delivery) next to its primary CTA (the schedule).
export function getServiceDetailCta(
  locale: Locale
): Record<string, { label: string; href: string; secondary?: { label: string; href: string } }> {
  const prefix = locale === "de" ? "/de" : "";
  const contact = withSlash(`${prefix}/contact`);
  if (locale === "de") {
    return {
      training: {
        label: "Alle Trainingstermine ansehen",
        href: withSlash(`${prefix}/training#schedule`),
        secondary: { label: "Inhouse-Durchführung anfragen", href: contact },
      },
      coaching: { label: "Coaching anfragen", href: contact },
      consulting: { label: "Gespräch über die Organisation vereinbaren", href: contact },
      facilitation: { label: "Workshop anfragen", href: contact },
    };
  }
  return {
    training: {
      label: "See the full training schedule",
      href: withSlash(`${prefix}/training#schedule`),
      secondary: { label: "Contact us about in-house delivery", href: contact },
    },
    coaching: { label: "Get in touch about coaching", href: contact },
    consulting: { label: "Talk to us about your organisation", href: contact },
    facilitation: { label: "Get in touch about a workshop", href: contact },
  };
}
