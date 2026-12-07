import test from "node:test";
import assert from "node:assert/strict";
import { parseNetCents, vatCents, formatCents, vatPriceParts, breakdown } from "../src/lib/vat-core.js";

const CASES = [
  ["€99", "€117.81", "€117,81"],
  ["€990", "€1,178.10", "€1.178,10"],
  ["€1,295", "€1,541.05", null],
  ["€1,595", "€1,898.05", null],
  ["€1,652", "€1,965.88", null],
  ["€1,890", "€2,249.10", null],
  ["€2,190", "€2,606.10", "€2.606,10"],
];

for (const [net, en, de] of CASES) {
  test(`${net} gross`, () => {
    assert.equal(vatPriceParts(net, "en").gross, en);
    if (de) assert.equal(vatPriceParts(net, "de").gross, de);
  });
}

test("whole amounts show without decimals, in both languages", () => {
  assert.equal(vatPriceParts("€2,190", "en").net, "€2,190");
  assert.equal(vatPriceParts("€2,190", "de").net, "€2.190");
  assert.equal(formatCents(219000, "en"), "€2,190");
  assert.equal(formatCents(521220, "en"), "€5,212.20");
  assert.equal(formatCents(521220, "de"), "€5.212,20");
  assert.equal(formatCents(5, "en"), "€0.05");
});

test("worked example: 3 seats of FL2D with 3-for-2", () => {
  const b = breakdown(parseNetCents("€4,380"));
  assert.equal(formatCents(b.vatCents, "en"), "€832.20");
  assert.equal(formatCents(b.grossCents, "en"), "€5,212.20");
});

test("VAT rounds half-up to the cent", () => {
  assert.equal(vatCents(1050, 19), 200); // 199.5
  assert.equal(vatCents(1010, 19), 192); // 191.9
  assert.equal(vatCents(1005, 19), 191); // 190.95
  assert.equal(vatCents(1000, 7.5), 75);
});

test("sister-site and non-single-euro prices are returned unchanged (null)", () => {
  for (const raw of ["from DKK 7,000", "19,000–21,000 SEK", "€1,100–€1,400", "€900 – €1000", "from €1,295", "DKK 7,000", ""]) {
    assert.equal(vatPriceParts(raw, "en"), null, raw);
  }
  assert.equal(vatPriceParts("€1,459", "en", { isExternal: true }), null);
});

test("the setting switches it off or changes the rate", () => {
  assert.equal(vatPriceParts("€990", "en", { settings: { showInclusive: false, ratePercent: 19, currency: "EUR" } }), null);
  assert.equal(vatPriceParts("€1,000", "en", { settings: { showInclusive: true, ratePercent: 25, currency: "EUR" } }).gross, "€1,250");
  assert.equal(vatPriceParts("€1,000", "en", { settings: { showInclusive: true, ratePercent: 25, currency: "SEK" } }), null);
});

test("parseNetCents reads cents too", () => {
  assert.equal(parseNetCents("€2,606.10"), 260610);
  assert.equal(parseNetCents("€5,212.2"), 521220);
});

test("booking email VAT summary follows the net total", async () => {
  const { vatSummary } = await import("../netlify/functions/lib/registration-email.js");
  const v = vatSummary({ total: "€4,380" });
  assert.deepEqual([v.netCents, v.vatCents, v.grossCents], [438000, 83220, 521220]);
  // a final net amount with cents (percentage code) wins over the rounded field
  assert.equal(vatSummary({ total: "€4,380" }, { netTotalCents: 372330 }).grossCents, 372330 + 70743);
  assert.equal(vatSummary({}), null);
});
