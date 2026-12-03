// Generates netlify/functions/lib/widerruf-notice.generated.js from § 6 of the
// AGB (src/content/legal-pages/agb.md), so the withdrawal notice
// (Widerrufsbelehrung + Muster-Widerrufsformular) in the booker confirmation
// email is the AGB page's own text and the two cannot drift apart. There is no
// hand copy of § 6 anywhere: edit agb.md, and the next build regenerates this
// file (`npm run build` runs this script first; the generated file is also
// committed so the email preview and the function tests work without a build).
//
//   node scripts/build-widerruf-notice.mjs           write the generated file
//   node scripts/build-widerruf-notice.mjs --check   fail if it is out of date
//
// The AGB is written in a small slice of Markdown, and this reads exactly that
// slice: `## ` heading, `### ` sub-headings, paragraphs, `* ` list items,
// `[text](url)` links, bare https:// URLs and `\*` escapes. Anything else in
// § 6 (bold, tables, nested lists) makes the script fail instead of guessing,
// so the notice can never lose formatting silently.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const SOURCE = join(root, "src/content/legal-pages/agb.md");
const TARGET = join(root, "netlify/functions/lib/widerruf-notice.generated.js");

const SECTION_START = /^## (§ 6 .*)$/;
const SECTION_END = /^## /;

/** Splits one line of AGB text into `{ text }` / `{ text, href }` segments. */
export function parseInline(line) {
  const segments = [];
  const token = /\[([^\]]+)\]\(([^)\s]+)\)|(https?:\/\/[^\s)]+[^\s).,;:])/g;
  let cursor = 0;
  const pushText = (raw) => {
    if (!raw) return;
    if (/[*_`<>]/.test(raw.replace(/\\\*/g, ""))) {
      throw new Error(`build-widerruf-notice: unsupported Markdown in § 6 text: "${raw}"`);
    }
    segments.push({ text: raw.replace(/\\\*/g, "*") });
  };
  for (const match of line.matchAll(token)) {
    pushText(line.slice(cursor, match.index));
    if (match[1] !== undefined) segments.push({ text: match[1], href: match[2] });
    else segments.push({ text: match[3], href: match[3] });
    cursor = match.index + match[0].length;
  }
  pushText(line.slice(cursor));
  return segments;
}

/** Reads § 6 out of the AGB Markdown as `{ heading, blocks }`. */
export function extractNotice(markdown) {
  const lines = markdown.split("\n");
  const start = lines.findIndex((line) => SECTION_START.test(line));
  if (start === -1) throw new Error("build-widerruf-notice: no '## § 6 ...' heading found in agb.md");
  let end = lines.findIndex((line, i) => i > start && SECTION_END.test(line));
  if (end === -1) end = lines.length;

  const heading = lines[start].match(SECTION_START)[1];
  const blocks = [];
  let list = null;
  for (const raw of lines.slice(start + 1, end)) {
    const line = raw.trimEnd();
    if (!line.trim()) {
      list = null;
      continue;
    }
    if (line.startsWith("### ")) {
      list = null;
      blocks.push({ type: "h3", text: line.slice(4).trim() });
    } else if (line.startsWith("* ")) {
      if (!list) {
        list = { type: "ul", items: [] };
        blocks.push(list);
      }
      list.items.push(parseInline(line.slice(2).trim()));
    } else if (/^(#|\s|>|\d+\.|-\s)/.test(line)) {
      throw new Error(`build-widerruf-notice: unsupported Markdown in § 6: "${line}"`);
    } else {
      list = null;
      blocks.push({ type: "p", inline: parseInline(line.trim()) });
    }
  }
  if (blocks.length === 0) throw new Error("build-widerruf-notice: § 6 of agb.md is empty");
  return { heading, blocks };
}

export function renderModule(notice) {
  return `// GENERATED from § 6 of src/content/legal-pages/agb.md by
// scripts/build-widerruf-notice.mjs. Do not edit by hand: change the AGB and
// run \`node scripts/build-widerruf-notice.mjs\` (\`npm run build\` does it too).
export const WIDERRUF_NOTICE = ${JSON.stringify(notice, null, 2)};
`;
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  const output = renderModule(extractNotice(readFileSync(SOURCE, "utf8")));
  if (process.argv.includes("--check")) {
    if (!existsSync(TARGET) || readFileSync(TARGET, "utf8") !== output) {
      console.error("build-widerruf-notice: widerruf-notice.generated.js is out of date. Run: node scripts/build-widerruf-notice.mjs");
      process.exit(1);
    }
    console.log("build-widerruf-notice: widerruf-notice.generated.js matches § 6 of the AGB.");
  } else {
    writeFileSync(TARGET, output);
    console.log("build-widerruf-notice: wrote netlify/functions/lib/widerruf-notice.generated.js");
  }
}
