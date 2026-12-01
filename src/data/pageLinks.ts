// The pages that copy can link to by key, for every `[text](key)` link written
// in content (LinkedText.astro: the Services overview, the in-house workshops
// page and The Exploration) and for `href="page:key"` links in article bodies
// (see resolvePageLinks below). One list, locale-aware and with the trailing
// slash, so a page moving means one edit here.
//
// A key only exists for a locale if the page does: the service detail pages
// (/services/coaching/ and the rest) have no German version, so `coaching` is
// English only and German copy leaves that text unlinked. A key that is not
// listed fails the build wherever it is used.
import type { Locale } from "@/lib/i18n";
import { withSlash } from "@/lib/withSlash";

export function pageLinks(locale: Locale): Record<string, string> {
  const prefix = locale === "de" ? "/de" : "";
  return {
    workshops: withSlash(`${prefix}/in-house-workshops`),
    exploration: withSlash(`${prefix}/exploration`),
    russ: withSlash(`${prefix}/about/russell-hill`),
    ...(locale === "en" ? { coaching: "/services/coaching/" } : {}),
  };
}

/**
 * Article bodies are raw HTML, so they link by key like this:
 * `<a href="page:exploration">...</a>`. The key becomes the locale-aware URL of
 * that page; an unknown key fails the build.
 */
export function resolvePageLinks(html: string, locale: Locale): string {
  const links = pageLinks(locale);
  return html.replace(/href=(["'])page:([a-z-]+)\1/g, (_match, quote: string, key: string) => {
    const href = links[key];
    if (!href) throw new Error(`Unknown page link key "page:${key}" in an article body`);
    return `href=${quote}${href}${quote}`;
  });
}
