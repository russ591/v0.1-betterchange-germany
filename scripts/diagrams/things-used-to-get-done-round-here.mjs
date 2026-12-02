// Generates the three figures of the Insights article "Things used to get done
// round here" (src/content/insights-articles/things-used-to-get-done-round-here.md
// and de/things-used-to-get-done-round-here.md), in English and German.
//
// The article's bodyHtml holds the OUTPUT of this script, pasted in at the
// [DIAGRAM n] markers. To change a diagram, edit it here, regenerate with
//   node scripts/diagrams/things-used-to-get-done-round-here.mjs <out-dir>
// (writes figure-<n>-<lang>.html) and paste the result over the old figure.
//
// Why inline SVG: it inherits the page font, its text stays real text (so it can
// be translated and read by screen readers), and nothing is loaded from outside.
// The title, key and note are plain HTML around the SVG so they wrap and scale
// like body text; only the board itself is drawn. Colours are written out as hex
// values (the site's tokens), because Tailwind classes are not generated for
// markup that lives in content files. The styling hooks (.article-figure,
// .figure-title, .figure-scroll, .figure-key, .figure-note) are in
// src/styles/global.css.
import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

// ---------------------------------------------------------------- colours
const INK = "#0a0a0a";
const N200 = "#e4e4e4";
const N300 = "#cccccc";
const N500 = "#666666";
const N600 = "#525252";
const MIST = "#f9f8f4";
const LIME = "#9aff5b";
const LIME_TINT = "#e6ffd6";
const BLUE = { fill: "#cfe3ff", stroke: "#6f9ee6", line: "#8fb4ee" };
const TEAM = { purple: "#8b5cf6", green: "#16a34a", yellow: "#facc15" };
const LANE = {
  must: { fill: "#d9f3dd", stroke: "#6fcf7f" },
  defect: { fill: "#fbd9e8", stroke: "#ee86b2" },
  service: { fill: "#fde3c8", stroke: "#f0a35a" },
};

