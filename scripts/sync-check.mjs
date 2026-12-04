#!/usr/bin/env node
// Detects what has changed on betterchange-consulting.com since the last
// sync and prints it. Makes NO content decisions and writes nothing to the
// site: the daily sync session (docs/sync-runbook.md) reads this output and
// does the work. The only file this script ever writes is sync/state.json,
// and only with --baseline, --record or --forget. Russ's answers to earlier
// questions live in sync/decisions.json and are applied on every run.
//
//   npm run sync:check                      diff the latest .com snapshot (pushed by
//                                           the .com site to the com-snapshot
//                                           Netlify Function) against sync/state.json
//   npm run sync:check -- --api             read the .com REST API directly instead
//                                           (fallback; .com's anti-bot check blocks
//                                           most automated networks)
//   npm run sync:check -- --baseline        record EVERYTHING currently on .com as
//                                           already seen (first-time setup), and
//                                           list recent posts that may be missing
//                                           on .de (information only)
//   npm run sync:check -- --record          after a sync PR: mark the current .com
//                                           state as seen (same as --baseline, but
//                                           keeps baselinedAt)
//   npm run sync:check -- --from-dir <dir>  read posts.json / events.json /
//                                           types.json saved earlier instead of
//                                           fetching (see --save-dir)
//   npm run sync:check -- --save-dir <dir>  save the raw API responses for reuse
//   npm run sync:check -- --apply-source-ids
//                                           write sourceId/sourceUrl into existing
//                                           session files that match a .com event
//                                           (same registration URL, or same course
//                                           and start date); works in any mode
//   npm run sync:check -- --forget 123,456  drop these post/event ids from
//                                           sync/state.json first, so they count as
//                                           new again on this and later runs
//   npm run sync:check -- --webinars        list every Webinar-category post with
//                                           how the announcement/write-up rule
//                                           classifies it and whether .de has it
//   npm run sync:check -- --json            machine-readable output
//
// Snapshot source (default): GET $COM_SNAPSHOT_URL (defaults to the .de
// site's com-snapshot function) with the shared secret from $COM_SYNC_SECRET
// in the X-Sync-Secret header. A snapshot older than 48 hours is reported as
// a question, so a broken push on the .com side doesn't go unnoticed.
//
// Network: Node's fetch only honours HTTPS_PROXY with NODE_USE_ENV_PROXY=1
// (Node 22.21+); the cloud sandbox needs that. In --api mode the .com host
// sits behind SiteGround's anti-bot check, which answers automated requests
// with an HTML challenge instead of JSON; this script recognises that page
// and says so rather than pretending the site is empty.

import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const STATE_PATH = join(ROOT, "sync", "state.json");
const DECISIONS_PATH = join(ROOT, "sync", "decisions.json");
const PROFILES_DIR = join(ROOT, "src", "content", "coach-profiles");
const SESSIONS_DIR = join(ROOT, "src", "content", "training-schedules");
const ARTICLES_DIR = join(ROOT, "src", "content", "insights-articles");
const COURSES_DIR = join(ROOT, "src", "content", "training-courses");

const BASE = "https://www.betterchange-consulting.com";
const POSTS_URL = `${BASE}/wp-json/wp/v2/posts`;
const TYPES_URL = `${BASE}/wp-json/wp/v2/types`;
const EVENTS_URL = `${BASE}/wp-json/tribe/events/v1/events`;

const SNAPSHOT_URL = process.env.COM_SNAPSHOT_URL || "https://betterchange-consulting.de/.netlify/functions/com-snapshot";
const SNAPSHOT_MAX_AGE_HOURS = 48;

const GERMANY = new Set(["germany", "deutschland", "de"]);
const OWN_TRAINER = /russell\s+hill/i;
const WEBINAR = /(^|\/)webinar(\/|$)/i;
// A webinar post is skipped only when it is an announcement or sign-up page
// for a session: a date later than the post's own date, a registration
// link, and little text beyond that. Write-ups and recaps are articles.
const WEBINAR_WRITEUP_MIN_WORDS = 400;
const REGISTRATION = /\b(register(?:ed|ing)?|registration|sign[ -]?up|save your (?:seat|spot)|reserve your (?:seat|spot|place)|book your (?:seat|spot|place)|secure your (?:seat|spot|place)|join us live|tickets?)\b/i;
const REGISTRATION_HOSTS = /(eventbrite|zoom\.us\/(?:webinar|meeting)|lu\.ma|hubspot|typeform|forms\.gle|ticket)/i;
const MONTHS = "january|february|march|april|may|june|july|august|september|october|november|december";
const DATE_PATTERNS = [
  new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(${MONTHS})\\.?,?\\s+(\\d{4})\\b`, "gi"),
  new RegExp(`\\b(${MONTHS})\\s+(\\d{1,2})(?:st|nd|rd|th)?,?\\s+(\\d{4})\\b`, "gi"),
  /\b(\d{4})-(\d{2})-(\d{2})\b/g,
];
// Post types that are people, not articles. Never imported; a new one is
// listed in the run summary so Russ can update the About page.
const PROFILE_TYPES = new Set(["fellow"]);
// Post types that are site plumbing (Elementor templates, pages, calendar
// internals), not content. Dropped before anything looks at them.
const IGNORED_TYPES = new Set(["page", "attachment", "elementor_library", "elementor_snippet", "tribe_venue", "tribe_organizer", "tribe_events", "tec_calendar_embed"]);
const isIgnoredType = (slug) => IGNORED_TYPES.has(slug) || /^(elementor_|wp_|tribe_|tec_)/.test(slug);

// ---------------------------------------------------------------- args ----
const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const opt = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const MODE = flag("--baseline") ? "baseline" : flag("--record") ? "record" : "check";
const FROM_DIR = opt("--from-dir");
const USE_API = flag("--api");
const SAVE_DIR = opt("--save-dir");
const APPLY_IDS = flag("--apply-source-ids");
const JSON_OUT = flag("--json");
const WEBINARS = flag("--webinars");
const FORGET = (opt("--forget") || "").split(",").map((x) => x.trim()).filter(Boolean);

// --------------------------------------------------------------- fetch ----
class ChallengeError extends Error {}

async function getJson(url) {
  const res = await fetch(url, {
    headers: { Accept: "application/json", "User-Agent": "betterchange-de-sync/1 (+https://betterchange-consulting.de)" },
  });
  const text = await res.text();
  if (/sgcaptcha|\.well-known\/sgcaptcha/.test(text) || (res.status === 202 && text.trim().startsWith("<html"))) {
    throw new ChallengeError(
      `${url} answered with SiteGround's anti-bot challenge page instead of JSON. ` +
        `Automated requests from this network are being blocked on the .com side; ` +
        `run this script from a network that can reach the API, or save the responses with --save-dir and use --from-dir.`
    );
  }
  if (!res.ok) throw new Error(`${url} -> HTTP ${res.status}: ${text.slice(0, 200)}`);
  return { body: JSON.parse(text), headers: res.headers };
}

