// Inline links inside translated copy, written `[text](key)` so each language
// can word its own link text (the About callout, the consent ticks and the
// terms line above the booking button all use this shape). `key` resolves to
// one of the legal pages below; an unknown key throws, so a typo fails the
// build instead of shipping a dead link. The legal pages are German only, so
// both languages link to the same page, and they open in a new tab so nobody
// loses what they have typed.
import { withSlash } from "@/i18n/utils";

export const LEGAL_LINKS: Record<string, string> = {
  privacy: withSlash("/datenschutz"),
  agb: withSlash("/agb"),
};

export interface LinkTextPart {
  text: string;
  href?: string;
}

export function parseLinkText(label: string, source = "linkText"): LinkTextPart[] {
  const parts: LinkTextPart[] = [];
  let cursor = 0;
  for (const match of label.matchAll(/\[([^\]]+)\]\(([a-z]+)\)/g)) {
    const href = LEGAL_LINKS[match[2]];
    if (!href) throw new Error(`${source}: unknown link key "${match[2]}" in "${label}"`);
    if (match.index! > cursor) parts.push({ text: label.slice(cursor, match.index) });
    parts.push({ text: match[1], href });
    cursor = match.index! + match[0].length;
  }
  if (cursor < label.length) parts.push({ text: label.slice(cursor) });
  return parts;
}