// ----------------------------------------------------------------- labels
const LABELS = {
  en: {
    teamName: { purple: "Team Purple", green: "Team Green", yellow: "Team Yellow" },
    ideas: ["Ideas"],
    ready: ["Ready to", "start"],
    inProgress: "Projects in progress",
    inProgressSub: "max 4 at a time (was 5)",
    monitoring: ["In monitoring"],
    sub: ["Project", "Refinement", "Ready to pull", "In sprint (15)", "Done"],
    bracketBacklog: "a horizontal backlog",
    bracketWork: "work being done",
    f1: {
      title: "Each project in progress got its own row, and its stories moved along it",
      keyProject: "Project: a big piece of work",
      keyStory: "Story: one part of a project",
    },
    f2: {
      title: "As other parts of the business joined, three lanes went in under the projects",
      must: ["Department must-haves", "jobs under 5 days"],
      defect: ["Production defects", "severity 1 to 4"],
      service: ["Service requests", "small department tasks"],
      backlog: ["Backlog"],
      pull5: ["Ready to pull", "(max 5)"],
      prog5: ["In progress", "(max 5)"],
      pull: ["Ready to pull"],
      prog3: ["In progress", "(max 3)"],
      prog: ["In progress"],
      done: ["Done"],
      note:
        "In progress lines up with In sprint above. The same teams pulled small jobs and defects there too, with the same coloured labels, so everything they were working on was in one place.",
    },
    f3: {
      title: "Each team pulled its work from the Level 2 board onto its own board",
      board: "Level 2 board",
      cols: ["Refinement", "Ready to pull", "In sprint", "Done"],
      rows: ["Project", "Project", "Must-haves", "Defects"],
      teamBoard: { purple: "Team Purple's board", green: "Team Green's board", yellow: "Team Yellow's board" },
      sprintBacklog: ["Sprint", "backlog"],
      inProgress: "In progress",
      sub: ["To do", "Doing", "Done"],
      validation: "Validation",
      done: "Done",
      same: ["same", "layout"],
      keyStory: "Story",
      keyJob: "Small job",
      keyDefect: "Defect",
      keyTask: "Task",
      keyLine: "pulled onto a team board, in that team's colour",
    },
  },
  de: {
    teamName: { purple: "Team Lila", green: "Team Grün", yellow: "Team Gelb" },
    ideas: ["Ideen"],
    ready: ["Bereit", "zum Start"],
    inProgress: "Projekte in Arbeit",
    inProgressSub: "max. 4 gleichzeitig (vorher 5)",
    monitoring: ["Im Monitoring"],
    sub: ["Projekt", "Refinement", "Ready to pull", "Im Sprint (15)", "Erledigt"],
    bracketBacklog: "ein horizontales Backlog",
    bracketWork: "hier wird gearbeitet",
    f1: {
      title: "Jedes laufende Projekt bekam eine eigene Zeile, und seine Stories wanderten entlang dieser Zeile",
      keyProject: "Projekt: ein großes Arbeitspaket",
      keyStory: "Story: ein Teil eines Projekts",
    },
    f2: {
      title: "Als andere Bereiche dazukamen, entstanden drei neue Bahnen unter den Projekten",
      must: ["Must-haves der Abteilung", "Aufgaben unter 5 Tagen"],
      defect: ["Produktionsfehler", "Schweregrad 1 bis 4"],
      service: ["Service-Anfragen", "kleine Aufgaben der Abteilung"],
      backlog: ["Backlog"],
      pull5: ["Ready to pull", "(max. 5)"],
      prog5: ["In Arbeit", "(max. 5)"],
      pull: ["Ready to pull"],
      prog3: ["In Arbeit", "(max. 3)"],
      prog: ["In Arbeit"],
      done: ["Erledigt"],
      note:
        "In Arbeit liegt direkt unter Im Sprint. Dieselben Teams zogen dort auch kleinere Aufgaben und Fehler, mit denselben Farbmarkierungen. So war alles, woran sie arbeiteten, an einem Ort.",
    },
    f3: {
      title: "Jedes Team zog seine Arbeit vom Level-2-Board auf sein eigenes Board",
      board: "Level-2-Board",
      cols: ["Refinement", "Ready to pull", "Im Sprint", "Erledigt"],
      rows: ["Projekt", "Projekt", "Must-haves", "Fehler"],
      teamBoard: { purple: "Board von Team Lila", green: "Board von Team Grün", yellow: "Board von Team Gelb" },
      sprintBacklog: ["Sprint-", "Backlog"],
      inProgress: "In Arbeit",
      sub: ["To do", "Doing", "Done"],
      validation: "Validierung",
      done: "Erledigt",
      same: ["gleicher", "Aufbau"],
      keyStory: "Story",
      keyJob: "Kleine Aufgabe",
      keyDefect: "Fehler",
      keyTask: "Task",
      keyLine: "auf ein Team-Board gezogen, in der Farbe des Teams",
    },
  },
};

// ---------------------------------------------------------------- helpers
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const n = (v) => Math.round(v * 10) / 10;

