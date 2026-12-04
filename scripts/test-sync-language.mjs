// Tests for detectLanguage (scripts/sync-language.mjs): `npm run test:sync`.
import { test } from "node:test";
import assert from "node:assert/strict";
import { detectLanguage } from "./sync-language.mjs";

const url = (slug) => `https://www.betterchange-consulting.com/event/${slug}/`;
const ev = (title, u = "", extra = {}) => ({ id: 1, title, url: u, ...extra });

test("the word itself counts, with or without 'in'", () => {
  assert.equal(detectLanguage(ev("Certified Scrum Master (CSM) in italiano")), "it");
  assert.equal(detectLanguage(ev("Certified Scrum Product Owner (CSPO) italiano")), "it");
  assert.equal(detectLanguage(ev("CSM", "", { registrationUrl: "https://www.betterchange-consulting.it/event-details/ai-for-sm-italiano-202605/" })), "it");
  assert.equal(detectLanguage(ev("CSM na hrvatskom")), "hr");
  assert.equal(detectLanguage(ev("CSPO en español")), "es");
  assert.equal(detectLanguage(ev("CSPO en espanol")), "es");
});

test("a language code counts only when a date follows it", () => {
  assert.equal(detectLanguage(ev("CSM", url("certified-scrum-master-csm-it-202705"))), "it");
  assert.equal(detectLanguage(ev("CSM", url("certified-scrum-master-csm-hr-202705"))), "hr");
  assert.equal(detectLanguage(ev("CSM", url("certified-scrum-master-csm-es-202705"))), "es");
  assert.equal(detectLanguage(ev("CSM", url("certified-scrum-master-csm-it-20270516"))), "it");
});

test("slugs that merely contain a code are English", () => {
  for (const slug of ["agile-for-hr-leaders", "make-it-flow", "share-it", "kanban-es-for-teams", "csm-hr", "agile-it-leaders"]) {
    assert.equal(detectLanguage(ev("Agile for HR Leaders", url(slug))), "en", slug);
  }
  assert.equal(detectLanguage(ev("Make it flow", url("make-it-flow-202705"))), "en");
  assert.equal(detectLanguage(ev("Certified Scrum Master (CSM)", url("certified-scrum-master-csm-202705"))), "en");
});

test("a decision wins over the guess", () => {
  const decisions = { events: { 1: { language: "hr" } } };
  assert.equal(detectLanguage(ev("CSM in italiano"), decisions), "hr");
});