async function fetchAllPosts() {
  const out = [];
  for (let page = 1; ; page++) {
    const url = `${POSTS_URL}?per_page=100&page=${page}&_embed=1&status=publish&orderby=date&order=desc`;
    const { body, headers } = await getJson(url);
    out.push(...body);
    const totalPages = Number(headers.get("x-wp-totalpages") || 1);
    if (page >= totalPages || body.length === 0) break;
  }
  return out;
}

async function fetchTypes() {
  const { body } = await getJson(TYPES_URL);
  return body;
}

// Any extra public post type (the site uses Custom Post Type UI) is fetched
// through its own rest_base and treated like posts.
async function fetchExtraTypePosts(types) {
  const extra = {};
  for (const [slug, t] of Object.entries(types || {})) {
    if (["post", "page", "attachment", "tribe_events", "tribe_venue", "tribe_organizer", "nav_menu_item", "wp_block", "wp_template", "wp_template_part", "wp_navigation", "wp_font_family", "wp_font_face", "wp_global_styles"].includes(slug)) continue;
    if (!t.rest_base) continue;
    const items = [];
    for (let page = 1; ; page++) {
      const url = `${BASE}/wp-json/wp/v2/${t.rest_base}?per_page=100&page=${page}&_embed=1`;
      let body, headers;
      try {
        ({ body, headers } = await getJson(url));
      } catch (e) {
        if (e instanceof ChallengeError) throw e;
        break; // type not exposed over REST after all
      }
      items.push(...body);
      const totalPages = Number(headers.get("x-wp-totalpages") || 1);
      if (page >= totalPages || body.length === 0) break;
    }
    extra[slug] = { name: t.name, rest_base: t.rest_base, items };
  }
  return extra;
}

async function fetchAllEvents() {
  const out = [];
  let url = `${EVENTS_URL}?per_page=50&page=1&start_date=2000-01-01`;
  for (let guard = 0; url && guard < 50; guard++) {
    const { body } = await getJson(url);
    out.push(...(body.events || []));
    url = body.next_rest_url || null;
  }
  return out;
}

async function loadFromSnapshot() {
  const secret = process.env.COM_SYNC_SECRET;
  if (!secret) {
    throw new Error("COM_SYNC_SECRET is not set; it is the shared secret the com-snapshot function expects in the X-Sync-Secret header (or use --api / --from-dir).");
  }
  const res = await fetch(SNAPSHOT_URL, { headers: { Accept: "application/json", "X-Sync-Secret": secret } });
  const text = await res.text();
  if (res.status === 401) throw new Error(`${SNAPSHOT_URL} rejected the secret (401); check COM_SYNC_SECRET.`);
  if (res.status === 404) throw new Error(`${SNAPSHOT_URL} has no snapshot yet (404); the .com snippet has not pushed one.`);
  if (!res.ok) throw new Error(`${SNAPSHOT_URL} -> HTTP ${res.status}: ${text.slice(0, 200)}`);
  const snap = JSON.parse(text);
  const events = Array.isArray(snap.events) ? snap.events : (snap.events && snap.events.events) || [];
  return { posts: snap.posts || [], events, types: snap.types || {}, extra: snap.extraTypes || snap.extra || {}, snapshot: { generatedAt: snap.generatedAt || null, receivedAt: snap.receivedAt || null, trigger: snap.trigger || null, site: snap.site || null } };
}

function loadFromDir(dir) {
  const read = (name) => {
    const p = join(dir, name);
    return existsSync(p) ? JSON.parse(readFileSync(p, "utf8")) : null;
  };
  const posts = read("posts.json") || [];
  const eventsRaw = read("events.json") || [];
  const events = Array.isArray(eventsRaw) ? eventsRaw : eventsRaw.events || [];
  const types = read("types.json") || {};
  const extra = read("extra-types.json") || {};
  return { posts, events, types, extra };
}