function rect(x, y, w, h, o = {}) {
  const { fill = "none", stroke = "none", sw = 1, rx = 0, dash, op } = o;
  return `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}"${rx ? ` rx="${rx}"` : ""} fill="${fill}" stroke="${stroke}" stroke-width="${sw}"${dash ? ` stroke-dasharray="${dash}"` : ""}${op != null ? ` opacity="${op}"` : ""}/>`;
}
function line(x1, y1, x2, y2, o = {}) {
  const { stroke = N200, sw = 1, dash } = o;
  return `<line x1="${n(x1)}" y1="${n(y1)}" x2="${n(x2)}" y2="${n(y2)}" stroke="${stroke}" stroke-width="${sw}"${dash ? ` stroke-dasharray="${dash}"` : ""}/>`;
}
// Text with optional manual line breaks. `lines` is a string or an array.
function text(x, y, lines, o = {}) {
  const { size = 10, weight = 400, anchor = "middle", fill = INK, lh = size + 2, italic = false } = o;
  const arr = Array.isArray(lines) ? lines : [lines];
  const tspans = arr.map((l, i) => `<tspan x="${n(x)}" ${i === 0 ? "" : `dy="${lh}"`}>${esc(l)}</tspan>`.replace(' >', ">")).join("");
  return `<text x="${n(x)}" y="${n(y)}" font-size="${size}" font-weight="${weight}" text-anchor="${anchor}" fill="${fill}"${italic ? ' font-style="italic"' : ""}>${tspans}</text>`;
}
function square(x, y, color) {
  return `<rect x="${n(x)}" y="${n(y)}" width="8" height="8" rx="1.5" fill="${color}" stroke="${INK}" stroke-opacity=".45" stroke-width=".7"/>`;
}
// A card with two placeholder text lines; `teams` squares sit at the right.
function card(x, y, w, h, kind, teams = []) {
  const style =
    kind === "project"
      ? { fill: BLUE.fill, stroke: BLUE.stroke, line: BLUE.line }
      : kind === "job"
        ? { fill: LANE.must.fill, stroke: LANE.must.stroke, line: "#9fd9aa" }
        : kind === "defect"
          ? { fill: LANE.defect.fill, stroke: LANE.defect.stroke, line: "#f1a9c9" }
          : kind === "service"
            ? { fill: LANE.service.fill, stroke: LANE.service.stroke, line: "#f5c595" }
            : { fill: "#ffffff", stroke: "#b8b8b8", line: "#d6d6d6" };
  const out = [rect(x, y, w, h, { fill: style.fill, stroke: style.stroke, sw: 1, rx: kind === "project" ? 4 : 3 })];
  const lineW = Math.min(w - 12 - teams.length * 11, kind === "project" ? w - 14 : 30);
  out.push(line(x + 6, y + h / 2 - (kind === "project" ? 5 : 3.5), x + 6 + lineW, y + h / 2 - (kind === "project" ? 5 : 3.5), { stroke: style.line, sw: 2 }));
  out.push(line(x + 6, y + h / 2 + (kind === "project" ? 5 : 3.5), x + 6 + lineW * 0.62, y + h / 2 + (kind === "project" ? 5 : 3.5), { stroke: style.line, sw: 2 }));
  teams.forEach((t, i) => out.push(square(x + w - 12 - i * 11, y + h / 2 - 4, TEAM[t])));
  return out.join("");
}
// Stack `count` equal items vertically centred in a cell.
function stackY(top, cellH, count, itemH, gap = 4) {
  const total = count * itemH + (count - 1) * gap;
  const start = top + (cellH - total) / 2;
  return Array.from({ length: count }, (_, i) => start + i * (itemH + gap));
}

// Column geometry of the Level 2 board (figures 1 and 2).
const COL = {
  ideas: { x: 8, w: 84 },
  ready: { x: 96, w: 84 },
  proj: { x: 184, w: 92 },
  ref: { x: 280, w: 78 },
  pull: { x: 362, w: 78 },
  sprint: { x: 444, w: 84 },
  done: { x: 532, w: 66 },
  mon: { x: 602, w: 90 },
};
const BOARD_TOP = 6;
const BOARD_BOTTOM = 408;
const ROW_TOP = 68;
const ROW_H = 84;

