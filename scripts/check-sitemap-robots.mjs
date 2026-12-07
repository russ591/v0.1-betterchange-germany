// Fails the build when the sitemap and the pages' robots tags disagree:
//   1. a URL in the sitemap is a page carrying a noindex robots tag, or
//   2. a built HTML page without noindex is missing from the sitemap.
// Ignored: 404 pages, /admin, and pages that only exist to redirect (meta refresh).
// Usage: node scripts/check-sitemap-robots.mjs [dist-dir]   (run after astro build)
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const dist = process.argv[2] ?? fileURLToPath(new URL("../dist", import.meta.url));

function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(join(dir, e.name)) : e.name.endsWith(".html") ? [join(dir, e.name)] : [],
  );
}
// The sitemap percent-encodes and XML-escapes; file paths do not. Compare the decoded form.
const norm = (u) => { try { return decodeURI(u); } catch { return u; } };
function locs(file) {
  return [...readFileSync(file, "utf8").matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].replace(/&amp;/g, "&"));
}

const indexFile = join(dist, "sitemap-index.xml");
if (!existsSync(indexFile)) {
  console.error("check-sitemap-robots: dist/sitemap-index.xml not found (run astro build first)");
  process.exit(1);
}
const indexLocs = locs(indexFile);
if (!indexLocs.length) { console.error("check-sitemap-robots: sitemap-index.xml lists no sitemaps"); process.exit(1); }
// The site address comes from the sitemap itself, so the script works unchanged on any Better Change site.
const SITE = new URL(indexLocs[0]).origin;
const sitemapUrls = new Set();
for (const loc of indexLocs) {
  const f = join(dist, new URL(loc).pathname);
  if (!existsSync(f)) { console.error(`sitemap file missing: ${loc}`); process.exit(1); }
  for (const u of locs(f)) sitemapUrls.add(norm(u));
}

const pages = new Map(); // url -> { noindex }
for (const file of walk(dist)) {
  const rel = "/" + relative(dist, file).split("\\").join("/");
  if (rel === "/404.html" || /\/404\/index\.html$/.test(rel) || rel.startsWith("/admin/")) continue;
  const html = readFileSync(file, "utf8");
  if (/<meta[^>]+http-equiv=["']refresh["']/i.test(html)) continue; // redirect-only page
  const url = SITE + rel.replace(/index\.html$/, "");
  const robots = html.match(/<meta[^>]+name=["']robots["'][^>]*>/i)?.[0] ?? "";
  pages.set(url, { noindex: /noindex/i.test(robots) });
}

const errors = [];
for (const url of sitemapUrls) {
  const p = pages.get(url);
  if (p?.noindex) errors.push(`In sitemap but noindex: ${url}`);
}
for (const [url, p] of pages) {
  if (!p.noindex && !sitemapUrls.has(url)) errors.push(`Indexable but not in sitemap: ${url}`);
}
const noindexCount = [...pages.values()].filter((p) => p.noindex).length;
console.log(`check-sitemap-robots: ${pages.size} pages, ${noindexCount} noindex, ${sitemapUrls.size} sitemap URLs`);
if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}