// ---------------------------------------------------------- normalise ----
function stripHtml(s) {
  return String(s || "").replace(/<[^>]+>/g, "").replace(/&#8217;|&rsquo;/g, "'").replace(/&amp;/g, "&").replace(/&#8211;|&ndash;/g, "-").replace(/&#8212;|&mdash;/g, "-").replace(/\s+/g, " ").trim();
}

function postCategories(post) {
  const terms = (post._embedded && post._embedded["wp:term"]) || [];
  const cats = [];
  for (const group of terms) for (const t of group || []) if (t.taxonomy === "category") cats.push({ slug: t.slug, name: t.name });
  return cats;
}

// The first date in a text that lies after `after` (the post's own date),
// as YYYY-MM-DD, or null. Announcements name the session's date; recaps
// name past ones, if any.
function firstDateAfter(text, after) {
  const afterMs = new Date(after).getTime();
  const monthIndex = (m) => MONTHS.split("|").indexOf(String(m).toLowerCase());
  let best = null;
  for (const [i, re] of DATE_PATTERNS.entries()) {
    re.lastIndex = 0;
    for (const m of text.matchAll(re)) {
      let y, mo, d;
      if (i === 0) [d, mo, y] = [Number(m[1]), monthIndex(m[2]), Number(m[3])];
      else if (i === 1) [mo, d, y] = [monthIndex(m[1]), Number(m[2]), Number(m[3])];
      else [y, mo, d] = [Number(m[1]), Number(m[2]) - 1, Number(m[3])];
      if (mo < 0 || !d || !y) continue;
      const t = Date.UTC(y, mo, d);
      if (Number.isFinite(afterMs) && t > afterMs + 86_400_000 && (best === null || t < best)) best = t;
    }
  }
  return best === null ? null : new Date(best).toISOString().slice(0, 10);
}

function normalisePost(post, typeSlug = "post") {
  const cats = postCategories(post);
  const link = post.link || "";
  const isWebinar = WEBINAR.test(new URL(link, BASE).pathname) || cats.some((c) => /webinar/i.test(c.slug));
  const author = post._embedded && post._embedded.author && post._embedded.author[0];
  const html = post.content && typeof post.content.rendered === "string" ? post.content.rendered : null;
  const text = html === null ? null : stripHtml(html);
  const words = text === null ? (Number.isFinite(post.wordCount) ? post.wordCount : null) : text ? text.split(/\s+/).length : 0;
  return {
    words,
    hasContent: html !== null,
    registration: text === null ? null : REGISTRATION.test(text) || REGISTRATION_HOSTS.test(html),
    upcomingDate: text === null ? null : firstDateAfter(text, post.date_gmt || post.date),
    id: String(post.id),
    type: typeSlug,
    title: stripHtml(post.title && post.title.rendered),
    slug: post.slug,
    link,
    date: post.date_gmt || post.date,
    modified: post.modified_gmt || post.modified,
    categories: cats.map((c) => c.slug),
    author: author ? author.name : null,
    lang: post.lang || post.language || null,
    webinar: isWebinar,
  };
}

// Announcement, write-up or unsure, for a webinar-category post. A decision
// (`webinar: "writeup"` or `"announcement"` in sync/decisions.json) settles
// it; otherwise the content decides, and anything in between is a question.
function classifyWebinar(p, decision) {
  if (!p.webinar) return null;
  if (decision.webinar === "writeup" || decision.webinar === "announcement") return { kind: decision.webinar, reason: "by decision" };
  if (p.words === null) return { kind: "unsure", reason: "its text is not in the snapshot (older than the content window), so announcement and write-up cannot be told apart" };
  const signals = [];
  if (p.upcomingDate) signals.push(`names a later date (${p.upcomingDate})`);
  if (p.registration) signals.push("has registration wording or a sign-up link");
  const short = p.words < WEBINAR_WRITEUP_MIN_WORDS;
  if (short && signals.length) return { kind: "announcement", reason: `${p.words} words, ${signals.join(", ")}` };
  if (!short && !signals.length) return { kind: "writeup", reason: `${p.words} words, no later date, no sign-up link` };
  return { kind: "unsure", reason: `${p.words} words${signals.length ? ", " + signals.join(", ") : ", no later date and no sign-up link"}` };
}

function venueOf(ev) {
  const v = Array.isArray(ev.venue) ? ev.venue[0] : ev.venue;
  return v && typeof v === "object" ? v : null;
}

// The "Trainer" additional fields of The Events Calendar, as the snippet
// forwards them: the raw `custom_fields` block (on .com an object keyed by
// meta key, each {label, value}; "Trainer" and "2nd Trainer" both count, and
// a plain label-keyed object or a list of {label, value} are accepted too),
// with the snippet's resolved `trainer` string as the fallback. Several
// trainers come back joined with commas.
function trainerFieldOf(ev) {
  const cf = ev.custom_fields;
  const entries = Array.isArray(cf)
    ? cf.map((x) => [x && (x.label || x.name || x.key) || "", x && x.value])
    : cf && typeof cf === "object"
      ? Object.entries(cf).map(([k, v]) => (v && typeof v === "object" ? [v.label || k, v.value] : [k, v]))
      : [];
  const names = entries
    .filter(([label, value]) => /trainer/i.test(String(label)) && typeof value === "string" && value.trim())
    .map(([, value]) => stripHtml(value));
  if (names.length) return names.join(", ");
  if (typeof ev.trainer === "string" && ev.trainer.trim()) return stripHtml(ev.trainer);
  return null;
}

function normaliseEvent(ev) {
  const v = venueOf(ev);
  const organizers = (Array.isArray(ev.organizer) ? ev.organizer : ev.organizer ? [ev.organizer] : [])
    .map((o) => (typeof o === "object" ? o.organizer : o))
    .filter(Boolean);
  const title = stripHtml(ev.title);
  const country = v && v.country ? String(v.country) : null;
  const city = v && v.city ? String(v.city) : null;
  const venueName = v && v.venue ? String(v.venue) : null;
  const online = /online|virtual|remote|zoom/i.test([venueName, city, title, ev.description ? stripHtml(ev.description).slice(0, 200) : ""].filter(Boolean).join(" ")) || (!v && /online/i.test(title));
  return {
    id: String(ev.id),
    title,
    url: ev.url || null,
    // The site-local date, not the UTC one: .com stores events at midnight
    // Europe/Berlin, so utc_start_date is 22:00 the evening before and would
    // shift every event back a day (and every synced session file's name
    // with it).
    start: (ev.start_date || ev.utc_start_date || "").slice(0, 10),
    end: (ev.end_date || ev.utc_end_date || "").slice(0, 10),
    cost: ev.cost || (ev.cost_details && ev.cost_details.values && ev.cost_details.values.join("-")) || null,
    registrationUrl: ev.website || null,
    modified: ev.modified_utc || ev.modified || null,
    country,
    city,
    venue: venueName,
    online,
    organizers,
    categories: (ev.categories || []).map((c) => c.slug || c.name).filter(Boolean),
    free: /^\s*(free|gratis|kostenlos|0([.,]0+)?)\s*$/i.test(String(ev.cost || "")) || Boolean(ev.cost_details && Array.isArray(ev.cost_details.values) && ev.cost_details.values.length && ev.cost_details.values.every((v) => Number(String(v).replace(",", ".")) === 0)),
    descriptionText: stripHtml(ev.description || "").slice(0, 4000),
    trainerField: trainerFieldOf(ev),
  };
}

// Who runs an event, in this order: Russ's decision for that event, the
// event's "Trainer" field on .com, the organizer when it is a coach profile
// (or mapped in decisions.json's "organizers"), then a "Trainer: Name" line
// in the event description. Every name must be a coach profile here; a name
// without one is reported as unmatched and becomes a question, never a
// trainerName guess. Nothing found at all is a question too.
// Returns { ids, names, unmatched, source } or null.
function resolveTrainer(e, profiles, decisions) {
  const d = (decisions.events || {})[e.id] || {};
  const byId = (id) => profiles.find((p) => p.id === id);
  const byName = (name) => profiles.find((p) => normTitle(p.name) === normTitle(name));
  const fromNames = (text, source) => {
    const names = String(text).split(/\s*(?:,|;|&|\band\b|\/|\n)\s*/).map((x) => x.trim()).filter(Boolean);
    const out = { ids: [], names: [], unmatched: [], source };
    for (const n of names) {
      const p = byName(n) || (OWN_TRAINER.test(n) ? byId("russell-hill") : null);
      if (p) {
        out.ids.push(p.id);
        out.names.push(p.name);
      } else out.unmatched.push(n);
    }
    return out;
  };
  if (d.trainer) {
    const ids = Array.isArray(d.trainer) ? d.trainer : [d.trainer];
    const out = { ids: [], names: [], unmatched: [], source: "decision" };
    for (const id of ids) {
      const p = byId(id);
      if (p) {
        out.ids.push(p.id);
        out.names.push(p.name);
      } else out.unmatched.push(`${id} (no such coach profile)`);
    }
    return out;
  }
  if (d.trainerName) return { ids: [], names: [d.trainerName], unmatched: [], source: "decision (trainerName)" };
  if (e.trainerField) return fromNames(e.trainerField, "Trainer field");
  const orgMap = decisions.organizers || {};
  for (const org of e.organizers) {
    const mapped = Object.entries(orgMap).find(([k]) => normTitle(k) === normTitle(org));
    if (mapped) {
      const [, v] = mapped;
      if (v === "") return { ids: [], names: [], unmatched: [], source: `organizer "${org}" mapped to no trainer` };
      const p = byId(v);
      return p ? { ids: [p.id], names: [p.name], unmatched: [], source: `organizer "${org}" mapped in decisions` } : { ids: [], names: [v], unmatched: [], source: `organizer "${org}" mapped in decisions` };
    }
    const p = byName(org);
    if (p) return { ids: [p.id], names: [p.name], unmatched: [], source: "organizer" };
    if (OWN_TRAINER.test(org)) return { ids: ["russell-hill"], names: [org], unmatched: [], source: "organizer" };
  }
  const m = e.descriptionText && e.descriptionText.match(/\b(?:Trainers?|Instructors?|Facilitators?)\s*:\s*((?:[A-ZÀ-Ý][\wÀ-ÿ'.-]*\s?){1,4})/);
  if (m) {
    const words = m[1].trim().split(/\s+/);
    for (let n = words.length; n >= 1; n--) {
      const p = byName(words.slice(0, n).join(" "));
      if (p) return { ids: [p.id], names: [p.name], unmatched: [], source: "description" };
    }
    const name = words.slice(0, Math.min(3, words.length)).join(" ");
    if (OWN_TRAINER.test(name)) return { ids: ["russell-hill"], names: [name], unmatched: [], source: "description" };
    return { ids: [], names: [], unmatched: [name], source: "description" };
  }
  return null;
}

// betterchange-consulting.com is the source of truth for every external
// session (isExternal: true, the ones whose Register button opens another
// site). The sync owns all of them, with or without a sourceId: one with no
// upcoming .com event is removed. Sessions with the internal .de
// registration (German courses, Russ's own online courses) are never
// touched. A session whose date has passed simply drops out of the .com
// snapshot (it only holds upcoming events): it is neither a cancellation
// nor something to delete. Past session files stay as a record of what was
// scheduled; the site hides them by date (src/lib/dates.ts).
const isExternalSession = (s) => s.isExternal === "true";

// Webinars and other free events on .com (an "Ask Me Anything", a free
// webinar) are not training and never go on .de: decided by Russ on
// 2026-10-09. Recognised by the Webinar category, a free price, or
// "webinar" in the title; skipped outright, never a question.
function isWebinarEvent(e) {
  return e.categories.some((c) => /webinar/i.test(c)) || e.free || /\bwebinar\b|ask me anything/i.test(e.title);
}

// The language a session is taught in (the `language` field of a .de session).
// .com has no language field yet, so it is read from the event's title, its
// .com URL or its registration URL: "in italiano" (also "-it-" as a URL
// segment) means Italian, "na hrvatskom" Croatian, "en espanol" Spanish.
// English is the default and returns "en". A language decision in
// sync/decisions.json (events.<id>.language) always wins.
const LANGUAGE_PATTERNS = [
  ["it", /\bin[\s-]+italiano\b|[-/]it[-/]/i],
  ["hr", /\bna[\s-]+hrvatskom\b|\bhrvatski\b|[-/]hr[-/]/i],
  ["es", /\ben[\s-]+espa(?:n|ñ)ol\b|[-/]es[-/]/i],
];
function detectLanguage(e, decisions = {}) {
  const d = ((decisions.events || {})[e.id] || {}).language;
  if (d) return d;
  const haystack = [e.title, e.url, e.registrationUrl].filter(Boolean).join(" ");
  for (const [code, re] of LANGUAGE_PATTERNS) if (re.test(haystack)) return code;
  return "en";
}

// The brief's rule: skip Germany; sync everything else unless Russell Hill
// runs it online; an event the sync could import but cannot place (no
// trainer, no venue country, no .de course page) is a question, never a
// guess. A decision in sync/decisions.json settles any of these.
function decideEvent(e, courses, profiles, decisions, importedIds = new Set()) {
  const d = (decisions.events || {})[e.id] || {};
  if (d.ignore) return { kind: "skip", reason: `ignored by decision: ${d.ignore}` };
  if (e.country && GERMANY.has(e.country.trim().toLowerCase())) return { kind: "skip", reason: "venue in Germany (Russ adds these himself)" };
  if (isWebinarEvent(e)) return { kind: "skip", reason: "webinar or free event, not a training (never included on .de)" };
  const trainer = resolveTrainer(e, profiles, decisions);
  if (trainer && trainer.ids.includes("russell-hill") && e.online) return { kind: "skip", reason: "Russell Hill's own online course (Russ adds these himself)" };
  // Already imported (a session here carries its sourceId): trainer and
  // course were settled when it was created; a trainer that now differs is
  // reported separately, not re-questioned.
  if (importedIds.has(e.id)) return { kind: "sync", course: d.course || courseForEvent(e, courses), trainer };
  if (!trainer) {
    const org = e.organizers.join(", ");
    return { kind: "question", reason: `trainer cannot be determined: no Trainer field on .com, ${org ? `organizer "${org}" is not a coach profile` : "no organizer"}, and the description names no trainer (fill the Trainer field on .com, or answer in sync/decisions.json: trainer, trainerName or organizers)` };
  }
  if (trainer.unmatched.length) return { kind: "question", reason: `trainer "${trainer.unmatched.join('", "')}" (from the ${trainer.source}) has no coach profile on .de (add the profile, or answer in sync/decisions.json: trainer or trainerName)` };
  if (!e.online && !e.country) return { kind: "question", reason: "no venue country on .com; cannot tell whether it is in Germany" };
  const course = d.course || courseForEvent(e, courses);
  if (!course) return { kind: "question", reason: "no matching .de course page for this event (the sync never creates course pages)" };
  return { kind: "sync", course, trainer };
}

function trainerLabel(t) {
  if (!t) return "?";
  const parts = t.names.map((n, i) => `${n}${t.ids[i] ? ` -> ${t.ids[i]}` : ""}`);
  if (t.unmatched.length) parts.push(`${t.unmatched.join(", ")} (no profile!)`);
  return `${parts.join(", ") || "none"} (${t.source})`;
}

const codeKey = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "");

// Which .de course an event belongs to: the certification code in brackets in
// its title ("Certified Scrum Master (CSM)", "Kanban System Design (KMP 1)"),
// or, for courses without a code ("AI for Product Owners"), the course name
// itself. null when there is no such course page here; the sync never
// creates one, so that event becomes a question.
function courseForEvent(e, courses) {
  const title = String(e.title || "");
  const bracketed = [...title.matchAll(/\(([^()]+)\)/g)].map((m) => codeKey(m[1].replace(/[®™]/g, "")));
  for (const code of bracketed) {
    if (!code) continue;
    const hit = courses.find((c) => [c.code, c.certification].filter(Boolean).some((x) => codeKey(x) === code));
    if (hit) return hit.id;
  }
  const bare = normTitle(title.replace(/\([^()]*\)/g, ""));
  const byName = courses.find((c) => bare && normTitle(String(c.name || "").replace(/\([^()]*\)/g, "")) === bare);
  return byName ? byName.id : null;
}

const EVENT_FINGERPRINT = ["start", "end", "cost", "registrationUrl", "title", "country", "city"];
function eventChanges(prev, next) {
  return EVENT_FINGERPRINT.filter((k) => (prev[k] || null) !== (next[k] || null)).map((k) => ({ field: k, from: prev[k] || null, to: next[k] || null }));
}

// ------------------------------------------------------ local content ----
function readFrontmatter(path) {
  const text = readFileSync(path, "utf8");
  const m = text.match(/^---\n([\s\S]*?)\n---/);
  const fm = {};
  let listKey = null;
  if (m) for (const line of m[1].split("\n")) {
    const mm = line.match(/^([A-Za-z][A-Za-z0-9_-]*):\s*(.*)$/);
    if (mm) {
      fm[mm[1]] = mm[2].replace(/^['"]|['"]$/g, "");
      listKey = mm[2] === "" ? mm[1] : null;
      continue;
    }
    const li = listKey && line.match(/^\s+-\s*(.+?)\s*$/);
    if (li) {
      if (!Array.isArray(fm[listKey])) fm[listKey] = [];
      fm[listKey].push(li[1].replace(/^['"]|['"]$/g, ""));
    }
  }
  return { fm, text };
}

function localSessions() {
  return readdirSync(SESSIONS_DIR)
    .filter((f) => f.endsWith(".md"))
    .map((f) => {
      const path = join(SESSIONS_DIR, f);
      const { fm } = readFrontmatter(path);
      return { file: `src/content/training-schedules/${f}`, path, ...fm };
    });
}

function localArticles() {
  return readdirSync(ARTICLES_DIR)
    .filter((f) => f.endsWith(".md"))
    .map((f) => {
      const { fm } = readFrontmatter(join(ARTICLES_DIR, f));
      return { file: f, slug: f.replace(/\.md$/, ""), title: fm.title || "", urlSlug: fm.urlSlug || "", sourceId: fm.sourceId || "" };
    });
}

function localCourses() {
  return readdirSync(COURSES_DIR)
    .filter((f) => f.endsWith(".md"))
    .map((f) => {
      const { fm } = readFrontmatter(join(COURSES_DIR, f));
      return { id: f.replace(/\.md$/, ""), name: fm.name || "", code: fm.code || "", certification: fm.certification || "" };
    });
}

function localProfiles() {
  return readdirSync(PROFILES_DIR)
    .filter((f) => f.endsWith(".md"))
    .map((f) => {
      const { fm } = readFrontmatter(join(PROFILES_DIR, f));
      return { id: f.replace(/\.md$/, ""), name: fm.name || "" };
    });
}

function loadDecisions() {
  if (!existsSync(DECISIONS_PATH)) return { events: {}, posts: {}, organizers: {} };
  const d = JSON.parse(readFileSync(DECISIONS_PATH, "utf8"));
  return { events: d.events || {}, posts: d.posts || {}, organizers: d.organizers || {} };
}

function normTitle(s) {
  return stripHtml(s).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

// A .com post "seems to exist on .de" when its slug or normalised title
// matches an article file, urlSlug or title here.
function postExistsLocally(post, articles) {
  const t = normTitle(post.title);
  return articles.some((a) => a.slug === post.slug || a.urlSlug === post.slug || normTitle(a.title) === t || a.sourceId === post.id);
}

// Matches an existing session to a .com event by the same registration URL
// (the session's externalUrl against the event's "website" field), or by the
// same course and the same start date. Reported, and only written with
// --apply-source-ids. One candidate is a match; more than one is ambiguous
// and left alone.
const normUrl = (u) => String(u || "").trim().toLowerCase().replace(/^https?:\/\/(www\.)?/, "").replace(/\/+$/, "").replace(/\/+\?/, "?");

function matchSessionsToEvents(sessions, events, courses, profiles, decisions) {
  const matches = [];
  // Only events the sync could own. A German or Russell's-own event must
  // never be linked to one of Russ's sessions, or the sync would start
  // editing it.
  events = events.filter((e) => decideEvent(e, courses, profiles, decisions).kind !== "skip");
  for (const s of sessions) {
    if (s.sourceId || !s.date) continue;
    const day = String(s.date).slice(0, 10);
    const url = normUrl(s.externalUrl);
    const candidates = [];
    for (const e of events) {
      const byUrl = Boolean(url) && normUrl(e.registrationUrl) === url;
      const byDate = e.start === day && courseForEvent(e, courses) === s.course;
      if (byUrl || byDate) candidates.push({ event: e, basis: byUrl && byDate ? "url+date" : byUrl ? "url" : "date" });
    }
    if (candidates.length === 1) matches.push({ session: s, event: candidates[0].event, basis: candidates[0].basis });
    else if (candidates.length > 1) matches.push({ session: s, ambiguous: candidates.map((c) => `${c.event.id} (${c.basis})`) });
  }
  return matches;
}

function applySourceIds(matches) {
  let n = 0;
  for (const m of matches) {
    if (!m.event) continue;
    const { text } = readFrontmatter(m.session.path);
    if (/^sourceId:/m.test(text)) continue;
    const updated = text.replace(/\n---/, `\nsourceId: '${m.event.id}'\nsourceUrl: ${m.event.url}\n---`);
    writeFileSync(m.session.path, updated);
    n++;
  }
  return n;
}

// ---------------------------------------------------------------- main ----
function loadState() {
  return JSON.parse(readFileSync(STATE_PATH, "utf8"));
}

function saveState(state) {
  writeFileSync(STATE_PATH, JSON.stringify(state, null, 2) + "\n");
}

async function main() {
  let raw;
  if (FROM_DIR) {
    raw = loadFromDir(resolve(FROM_DIR));
  } else if (!USE_API) {
    raw = await loadFromSnapshot();
    if (SAVE_DIR) {
      const dir = resolve(SAVE_DIR);
      mkdirSync(dir, { recursive: true });
      writeFileSync(join(dir, "posts.json"), JSON.stringify(raw.posts, null, 2));
      writeFileSync(join(dir, "events.json"), JSON.stringify(raw.events, null, 2));
      writeFileSync(join(dir, "types.json"), JSON.stringify(raw.types, null, 2));
      writeFileSync(join(dir, "extra-types.json"), JSON.stringify(raw.extra, null, 2));
    }
  } else {
    const types = await fetchTypes();
    const [posts, events, extra] = await Promise.all([fetchAllPosts(), fetchAllEvents(), fetchExtraTypePosts(types)]);
    raw = { posts, events, types, extra };
    if (SAVE_DIR) {
      const dir = resolve(SAVE_DIR);
      mkdirSync(dir, { recursive: true });
      writeFileSync(join(dir, "posts.json"), JSON.stringify(posts, null, 2));
      writeFileSync(join(dir, "events.json"), JSON.stringify(events, null, 2));
      writeFileSync(join(dir, "types.json"), JSON.stringify(types, null, 2));
      writeFileSync(join(dir, "extra-types.json"), JSON.stringify(extra, null, 2));
    }
  }

  const posts = raw.posts.map((p) => normalisePost(p, "post"));
  for (const [slug, t] of Object.entries(raw.extra || {})) {
    if (isIgnoredType(slug)) continue;
    for (const item of t.items || []) posts.push(normalisePost(item, slug));
  }
  const events = raw.events.map(normaliseEvent);
  const publicTypes = Object.entries(raw.types || {})
    .filter(([slug, t]) => !["attachment", "nav_menu_item", "wp_block", "wp_template", "wp_template_part", "wp_navigation", "wp_font_family", "wp_font_face", "wp_global_styles"].includes(slug))
    .map(([slug, t]) => `${slug}${t.rest_base && t.rest_base !== slug ? ` (rest: ${t.rest_base})` : ""}`);
  const resourcesType = Object.keys(raw.types || {}).find((k) => /resource/i.test(k)) || null;

  const state = loadState();
  if (FORGET.length) {
    for (const id of FORGET) {
      delete state.posts[id];
      delete state.events[id];
    }
    saveState(state);
  }
  const articles = localArticles();
  const sessions = localSessions();
  const courses = localCourses();
  const profiles = localProfiles();
  const decisions = loadDecisions();
  const importedIds = new Set(sessions.map((x) => x.sourceId).filter(Boolean));
  const sessionBySourceId = Object.fromEntries(sessions.filter((x) => x.sourceId).map((x) => [x.sourceId, x]));
  const decide = (e) => decideEvent(e, courses, profiles, decisions, importedIds);

  const report = { mode: MODE, generatedAt: new Date().toISOString(), source: FROM_DIR ? "dir" : USE_API ? "api" : "snapshot", snapshot: raw.snapshot || null, postTypes: publicTypes, resourcesType, newPosts: [], newFellows: [], skippedWebinars: 0, skippedPostsByDecision: 0, webinarWriteups: 0, newEvents: [], changedEvents: [], removedEvents: [], skippedEvents: [], questions: [], possiblyMissingOnDe: [], sessionMatches: [], forgotten: FORGET, notRecorded: [], trainerMismatches: [], languageMismatches: [], sessionsToRemove: [], sessionsToLink: [], counts: {} };

  // "Today" for the upcoming/past split is the day the snapshot was built:
  // the .com snippet keeps every event starting on or after that day.
  const today = (raw.snapshot && raw.snapshot.generatedAt ? new Date(raw.snapshot.generatedAt) : new Date()).toISOString().slice(0, 10);

  // A stale snapshot means the .com snippet has stopped pushing; say so as a
  // question rather than quietly diffing old data.
  if (raw.snapshot && raw.snapshot.generatedAt) {
    const ageHours = (Date.now() - new Date(raw.snapshot.generatedAt).getTime()) / 3_600_000;
    if (!Number.isFinite(ageHours) || ageHours > SNAPSHOT_MAX_AGE_HOURS) {
      report.questions.push({ id: "snapshot", title: "Stale .com snapshot", start: raw.snapshot.generatedAt, url: SNAPSHOT_URL, reason: `the latest snapshot was generated ${Number.isFinite(ageHours) ? Math.round(ageHours) + " hours" : "an unknown time"} ago (limit ${SNAPSHOT_MAX_AGE_HOURS}); the snippet on .com may have stopped pushing` });
    }
  }

  // ---- posts
  for (const p of posts) {
    const d = decisions.posts[p.id] || {};
    const web = classifyWebinar(p, d);
    if (web && web.kind === "announcement") {
      report.skippedWebinars++;
      continue;
    }
    const prev = state.posts[p.id];
    if (prev && !prev.question) continue;
    if (d.ignore) {
      report.skippedPostsByDecision++;
      continue;
    }
    if (web && web.kind === "unsure") {
      // Raised once; again only when the post itself changes.
      if (!prev || prev.modified !== p.modified) report.questions.push({ id: p.id, title: p.title, start: p.date.slice(0, 10), url: p.link, reason: `webinar post: cannot tell an announcement from a write-up (${web.reason}); answer in sync/decisions.json with webinar: "writeup" or "announcement", or ignore` });
      continue;
    }
    if (web) report.webinarWriteups++;
    if (PROFILE_TYPES.has(p.type)) report.newFellows.push(p);
    else report.newPosts.push({ ...p, authorDecision: d.author || null, webinarNote: web ? `webinar write-up (${web.reason})` : null });
  }

  // ---- events
  const seenNow = new Set();
  for (const e of events) {
    seenNow.add(e.id);
    const cls = decide(e);
    if (cls.kind === "skip") {
      report.skippedEvents.push({ id: e.id, title: e.title, start: e.start, reason: cls.reason });
      continue;
    }
    if (cls.kind === "question") {
      // Raised once; raised again only if the event itself changes, so a
      // known open question doesn't come back every single day.
      const prev = state.events[e.id];
      if (!prev || !prev.question || eventChanges(prev, e).length) report.questions.push({ id: e.id, title: e.title, start: e.start, url: e.url, reason: cls.reason });
      continue;
    }
    const local = sessionBySourceId[e.id];
    if (local && cls.trainer && cls.trainer.unmatched.length) {
      report.questions.push({ id: e.id, title: e.title, start: e.start, url: e.url, reason: `imported as ${local.file}, but .com now names trainer "${cls.trainer.unmatched.join('", "')}" (${cls.trainer.source}), who has no coach profile on .de` });
    } else if (local && cls.trainer && cls.trainer.ids.length) {
      const have = Array.isArray(local.trainers) ? local.trainers : local.trainers ? [local.trainers] : [];
      const want = cls.trainer.ids;
      if (have.length !== want.length || have.some((id) => !want.includes(id))) {
        report.trainerMismatches.push({ id: e.id, title: e.title, start: e.start, session: local.file, local: have, localName: local.trainerName || null, com: want, source: cls.trainer.source });
      }
    }
    if (local) {
      const have = local.language || "en";
      const want = detectLanguage(e, decisions);
      if (have !== want) report.languageMismatches.push({ id: e.id, title: e.title, start: e.start, session: local.file, have, want });
    }
    const prev = state.events[e.id];
    // An event recorded as an open question that can now be placed (the
    // Trainer field was filled in, a decision was added) is new, not changed.
    if (!prev || prev.question) report.newEvents.push({ ...e, course: cls.course, trainer: cls.trainer, language: detectLanguage(e, decisions) });
    else {
      const ch = eventChanges(prev, e);
      if (ch.length) report.changedEvents.push({ ...e, changes: ch });
    }
  }
  // An event that is in the state but not in the snapshot has either been
  // cancelled on .com (its date is still ahead) or has simply taken place
  // (its date has passed; the snapshot only holds upcoming events).
  for (const [id, prev] of Object.entries(state.events)) {
    if (seenNow.has(id) || prev.skipped || prev.question) continue;
    if (prev.start && prev.start < today) continue; // it has taken place; nothing to do
    report.removedEvents.push({ id, ...prev });
  }

  // Every external session is the sync's: one whose .com event is gone or
  // that matches no .com event at all is removed. A past session is left
  // alone: its file stays as a record and the site hides it by date.
  const liveEventIds = new Set(events.filter((e) => decide(e).kind !== "skip").map((e) => e.id));
  const links = matchSessionsToEvents(sessions, events, courses, profiles, decisions);
  for (const s of sessions) {
    if (!isExternalSession(s)) continue;
    const day = String(s.date || "").slice(0, 10);
    const entry = { session: s.file, date: day, course: s.course, location: s.location || null, sourceId: s.sourceId || null };
    if (day && day < today) continue;
    if (s.sourceId) {
      if (!liveEventIds.has(s.sourceId)) report.sessionsToRemove.push({ ...entry, reason: `its .com event #${s.sourceId} is no longer an upcoming event on .com` });
      continue;
    }
    const link = links.find((m) => m.session.file === s.file);
    if (link && link.event) report.sessionsToLink.push({ ...entry, eventId: link.event.id, eventTitle: link.event.title, basis: link.basis });
    else if (link && link.ambiguous) report.questions.push({ id: s.file, title: s.file, start: day, url: s.externalUrl || null, reason: `external session matches more than one .com event (${link.ambiguous.join(", ")}); add the right sourceId by hand` });
    else report.sessionsToRemove.push({ ...entry, reason: "no upcoming .com event matches it (same registration link, or same course and date)" });
  }

  // ---- baseline extras: possibly-missing recent posts, session matches
  if (MODE === "baseline") {
    const cutoff = Date.now() - 183 * 86_400_000;
    for (const p of posts) {
      const web = classifyWebinar(p, decisions.posts[p.id] || {});
      if ((web && web.kind !== "writeup") || PROFILE_TYPES.has(p.type)) continue;
      if (new Date(p.date).getTime() < cutoff) continue;
      if (!postExistsLocally(p, articles)) report.possiblyMissingOnDe.push({ id: p.id, title: p.title, date: p.date.slice(0, 10), link: p.link });
    }
  }
  if (MODE === "baseline" || APPLY_IDS) {
    report.sessionMatches = matchSessionsToEvents(sessions, events, courses, profiles, decisions).map((m) => ({
      session: m.session.file,
      eventId: m.event ? m.event.id : null,
      eventTitle: m.event ? m.event.title : null,
      basis: m.basis || null,
      ambiguous: m.ambiguous || null,
    }));
    if (APPLY_IDS) report.counts.sourceIdsWritten = applySourceIds(matchSessionsToEvents(sessions, events, courses, profiles, decisions));
  }

  // ---- record state
  if (MODE === "baseline" || MODE === "record") {
    const next = { ...state, version: 1, baselinedAt: state.baselinedAt || new Date().toISOString(), recordedAt: new Date().toISOString() };
    next.source.postTypes = publicTypes;
    // A post or event is recorded as seen only when it was already recorded
    // (the baseline), when the sync will never import it (webinar, Fellow,
    // skipped, ignored, question), or when something here carries its
    // sourceId. A syncable item the session left out (unanswered question,
    // skipped on purpose) must come back on the next run, not vanish.
    const articleIds = new Set(localArticles().map((a) => a.sourceId).filter(Boolean));
    const sessionIds = new Set(localSessions().map((x) => x.sourceId).filter(Boolean));
    next.posts = {};
    for (const p of posts) {
      const d = decisions.posts[p.id] || {};
      const web = classifyWebinar(p, d);
      const prev = state.posts[p.id];
      const question = web && web.kind === "unsure" ? web.reason : null;
      const keep = (prev && !prev.question) || question || (web && web.kind === "announcement") || PROFILE_TYPES.has(p.type) || d.ignore || articleIds.has(p.id);
      if (!keep) {
        report.notRecorded.push({ kind: "post", id: p.id, title: p.title });
        continue;
      }
      next.posts[p.id] = { type: p.type, slug: p.slug, link: p.link, date: p.date, modified: p.modified, title: p.title, webinar: p.webinar, question };
    }
    next.events = {};
    for (const e of events) {
      const cls = decide(e);
      const prev = state.events[e.id];
      const keep = (prev && !prev.question) || cls.kind !== "sync" || sessionIds.has(e.id);
      if (!keep) {
        report.notRecorded.push({ kind: "event", id: e.id, title: e.title });
        continue;
      }
      next.events[e.id] = { title: e.title, url: e.url, start: e.start, end: e.end, cost: e.cost, registrationUrl: e.registrationUrl, modified: e.modified, country: e.country, city: e.city, online: e.online, organizers: e.organizers, skipped: cls.kind === "skip" ? cls.reason : null, question: cls.kind === "question" ? cls.reason : null };
    }
    saveState(next);
  }

  report.counts = {
    ...report.counts,
    postsOnCom: posts.length,
    webinarsOnCom: posts.filter((p) => p.webinar).length,
    webinarAnnouncements: report.skippedWebinars,
    eventsOnCom: events.length,
    eventsGermanOrOwn: report.skippedEvents.filter((x) => !/webinar or free event/.test(x.reason)).length,
    eventsWebinar: report.skippedEvents.filter((x) => /webinar or free event/.test(x.reason)).length,
    eventsUndecided: events.filter((e) => decide(e).kind === "question").length,
    eventsSyncable: events.filter((e) => decide(e).kind === "sync").length,
    decisions: Object.keys(decisions.events).length + Object.keys(decisions.posts).length + Object.keys(decisions.organizers).length,
    fellowsOnCom: posts.filter((p) => PROFILE_TYPES.has(p.type)).length,
    postsInState: Object.keys(loadState().posts).length,
    eventsInState: Object.keys(loadState().events).length,
    localSessionsWithSourceId: localSessions().filter((s) => s.sourceId).length,
    localExternalSessions: sessions.filter(isExternalSession).length,
  };

  if (WEBINARS) {
    console.log(`Webinar-category posts on .com (${posts.filter((p) => p.webinar).length}); rule: announcement = under ${WEBINAR_WRITEUP_MIN_WORDS} words with a later date or sign-up wording, write-up = ${WEBINAR_WRITEUP_MIN_WORDS}+ words without either, anything else is a question`);
    for (const p of posts.filter((p) => p.webinar)) {
      const w = classifyWebinar(p, decisions.posts[p.id] || {});
      const local = articles.find((a) => a.sourceId === p.id || a.slug === p.slug || a.urlSlug === p.slug || normTitle(a.title) === normTitle(p.title) || normTitle(a.title) === normTitle(p.title.replace(/^webinar:\s*/i, "")));
      console.log(`  - #${p.id} | ${p.date.slice(0, 10)} | ${p.title} | ${p.words === null ? "text not in snapshot" : `${p.words} words`} | sign-up: ${p.registration === null ? "?" : p.registration ? "yes" : "no"} | later date: ${p.upcomingDate || "none"} | ${w.kind} (${w.reason}) | on .de: ${local ? local.file : "no"} | in state: ${state.posts[p.id] ? "yes" : "no"} | ${p.link}`);
    }
    return;
  }

  const nothingToSync = !report.newPosts.length && !report.newEvents.length && !report.changedEvents.length && !report.removedEvents.length && !report.questions.length && !report.trainerMismatches.length && !report.languageMismatches.length && !report.sessionsToRemove.length && !report.sessionsToLink.length;
  const nothing = MODE === "check" && nothingToSync && !report.newFellows.length;

  if (JSON_OUT) {
    console.log(JSON.stringify({ ...report, nothingToSync: MODE === "check" && nothingToSync, nothingToDo: nothing }, null, 2));
    return;
  }

  const c = report.counts;
  console.log(`sync:check (${MODE}) at ${report.generatedAt}, source: ${report.source}${report.snapshot && report.snapshot.generatedAt ? ` (snapshot generated ${report.snapshot.generatedAt}, received ${report.snapshot.receivedAt || "?"}, trigger ${report.snapshot.trigger || "?"})` : ""}`);
  console.log(`  .com: ${c.postsOnCom} posts (${c.webinarsOnCom} in the Webinar category, of which ${c.webinarAnnouncements} announcements, ignored; ${c.fellowsOnCom} Fellow profiles, information only), ${c.eventsOnCom} events (${c.eventsGermanOrOwn} German or Russell's own and ${c.eventsWebinar} webinars or free events, skipped; ${c.eventsSyncable} syncable; ${c.eventsUndecided} undecided)`);
  console.log(`  post types on .com: ${report.postTypes.join(", ") || "(unknown)"}; separate "resources" type: ${report.resourcesType || "none found"}`);
  console.log(`  state: ${c.postsInState} posts, ${c.eventsInState} events recorded; ${c.localSessionsWithSourceId} local sessions carry a sourceId (${c.localExternalSessions} external sessions in total)`);
  console.log(`  decisions: ${c.decisions} in sync/decisions.json${report.skippedPostsByDecision ? ` (${report.skippedPostsByDecision} post(s) ignored by decision)` : ""}`);
  if (FORGET.length) console.log(`  forgot ${FORGET.length} id(s) from sync/state.json first: ${FORGET.join(", ")}`);
  if (MODE === "check") {
    if (nothing) {
      console.log("\nNothing to do.");
      return;
    }
    if (nothingToSync) console.log("\nNothing to sync; information only:");
    const section = (title, items, fmt) => {
      if (!items.length) return;
      console.log(`\n${title} (${items.length})`);
      for (const i of items) console.log(`  - ${fmt(i)}`);
    };
    section("New posts (non-webinar; resources count as posts)", report.newPosts, (p) => `#${p.id} ${p.title} [${p.date.slice(0, 10)}${p.author ? `, ${p.author}` : ""}${p.type !== "post" ? `, type ${p.type}` : ""}]${p.webinarNote ? ` ${p.webinarNote} |` : ""}${p.authorDecision ? ` author by decision: ${p.authorDecision} |` : ""} ${p.link}`);
    section("New non-German events", report.newEvents, (e) => `#${e.id} ${e.title} | course: ${e.course} | ${e.start}${e.end && e.end !== e.start ? ` to ${e.end}` : ""} | ${[e.city, e.country].filter(Boolean).join(", ") || (e.online ? "Online" : "?")} | ${e.cost || "no cost given"} | trainer: ${trainerLabel(e.trainer)} | language: ${e.language} | organizer: ${e.organizers.join(", ") || "-"} | ${e.registrationUrl || e.url}`);
    section("Changed non-German events", report.changedEvents, (e) => `#${e.id} ${e.title}: ${e.changes.map((ch) => `${ch.field} ${ch.from} -> ${ch.to}`).join("; ")}`);
    section("Synced sessions whose language differs from .com (set `language:` in the session file)", report.languageMismatches, (m) => `${m.session}: language ${m.have} here, .com says ${m.want} | #${m.id} ${m.title} ${m.start}`);
    section("Synced sessions whose trainer differs from .com (update the session file)", report.trainerMismatches, (m) => `${m.session}: trainers ${m.local.length ? m.local.join(", ") : "(none)"}${m.localName ? ` / trainerName ${m.localName}` : ""} here, but .com (${m.source}) says ${m.com.join(", ")} | #${m.id} ${m.title} ${m.start}`);
    section("Removed or cancelled non-German events", report.removedEvents, (e) => `#${e.id ?? "?"} ${e.title} | ${e.start}`);
    section("External sessions to remove (no upcoming .com event; .com is the source of truth)", report.sessionsToRemove, (x) => `${x.session} | ${x.course} | ${x.date} | ${x.location || "?"}${x.sourceId ? ` | sourceId ${x.sourceId}` : ""}: ${x.reason}`);
    section("External sessions matching a .com event without a sourceId (add it, or run --apply-source-ids)", report.sessionsToLink, (x) => `${x.session} -> #${x.eventId} ${x.eventTitle} (matched by ${x.basis})`);
    section("Questions for Russ", report.questions, (q) => `#${q.id} ${q.title} (${q.start}): ${q.reason} ${q.url || ""}`);
    section("New Fellows on .com (information only, never imported; update the About page by hand)", report.newFellows, (p) => `${p.title} [${p.date.slice(0, 10)}] ${p.link}`);
    if (APPLY_IDS) {
      console.log(`\nExisting sessions matched to .com events (${report.sessionMatches.filter((m) => m.eventId).length} matched, ${report.sessionMatches.filter((m) => m.ambiguous).length} ambiguous), ${c.sourceIdsWritten} sourceIds written:`);
      for (const m of report.sessionMatches) console.log(`  - ${m.session} -> ${m.eventId ? `#${m.eventId} ${m.eventTitle} (matched by ${m.basis})` : `ambiguous: ${m.ambiguous.join(", ")}`}`);
      const unmatched = sessions.filter((s) => isExternalSession(s) && !s.sourceId && !report.sessionMatches.some((m) => m.session === s.file));
      if (unmatched.length) {
        console.log(`\nExternal sessions with no .com event in the snapshot (${unmatched.length}; .com is the source of truth, so these are removed):`);
        for (const s of unmatched) console.log(`  - ${s.file} | ${s.course} | ${String(s.date).slice(0, 10)} | ${s.location || "?"} | ${s.externalUrl || ""}`);
      }
    }
  } else {
    console.log(`\nState ${MODE === "baseline" ? "baselined" : "recorded"} in sync/state.json.`);
    if (report.notRecorded.length) {
      console.log(`\nNot recorded as seen, because nothing here carries their sourceId yet; they come back on the next run (${report.notRecorded.length}):`);
      for (const n of report.notRecorded) console.log(`  - ${n.kind} #${n.id} ${n.title}`);
    }
    if (report.possiblyMissingOnDe.length) {
      console.log(`\nRecent .com posts (last 6 months, non-webinar) with no obvious counterpart on .de, for information only (${report.possiblyMissingOnDe.length}):`);
      for (const p of report.possiblyMissingOnDe) console.log(`  - #${p.id} ${p.title} [${p.date}] ${p.link}`);
    } else if (MODE === "baseline") console.log("\nNo recent non-webinar .com posts look missing on .de.");
    if (report.sessionMatches.length) {
      console.log(`\nExisting sessions matched to .com events (${report.sessionMatches.filter((m) => m.eventId).length} matched, ${report.sessionMatches.filter((m) => m.ambiguous).length} ambiguous)${APPLY_IDS ? `, ${c.sourceIdsWritten} sourceIds written` : ", not written (add --apply-source-ids)"}:`);
      for (const m of report.sessionMatches) console.log(`  - ${m.session} -> ${m.eventId ? `#${m.eventId} ${m.eventTitle} (matched by ${m.basis})` : `ambiguous: ${m.ambiguous.join(", ")}`}`);
    }
    if (report.questions.length) {
      console.log(`\nEvents that need a decision before they can ever sync (${report.questions.length}):`);
      for (const q of report.questions) console.log(`  - #${q.id} ${q.title} (${q.start}): ${q.reason}`);
    }
  }
}

main().catch((e) => {
  console.error(`sync:check failed: ${e.message}`);
  process.exit(e instanceof ChallengeError ? 3 : 1);
});