// The Level 2 board of figure 1 (also drawn faded at the top of figure 2).
function levelTwoBoard(L, { brackets = true } = {}) {
  const o = [];
  const panel = (c) => rect(c.x, BOARD_TOP, c.w, BOARD_BOTTOM - BOARD_TOP, { fill: MIST, stroke: N200, rx: 8 });
  // outer columns and the group panel for the projects in progress
  o.push(panel(COL.ideas), panel(COL.ready), panel(COL.mon));
  o.push(rect(COL.proj.x, BOARD_TOP, COL.done.x + COL.done.w - COL.proj.x, BOARD_BOTTOM - BOARD_TOP, { fill: MIST, stroke: N200, rx: 8 }));
  // the In sprint column is shaded
  o.push(rect(COL.sprint.x, 44, COL.sprint.w, BOARD_BOTTOM - 44, { fill: LIME_TINT, stroke: LIME, sw: 1 }));
  // sub-column separators, sub-header rule and row rules
  [COL.ref, COL.pull, COL.done].forEach((c) => o.push(line(c.x - 2, 44, c.x - 2, BOARD_BOTTOM, { stroke: N200 })));
  o.push(line(COL.proj.x, 64, COL.done.x + COL.done.w, 64, { stroke: N200 }));
  [1, 2, 3].forEach((i) => o.push(line(COL.proj.x + 4, ROW_TOP + ROW_H * i, COL.done.x + COL.done.w - 4, ROW_TOP + ROW_H * i, { stroke: N300, dash: "3 3" })));
  // headers
  const mid = (c) => c.x + c.w / 2;
  o.push(text(mid(COL.ideas), 25, L.ideas, { size: 11, weight: 600 }));
  o.push(text(mid(COL.ready), 22, L.ready, { size: 11, weight: 600, lh: 13 }));
  o.push(text(mid(COL.mon), 25, L.monitoring, { size: 11, weight: 600 }));
  o.push(text((COL.proj.x + COL.done.x + COL.done.w) / 2, 22, L.inProgress, { size: 11, weight: 600 }));
  o.push(text((COL.proj.x + COL.done.x + COL.done.w) / 2, 35, L.inProgressSub, { size: 10, fill: N600 }));
  [COL.proj, COL.ref, COL.pull, COL.sprint, COL.done].forEach((c, i) => o.push(text(mid(c), 57, L.sub[i], { size: 10, weight: i === 3 ? 600 : 500, fill: N600 })));

  // project cards
  const proj = (c, y, w = 72, h = 38) => card(c.x + (c.w - w) / 2, y, w, h, "project");
  [54 + 10, 54 + 10 + 48, 54 + 10 + 96, 54 + 10 + 144].forEach((y) => o.push(proj(COL.ideas, y)));
  [64, 112].forEach((y) => o.push(proj(COL.ready, y)));
  [64, 112, 160].forEach((y) => o.push(proj(COL.mon, y)));
  for (let r = 0; r < 4; r++) o.push(card(COL.proj.x + 8, ROW_TOP + ROW_H * r + (ROW_H - 42) / 2, 76, 42, "project"));

  // stories along each row
  const SH = 22;
  const refN = [3, 2, 3, 2];
  const pullN = [2, 1, 2, 1];
  const sprint = [[["purple"], ["green"]], [["purple", "yellow"]], [["green"]], [["yellow"]]];
  const doneN = [2, 3, 1, 2];
  for (let r = 0; r < 4; r++) {
    const top = ROW_TOP + ROW_H * r;
    stackY(top, ROW_H, refN[r], SH).forEach((y) => o.push(card(COL.ref.x + 11, y, 56, SH, "story")));
    stackY(top, ROW_H, pullN[r], SH).forEach((y) => o.push(card(COL.pull.x + 11, y, 56, SH, "story")));
    stackY(top, ROW_H, sprint[r].length, SH).forEach((y, i) => o.push(card(COL.sprint.x + 14, y, 56, SH, "story", sprint[r][i])));
    stackY(top, ROW_H, doneN[r], SH).forEach((y) => o.push(card(COL.done.x + 9, y, 48, SH, "story")));
  }
  if (brackets) {
    const bx = (x1, x2, label) =>
      `<path d="M${x1} 412 V418 H${x2} V412" fill="none" stroke="${N500}" stroke-width="1.2"/>` + text((x1 + x2) / 2, 432, label, { size: 10.5, fill: N600, italic: true });
    o.push(bx(COL.ref.x + 4, COL.pull.x + COL.pull.w - 2, L.bracketBacklog));
    o.push(bx(COL.sprint.x + 4, COL.sprint.x + COL.sprint.w - 4, L.bracketWork));
  }
  return o.join("");
}

