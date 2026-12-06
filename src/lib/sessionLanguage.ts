// The language a session is taught in. `en` is the default and is never
// labelled anywhere; every other language gets "Taught in <language>" /
// "Auf <Sprache>" next to the session's location (SessionPlace.astro), with the
// language's flag inside the speech-bubble icon (decoration only, inline SVG in
// SessionPlace.astro; a new language also needs its flag there). To add a language, add it to
// `SESSION_LANGUAGES` (and to the `language` enum in content.config.ts).
import type { Locale } from "@/lib/i18n";

export const SESSION_LANGUAGES = ["en", "de", "it", "hr", "es", "sv", "da"] as const;
export type SessionLanguage = (typeof SESSION_LANGUAGES)[number];

// [English name, German name]. The German form is the one that follows "Auf"
// ("Auf Italienisch") and also the name of the language in the "Sprachen" fact.
const NAMES: Record<SessionLanguage, [string, string]> = {
  en: ["English", "Englisch"],
  de: ["German", "Deutsch"],
  it: ["Italian", "Italienisch"],
  hr: ["Croatian", "Kroatisch"],
  es: ["Spanish", "Spanisch"],
  sv: ["Swedish", "Schwedisch"],
  da: ["Danish", "Dänisch"],
};

export function languageName(language: SessionLanguage, locale: Locale): string {
  return NAMES[language][locale === "de" ? 1 : 0];
}

/** "Taught in Italian" / "Auf Italienisch"; null for English. */
export function taughtInLabel(language: SessionLanguage, locale: Locale): string | null {
  if (language === "en") return null;
  const name = languageName(language, locale);
  return locale === "de" ? `Auf ${name}` : `Taught in ${name}`;
}

/** Names for the "Languages" fact: the course's own list (English first), then any other language its sessions are taught in. */
export function languagesFact(own: string[], sessionLanguages: SessionLanguage[], locale: Locale): string[] {
  const seen = new Set(own.map((n) => n.toLowerCase()));
  const extra: string[] = [];
  for (const language of new Set(sessionLanguages)) {
    if (language === "en") continue;
    const name = languageName(language, locale);
    if (!seen.has(name.toLowerCase())) {
      seen.add(name.toLowerCase());
      extra.push(name);
    }
  }
  return [...own, ...extra];
}

/** BCP 47 code for schema.org inLanguage. */
export const inLanguageCode = (language: SessionLanguage): string => language;
