// The language a session is taught in (the `language` field of a .de session).
// .com has no language field yet, so it is read from the event's title, its
// .com URL or its registration URL. The word itself counts anywhere ("italiano"
// on its own, "na hrvatskom", "en espanol"); a bare language code in a URL
// counts only as a segment followed by a date ("-it-202705"), so slugs such as
// "agile-for-hr-leaders" or "make-it-flow" are never read as a language.
// English is the default and returns "en". A language decision in
// sync/decisions.json (events.<id>.language) always wins.
const CODE_BEFORE_DATE = (code) => new RegExp(`[-/]${code}-(?:20)?\\d{4,6}(?:\\b|[-/])`, "i");
export const LANGUAGE_PATTERNS = [
  ["it", /\bitaliano\b/i, CODE_BEFORE_DATE("it")],
  ["hr", /\bna[\s-]+hrvatskom\b|\bhrvatski\b/i, CODE_BEFORE_DATE("hr")],
  ["es", /\ben[\s-]+espa(?:n|ñ)ol\b|\bespa(?:n|ñ)ol\b/i, CODE_BEFORE_DATE("es")],
];
export function detectLanguage(e, decisions = {}) {
  const d = ((decisions.events || {})[e.id] || {}).language;
  if (d) return d;
  const haystack = [e.title, e.url, e.registrationUrl].filter(Boolean).join(" ");
  for (const [code, ...patterns] of LANGUAGE_PATTERNS) if (patterns.some((re) => re.test(haystack))) return code;
  return "en";
}