// ---------------------------------------------------------- figure shells
function svgWrap(w, h, label, inner) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(label)}" style="width:100%;min-width:${Math.min(w, 600)}px;height:auto;display:block" font-family="inherit">${inner}</svg>`;
}
function swatch(kind, color) {
  const styles = {
    project: `background:${BLUE.fill};border-color:${BLUE.stroke}`,
    story: `background:#ffffff;border-color:#b8b8b8`,
    job: `background:${LANE.must.fill};border-color:${LANE.must.stroke}`,
    defect: `background:${LANE.defect.fill};border-color:${LANE.defect.stroke}`,
    team: `background:${color};border-color:rgba(10,10,10,.45);width:.7em;height:.7em`,
    task: `background:#bdbdbd;border-color:#9a9a9a;width:.6em;height:.6em`,
  };
  return `<span class="key-swatch" style="${styles[kind]}"></span>`;
}
function keyLine(svgInner) {
  return `<svg class="key-line" viewBox="0 0 40 10" width="40" height="10" aria-hidden="true">${svgInner}</svg>`;
}
function figure({ title, svg, key, note, caption }) {
  return [
    `<figure class="article-figure">`,
    `<p class="figure-title">${esc(title)}</p>`,
    `<div class="figure-scroll" tabindex="0">${svg}</div>`,
    key ? `<ul class="figure-key">${key.map((k) => `<li>${k}</li>`).join("")}</ul>` : "",
    note ? `<p class="figure-note">${esc(note)}</p>` : "",
    `<figcaption><em>${esc(caption)}</em></figcaption>`,
    `</figure>`,
  ]
    .filter(Boolean)
    .join("\n");
}
const teamKey = (L) => ["purple", "green", "yellow"].map((t) => `${swatch("team", TEAM[t])}${esc(L.teamName[t])}`);

// ---------------------------------------------------------------- figure 1
export function figure1(lang, caption) {
  const L = LABELS[lang];
  const svg = svgWrap(700, 438, L.f1.title, levelTwoBoard(L));
  return figure({
    title: L.f1.title,
    svg,
    key: [`${swatch("project")}${esc(L.f1.keyProject)}`, `${swatch("story")}${esc(L.f1.keyStory)}`, ...teamKey(L)],
    caption,
  });
}

// ---------------------------------------------------------------- figure 2
export function figure2(lang, caption) {
  const L = LABELS[lang];
  const F = L.f2;
  const o = [];
  o.push(`<g opacity=".4">${levelTwoBoard(L, { brackets: false })}</g>`);

  // lanes, lined up under the project columns from Refinement to Done
  const lanes = [
    { key: "must", label: F.must, tint: LANE.must, kind: "job", y: 420, cols: [["ref", F.backlog], ["pull", F.pull5], ["sprint", F.prog5], ["done", F.done]], counts: { ref: 3, pull: 3, sprint: 3, done: 2 }, teams: [["purple"], ["green"], ["yellow"]] },
    { key: "defect", label: F.defect, tint: LANE.defect, kind: "defect", y: 538, cols: [["pull", F.pull], ["sprint", F.prog3], ["done", F.done]], counts: { pull: 2, sprint: 2, done: 3 }, teams: [["green"], ["purple"]] },
    { key: "service", label: F.service, tint: LANE.service, kind: "service", y: 656, cols: [["pull", F.pull], ["sprint", F.prog], ["done", F.done]], counts: { pull: 2, sprint: 2, done: 2 }, teams: [["yellow"], ["purple", "green"]] },
  ];
  const HEAD = 30;
  const BODY = 78;
  const right = COL.done.x + COL.done.w;
  for (const lane of lanes) {
    const firstCol = COL[lane.cols[0][0]];
    const fx = firstCol.x - 4;
    o.push(rect(fx, lane.y, right + 4 - fx, HEAD + BODY, { fill: MIST, stroke: N200, rx: 8 }));
    // the In progress column is shaded and lines up with In sprint above
    o.push(rect(COL.sprint.x, lane.y, COL.sprint.w, HEAD + BODY, { fill: LIME_TINT, stroke: LIME }));
    lane.cols.slice(1).forEach(([c]) => c !== "sprint" && o.push(line(COL[c].x - 2, lane.y + 4, COL[c].x - 2, lane.y + HEAD + BODY - 4, { stroke: N200 })));
    o.push(line(fx + 4, lane.y + HEAD, right, lane.y + HEAD, { stroke: N200 }));
    for (const [c, label] of lane.cols) {
      const col = COL[c];
      o.push(text(col.x + col.w / 2, lane.y + (label.length > 1 ? 13 : 19), label, { size: 10, weight: c === "sprint" ? 600 : 500, fill: N600, lh: 11 }));
      const ys = stackY(lane.y + HEAD, BODY, lane.counts[c], 22);
      ys.forEach((y, i) => {
        const teams = c === "sprint" ? lane.teams[i % lane.teams.length] : [];
        o.push(card(col.x + (col.w - (c === "done" ? 48 : 56)) / 2, y, c === "done" ? 48 : 56, 22, lane.kind, teams));
      });
    }
    // lane label to the left
    const mid = lane.y + (HEAD + BODY) / 2;
    o.push(rect(8, mid - 34, 258, 68, { fill: lane.tint.fill, stroke: lane.tint.stroke, sw: 1.2, rx: 8 }));
    o.push(text(22, mid - 4, lane.label[0], { size: 13, weight: 600, anchor: "start" }));
    o.push(text(22, mid + 15, lane.label[1], { size: 11, anchor: "start", fill: N600 }));
  }
  const svg = svgWrap(700, 774, F.title, o.join(""));
  return figure({ title: F.title, svg, key: teamKey(L), note: F.note, caption });
}

// ---------------------------------------------------------------- figure 3
export function figure3(lang, caption) {
  const L = LABELS[lang];
  const F = L.f3;
  const o = [];
  const laneX = { green: 268, yellow: 328, purple: 388 }; // centres of the team lanes
  const SPRINT = { x: 238, w: 180 };
  const colsX = [
    { x: 90, w: 70 },
    { x: 164, w: 70 },
    SPRINT,
    { x: 422, w: 66 },
  ];
  const ROW0 = 48;
  const RH = 34;
  const BOT = ROW0 + RH * 4;

  // title + board frame
  o.push(text(8, 14, F.board, { size: 11, weight: 600, anchor: "start" }));
  o.push(rect(8, 20, 484, BOT + 4 - 20, { fill: MIST, stroke: N200, rx: 8 }));
  // faded parts: headers, row labels, other columns, ghost cards
  const faded = [];
  colsX.forEach((c, i) => i !== 2 && faded.push(text(c.x + c.w / 2, 38, F.cols[i], { size: 10, weight: 500, fill: N600 })));
  F.rows.forEach((r, i) => faded.push(text(16, ROW0 + RH * i + RH / 2 + 3.5, r, { size: 10, anchor: "start", fill: N600 })));
  [colsX[0], colsX[1], colsX[3]].forEach((c) => faded.push(line(c.x - 2, 26, c.x - 2, BOT, { stroke: N200 })));
  const ghost = (c, row, w = 50) => card(c.x + (c.w - w) / 2, ROW0 + RH * row + (RH - 22) / 2, w, 22, "story");
  faded.push(ghost(colsX[0], 0), ghost(colsX[0], 1), ghost(colsX[0], 3), ghost(colsX[1], 0), ghost(colsX[1], 2), ghost(colsX[3], 3, 44));
  o.push(`<g opacity=".4">${faded.join("")}</g>`);
  // In sprint column: shaded, at full strength
  o.push(rect(SPRINT.x, 26, SPRINT.w, BOT - 26, { fill: LIME_TINT, stroke: LIME }));
  o.push(text(SPRINT.x + SPRINT.w / 2, 38, F.cols[2], { size: 10, weight: 600, fill: N600 }));
  for (let i = 1; i < 4; i++) o.push(line(12, ROW0 + RH * i, 488, ROW0 + RH * i, { stroke: N300, dash: "3 3", sw: 0.8 }));
  o.push(line(12, 44, 488, 44, { stroke: N200 }));

  // items on the wall (In sprint), by team lane
  const item = (team, row, kind) => ({ team, row, kind, x: laneX[team] - 25, y: ROW0 + RH * row + (RH - 22) / 2 });
  const items = [item("green", 0, "story"), item("purple", 0, "story"), item("purple", 1, "story"), item("yellow", 2, "job"), item("green", 3, "defect"), item("purple", 3, "defect")];

  // team boards (frames at the bottom) and the dashed lines down to them
  const TOP = 252;
  const spine = (team, x2, yElbow) => {
    const first = items.filter((i) => i.team === team).sort((a, b) => a.row - b.row)[0];
    const x = laneX[team];
    const path = x2 === x ? `M${x} ${first.y + 22} V${TOP}` : `M${x} ${first.y + 22} V${yElbow} H${x2} V${TOP}`;
    return `<path d="${path}" fill="none" stroke="${TEAM[team]}" stroke-width="2.2" stroke-dasharray="5 4" stroke-linejoin="round"/>`;
  };
  o.push(spine("green", 48, 212), spine("yellow", 230, 230), spine("purple", 388, 0));
  items.forEach((it) => o.push(card(it.x, it.y, 50, 22, it.kind, [it.team])));

  // the three team boards
  const boardTitle = (x, team) => square(x + 8, 261, TEAM[team]) + text(x + 21, 269, F.teamBoard[team], { size: 10.5, weight: 600, anchor: "start" });
  // Team Purple's board, in full
  const PX = 347;
  o.push(rect(PX, TOP, 330, 152, { fill: "#ffffff", stroke: TEAM.purple, sw: 1.6, rx: 8 }));
  o.push(boardTitle(PX, "purple"));
  const pc = { back: { x: PX + 6, w: 70 }, todo: { x: PX + 80, w: 40 }, doing: { x: PX + 120, w: 40 }, pdone: { x: PX + 160, w: 40 }, val: { x: PX + 204, w: 60 }, done: { x: PX + 268, w: 56 } };
  o.push(rect(PX + 80, 278, 120, 118, { fill: LIME_TINT, stroke: LIME }));
  [pc.back, pc.val, pc.done].forEach((c) => o.push(rect(c.x, 278, c.w, 118, { fill: MIST, stroke: N200, rx: 3 })));
  o.push(line(pc.doing.x, 304, pc.doing.x, 396, { stroke: N200 }), line(pc.pdone.x, 304, pc.pdone.x, 396, { stroke: N200 }));
  o.push(text(pc.back.x + 35, 290, F.sprintBacklog, { size: 9.5, weight: 500, fill: N600, lh: 10 }));
  o.push(text(PX + 140, 289, F.inProgress, { size: 9.5, weight: 600, fill: N600 }));
  [pc.todo, pc.doing, pc.pdone].forEach((c, i) => o.push(text(c.x + c.w / 2, 300, F.sub[i], { size: 8.5, fill: N600 })));
  o.push(text(pc.val.x + 30, 292, F.validation, { size: 9.5, weight: 500, fill: N600 }));
  o.push(text(pc.done.x + 28, 292, F.done, { size: 9.5, weight: 500, fill: N600 }));
  // its sprint backlog holds exactly the Purple items from the wall
  [["story", 310], ["story", 336], ["defect", 362]].forEach(([k, y]) => o.push(card(pc.back.x + 10, y, 50, 22, k, ["purple"])));
  const task = (x, y) => `<rect x="${x}" y="${y}" width="9" height="9" rx="1.5" fill="#bdbdbd" stroke="#9a9a9a" stroke-width=".6"/>`;
  [[pc.todo.x + 7, 312], [pc.todo.x + 22, 312], [pc.todo.x + 7, 327], [pc.todo.x + 22, 327], [pc.todo.x + 7, 342]].forEach(([x, y]) => o.push(task(x, y)));
  [[pc.doing.x + 7, 312], [pc.doing.x + 22, 312], [pc.doing.x + 7, 327]].forEach(([x, y]) => o.push(task(x, y)));
  [[pc.pdone.x + 7, 312], [pc.pdone.x + 22, 312]].forEach(([x, y]) => o.push(task(x, y)));

  // Team Green's and Team Yellow's boards: smaller, same layout
  const small = (x, w, team, boxCentre, itemsHere) => {
    const r = [];
    r.push(rect(x, TOP, w, 118, { fill: "#ffffff", stroke: TEAM[team], sw: 1.6, rx: 8 }));
    r.push(boardTitle(x, team));
    r.push(rect(boxCentre - 32, 276, 64, 33 + itemsHere.length * 26, { fill: MIST, stroke: N200, rx: 3 }));
    r.push(text(boxCentre, 288, F.sprintBacklog, { size: 9, weight: 500, fill: N600, lh: 9.5 }));
    itemsHere.forEach((k, i) => r.push(card(boxCentre - 25, 304 + i * 26, 50, 22, k, [team])));
    r.push(text(boxCentre + 32 + (x + w - (boxCentre + 32)) / 2, 318, F.same, { size: 10, fill: N500, italic: true, lh: 12 }));
    return r.join("");
  };
  o.push(small(8, 170, "green", 48, ["story", "defect"]));
  o.push(small(190, 150, "yellow", 230, ["job"]));

  const svg = svgWrap(700, 416, F.title, o.join(""));
  return figure({
    title: F.title,
    svg,
    key: [
      `${swatch("story")}${esc(F.keyStory)}`,
      `${swatch("job")}${esc(F.keyJob)}`,
      `${swatch("defect")}${esc(F.keyDefect)}`,
      `${swatch("task")}${esc(F.keyTask)}`,
      `${keyLine(`<line x1="0" y1="2" x2="40" y2="2" stroke="${TEAM.purple}" stroke-width="2" stroke-dasharray="5 4"/><line x1="0" y1="5" x2="40" y2="5" stroke="${TEAM.green}" stroke-width="2" stroke-dasharray="5 4"/><line x1="0" y1="8" x2="40" y2="8" stroke="${TEAM.yellow}" stroke-width="2" stroke-dasharray="5 4"/>`)}${esc(F.keyLine)}`,
    ],
    caption,
  });
}

// ------------------------------------------------------------------- CLI
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const out = process.argv[2];
  if (!out) {
    console.error("usage: node scripts/diagrams/things-used-to-get-done-round-here.mjs <out-dir>");
    process.exit(1);
  }
  mkdirSync(out, { recursive: true });
  for (const lang of ["en", "de"]) {
    [figure1, figure2, figure3].forEach((fn, i) => writeFileSync(`${out}/figure-${i + 1}-${lang}.html`, fn(lang, "(caption goes here)") + "\n"));
  }
  console.log(`wrote 6 figures to ${out}`);
}
