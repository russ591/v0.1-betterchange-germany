// Unit tests for the withdrawal flow's emails and the single-source § 6 notice
// (no network, no Gmail): `npm run test:withdrawal`, also run by `npm run build`.
//
//   - the generated notice is exactly what § 6 of the AGB says (no hand copy),
//     and the booker email (both languages) carries all of it;
//   - the receipt confirmation names sender, booking, the withdrawal and the
//     time of receipt in Berlin time, and never claims the withdrawal is valid;
//   - the sender sends the consumer's confirmation first, tells us when it
//     could not be sent, and never mails anything but one plain address;
//   - the read-only Lexware lookup (found, not found, error, timeout; GET only;
//     drafts only in test mode) and the pre-filled reply to the customer
//     (paid, open, no clear match, and the fiddly cases).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { extractNotice, renderModule } from "./build-widerruf-notice.mjs";
import { WIDERRUF_NOTICE } from "../netlify/functions/lib/widerruf-notice.generated.js";
import {
  buildRegistrationEmailHtml,
  buildRegistrationEmailText,
  WITHDRAWAL_URL,
} from "../netlify/functions/lib/registration-email.js";
import {
  formatReceivedAt,
  isSingleEmail,
  buildWithdrawalConfirmationHtml,
  buildWithdrawalConfirmationText,
  buildWithdrawalOwnerSubject,
} from "../netlify/functions/lib/withdrawal-email.js";
import { sendWithdrawalEmails } from "../netlify/functions/lib/send-registration-emails.js";
import {
  LEXWARE_APP_BASE_URL,
  extractInvoiceNumber,
  courseFromInvoice,
  lookupBookingInInvoices,
  lookupBookingSafely,
} from "../netlify/functions/lib/lexware-lookup.js";
import { buildWithdrawalOwnerHtml, buildWithdrawalOwnerText, lexwareBlock } from "../netlify/functions/lib/withdrawal-email.js";
import { buildReplyTemplates, formatBerlinDate, formatMoney, parseTypedBooking } from "../netlify/functions/lib/withdrawal-reply.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const agb = readFileSync(join(root, "src/content/legal-pages/agb.md"), "utf8");
const generated = readFileSync(join(root, "netlify/functions/lib/widerruf-notice.generated.js"), "utf8");

const htmlText = (html) =>
  html
    .replace(/<\/?(a|strong|span)\b[^>]*>/g, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ");
const flat = (segments) => segments.map((seg) => seg.text).join("");
const noticeStrings = () =>
  WIDERRUF_NOTICE.blocks.flatMap((block) =>
    block.type === "h3" ? [block.text] : block.type === "ul" ? block.items.map(flat) : [flat(block.inline)]
  );

const booking = { course: "Flight Level 2 Design (FL2D)", name: "Anna Weber", email: "anna@example.de", total: "€2,190", "session-date": "24-25 November 2026" };
const withdrawal = { name: "Anna Weber", booking: "FL2D Berlin, 24-25 November 2026", email: "anna@example.de" };
const winter = new Date("2026-12-03T13:07:11Z");
const summer = new Date("2026-07-03T13:07:11Z");

test("the generated notice is exactly § 6 of the AGB (no hand copy, not stale)", () => {
  assert.equal(generated, renderModule(extractNotice(agb)));
  assert.match(WIDERRUF_NOTICE.heading, /^§ 6 /);
  assert.ok(noticeStrings().length >= 15);
});

test("the AGB's online withdrawal URL is the one the emails and the footer use", () => {
  assert.ok(agb.includes(WITHDRAWAL_URL), "agb.md must name the withdrawal page URL");
});

for (const locale of ["de", "en"]) {
  test(`booker email (${locale}) carries all of § 6, HTML and text`, () => {
    const html = htmlText(buildRegistrationEmailHtml(booking, { locale, invoiceAttached: true }));
    const text = buildRegistrationEmailText(booking, { locale, invoiceAttached: true });
    for (const piece of noticeStrings()) {
      assert.ok(html.includes(piece.replace(/\s+/g, " ")), `HTML misses: ${piece.slice(0, 60)}`);
      assert.ok(text.includes(piece), `text misses: ${piece.slice(0, 60)}`);
    }
    assert.ok(text.includes("Muster-Widerrufsformular"));
    assert.ok(text.includes(WITHDRAWAL_URL));
  });
}

test("only the English booker email adds the one English intro line", () => {
  const line = "For consumers: your right of withdrawal (in German)";
  assert.ok(buildRegistrationEmailText(booking, { locale: "en" }).includes(line));
  assert.ok(!buildRegistrationEmailText(booking, { locale: "de" }).includes(line));
  assert.ok(buildRegistrationEmailText(booking, { locale: "en" }).includes("Withdraw from contract: " + WITHDRAWAL_URL));
  assert.ok(buildRegistrationEmailText(booking, { locale: "de" }).includes("Vertrag widerrufen: " + WITHDRAWAL_URL));
});

test("receipt time is Berlin time, winter and summer, both languages", () => {
  assert.equal(formatReceivedAt(winter, "de"), "3. Dezember 2026, 14:07 Uhr (MEZ)");
  assert.equal(formatReceivedAt(summer, "de"), "3. Juli 2026, 15:07 Uhr (MESZ)");
  assert.equal(formatReceivedAt(winter, "en"), "3 December 2026, 14:07 (CET, Berlin time)");
  assert.equal(formatReceivedAt(summer, "en"), "3 July 2026, 15:07 (CEST, Berlin time)");
});

test("the confirmation states name, booking, the withdrawal and time of receipt, and never validity", () => {
  const text = buildWithdrawalConfirmationText(withdrawal, { receivedAt: winter });
  const html = htmlText(buildWithdrawalConfirmationHtml(withdrawal, { receivedAt: winter }));
  for (const out of [text, html]) {
    assert.ok(out.includes("Anna Weber"));
    assert.ok(out.includes("FL2D Berlin, 24-25 November 2026"));
    assert.ok(out.includes("anna@example.de"));
    assert.ok(out.includes("3. Dezember 2026, 14:07 Uhr (MEZ)"));
    assert.ok(out.includes("3 December 2026, 14:07 (CET, Berlin time)"));
    assert.ok(out.includes("widerrufen"));
    assert.ok(out.includes("is withdrawn"));
    assert.ok(out.includes("nicht deren Wirksamkeit"));
    assert.ok(out.includes("not that it is valid"));
    assert.ok(!/akzeptiert|wirksam widerrufen|accepted|is valid\b(?! )/i.test(out.replace("not that it is valid", "")));
  }
  assert.ok(text.indexOf("Ihr Widerruf ist eingegangen") < text.indexOf("Your withdrawal has been received"), "German first");
});

test("the confirmation escapes what the consumer typed", () => {
  const html = buildWithdrawalConfirmationHtml({ ...withdrawal, name: '<script>alert("x")</script>' }, { receivedAt: winter });
  assert.ok(!html.includes("<script>"));
  assert.ok(html.includes("&lt;script&gt;"));
});

test("only a single plain email address counts", () => {
  assert.ok(isSingleEmail("anna@example.de"));
  assert.ok(isSingleEmail(" anna.weber+x@sub.example.de "));
  for (const bad of ["", "anna", "a@b", "a@b.de, c@d.de", "a@b.de;c@d.de", "<a@b.de>", "a@b.de\nBcc: x@y.de", undefined]) {
    assert.ok(!isSingleEmail(bad), `should reject ${JSON.stringify(bad)}`);
  }
});

function fakeTransport({ failFirst = false } = {}) {
  const sent = [];
  return {
    sent,
    async sendMail(message) {
      sent.push(message);
      if (failFirst && sent.length === 1) throw new Error("smtp down");
    },
  };
}

test("sends the consumer's confirmation first, then the owner notification", async () => {
  const transporter = fakeTransport();
  const results = await sendWithdrawalEmails(withdrawal, { receivedAt: winter, transporter });
  assert.deepEqual(results, { confirmation: "sent", ownerNotification: "sent" });
  assert.equal(transporter.sent.length, 2);
  assert.equal(transporter.sent[0].to, "anna@example.de");
  assert.equal(transporter.sent[0].replyTo, "russ@betterchange-consulting.de");
  assert.match(transporter.sent[0].subject, /Eingangsbestätigung Ihres Widerrufs/);
  assert.equal(transporter.sent[1].to, "russ@betterchange-consulting.de");
  assert.equal(transporter.sent[1].replyTo, "anna@example.de");
  assert.match(transporter.sent[1].subject, /^WITHDRAWAL received: Anna Weber/);
  assert.ok(transporter.sent[1].text.includes("has been emailed to the consumer"));
});

test("a failed confirmation is reported to us, loudly", async () => {
  const transporter = fakeTransport({ failFirst: true });
  const originalError = console.error;
  console.error = () => {}; // the sender logs the simulated SMTP failure; keep the test output clean
  let results;
  try {
    results = await sendWithdrawalEmails(withdrawal, { receivedAt: winter, transporter });
  } finally {
    console.error = originalError;
  }
  assert.deepEqual(results, { confirmation: "failed", ownerNotification: "sent" });
  assert.ok(transporter.sent[1].text.includes("WAS NOT SENT"));
  assert.ok(transporter.sent[1].html.includes("NOT sent"));
});

test("never mails a list of addresses or an invalid one, but still tells us", async () => {
  for (const email of ["a@b.de, c@d.de", "not-an-email", ""]) {
    const transporter = fakeTransport();
    const results = await sendWithdrawalEmails({ ...withdrawal, email }, { receivedAt: winter, transporter });
    assert.match(results.confirmation, /^skipped/);
    assert.equal(transporter.sent.length, 1);
    assert.equal(transporter.sent[0].to, "russ@betterchange-consulting.de");
    assert.equal(transporter.sent[0].replyTo, undefined);
    assert.ok(transporter.sent[0].text.includes("WAS NOT SENT"));
  }
});

test("the owner subject copes with missing fields", () => {
  assert.equal(buildWithdrawalOwnerSubject({}), "WITHDRAWAL received: unknown");
});

test("submission-created routes a withdrawal to the withdrawal emails (no email service configured)", async () => {
  const saved = { user: process.env.GMAIL_USER, pass: process.env.GMAIL_APP_PASSWORD };
  delete process.env.GMAIL_USER;
  delete process.env.GMAIL_APP_PASSWORD;
  const originalError = console.error;
  console.error = () => {};
  try {
    const { handler } = await import("../netlify/functions/submission-created.js");
    const response = await handler({
      body: JSON.stringify({ payload: { form_name: "withdrawal", created_at: "2026-12-03T13:07:11Z", data: withdrawal } }),
    });
    assert.equal(response.statusCode, 200);
    assert.deepEqual(JSON.parse(response.body), {
      withdrawal: { confirmation: "skipped: email service not configured", ownerNotification: "skipped: email service not configured" },
    });
  } finally {
    console.error = originalError;
    if (saved.user !== undefined) process.env.GMAIL_USER = saved.user;
    if (saved.pass !== undefined) process.env.GMAIL_APP_PASSWORD = saved.pass;
  }
});

// --- Lexware lookup (read-only) -----------------------------------------------

const entry = (over = {}) => ({
  id: "id-1",
  voucherType: "invoice",
  voucherStatus: "paid",
  voucherNumber: "BC-2026-09-3521",
  voucherDate: "2026-09-30T00:00:00.000+02:00",
  totalAmount: 2606.1,
  openAmount: 0,
  currency: "EUR",
  ...over,
});

// A stand-in for lexwareRequest: records every path (and any options, which a
// read-only module never passes) and answers from a table.
function fakeLexware(answers) {
  const calls = [];
  const request = async (path, options) => {
    calls.push({ path, options });
    const key = Object.keys(answers).find((prefix) => path.startsWith(prefix));
    if (!key) throw new Error(`unexpected request ${path}`);
    const answer = typeof answers[key] === "function" ? answers[key](path) : answers[key];
    if (answer instanceof Error) throw answer;
    return { json: async () => answer };
  };
  return { calls, request };
}

test("invoice numbers are recognised anywhere in the booking field", () => {
  assert.equal(extractInvoiceNumber("Rechnung bc-2026-09-3521 bitte"), "BC-2026-09-3521");
  assert.equal(extractInvoiceNumber("BC-2026-09-3521"), "BC-2026-09-3521");
  assert.equal(extractInvoiceNumber("FL2D Berlin, 24 Nov 2026"), null);
  assert.equal(extractInvoiceNumber(""), null);
  assert.equal(extractInvoiceNumber(undefined), null);
});

test("Lexware: a booking field with an invoice number searches the voucherlist by number", async () => {
  const lexware = fakeLexware({
    "/voucherlist": { content: [entry(), entry({ id: "id-2", voucherNumber: "BC-2026-09-35210" })] },
    "/invoices/id-1": { lineItems: [{ name: "Flight Level 2 Design (FL2D)" }], introduction: "Flight Level 2 Design (FL2D)\n24-25 November 2026. Berlin, Germany\nRegistered by: A" },
  });
  const result = await lookupBookingInInvoices(
    { booking: "my invoice BC-2026-09-3521", email: "anna@example.de" },
    { request: lexware.request, testMode: false, findContactByEmail: async () => assert.fail("must not look the contact up") }
  );
  assert.equal(result.state, "found");
  assert.equal(result.via, "number");
  assert.equal(result.invoices.length, 1, "a partial number match is dropped");
  assert.deepEqual(
    { number: result.invoices[0].number, date: result.invoices[0].date, total: result.invoices[0].total, open: result.invoices[0].open, paid: result.invoices[0].paid, status: result.invoices[0].status },
    { number: "BC-2026-09-3521", date: "2026-09-30", total: 2606.1, open: 0, paid: 2606.1, status: "paid" }
  );
  assert.equal(result.invoices[0].link, `${LEXWARE_APP_BASE_URL}/permalink/invoices/view/id-1`);
  assert.deepEqual(result.detail, { course: "Flight Level 2 Design (FL2D)", date: "24-25 November 2026" });
  assert.ok(lexware.calls[0].path.includes("voucherNumber=BC-2026-09-3521"));
  assert.ok(lexware.calls[0].path.includes("voucherType=invoice"));
});

test("Lexware: without a number it finds the contact by email and lists their invoices, newest first", async () => {
  const lexware = fakeLexware({
    "/voucherlist": {
      totalElements: 7,
      content: [
        entry({ id: "old", voucherDate: "2025-01-10T00:00:00.000+01:00", voucherNumber: "BC-2025-01-0001" }),
        entry({ id: "new", voucherDate: "2026-11-02T00:00:00.000+01:00", voucherNumber: "BC-2026-11-0002", voucherStatus: "open", openAmount: 2606.1 }),
        entry({ id: "void", voucherDate: "2026-06-02T00:00:00.000+02:00", voucherNumber: "BC-2026-06-0003", voucherStatus: "voided", openAmount: 0 }),
      ],
    },
  });
  const seen = [];
  const result = await lookupBookingInInvoices(
    { booking: "FL2D Berlin, 24 Nov 2026", email: "anna@example.de" },
    { request: lexware.request, testMode: false, findContactByEmail: async (email) => (seen.push(email), "contact-1") }
  );
  assert.deepEqual(seen, ["anna@example.de"]);
  assert.equal(result.via, "email");
  assert.deepEqual(result.invoices.map((i) => [i.number, i.status]), [["BC-2026-11-0002", "open"], ["BC-2026-06-0003", "cancelled"], ["BC-2025-01-0001", "paid"]]);
  assert.equal(result.total, 7);
  assert.equal(result.detail, null, "several invoices: no detail read");
  assert.ok(lexware.calls[0].path.includes("contactId=contact-1"));
  assert.ok(lexware.calls[0].path.includes("sort=voucherDate,DESC"));
  const block = lexwareBlock(result);
  assert.equal(block.items.length, 3, "one line per match");
  assert.ok(block.items[0].text.includes("BC-2026-11-0002") && block.items[0].text.includes("2 Nov 2026") && block.items[0].text.includes("€2,606.10") && block.items[0].text.includes("open"));
  assert.ok(block.items[0].text.includes("open €2,606.10"));
  assert.equal(block.items[0].link, `${LEXWARE_APP_BASE_URL}/permalink/invoices/view/new`);
  assert.ok(block.notes.some((note) => note.includes("3 of 7")));
});

test("Lexware: drafts are excluded, except in test mode", async () => {
  for (const [testMode, expectDraft] of [[false, false], [true, true]]) {
    const lexware = fakeLexware({ "/voucherlist": { content: [entry({ voucherStatus: "draft", voucherNumber: "" })] } });
    await lookupBookingInInvoices({ booking: "x", email: "a@b.de" }, { request: lexware.request, testMode, findContactByEmail: async () => "c" });
    const statuses = new URL(`https://x${lexware.calls[0].path}`).searchParams.get("voucherStatus").split(",");
    assert.equal(statuses.includes("draft"), expectDraft);
    for (const status of ["open", "paid", "paidoff", "voided"]) assert.ok(statuses.includes(status));
  }
  const lexware = fakeLexware({ "/voucherlist": { content: [entry({ voucherStatus: "draft", voucherNumber: "" })] }, "/invoices/id-1": { lineItems: [{ name: "FL2D" }], introduction: "FL2D" } });
  const result = await lookupBookingInInvoices({ booking: "x", email: "a@b.de" }, { request: lexware.request, testMode: true, findContactByEmail: async () => "c" });
  assert.equal(result.invoices[0].status, "draft");
  assert.equal(result.invoices[0].number, null);
  assert.ok(lexwareBlock(result).items[0].text.startsWith("draft, no number yet"));
  assert.ok(lexwareBlock(result).notes.includes("Test mode: draft invoices are included."));
});

test("Lexware: not found says so in one line", async () => {
  // no contact with that email: no voucherlist call at all, and the lower-case address is tried too
  const lexware = fakeLexware({});
  const asked = [];
  const none = await lookupBookingInInvoices({ booking: "FL2D", email: "Anna@Example.de" }, { request: lexware.request, testMode: false, findContactByEmail: async (email) => (asked.push(email), null) });
  assert.deepEqual(asked, ["Anna@Example.de", "anna@example.de"]);
  assert.equal(lexware.calls.length, 0);
  assert.equal(none.state, "none");
  assert.equal(lexwareBlock(none).message, "No matching invoice found in Lexware for Anna@Example.de");
  // an invoice number with no such invoice
  const numberLexware = fakeLexware({ "/voucherlist": { content: [] } });
  const noNumber = await lookupBookingInInvoices({ booking: "BC-2026-09-9999", email: "a@b.de" }, { request: numberLexware.request, testMode: false });
  assert.equal(lexwareBlock(noNumber).message, "No matching invoice found in Lexware for BC-2026-09-9999");
  // a contact with no invoices
  const empty = await lookupBookingInInvoices({ booking: "x", email: "a@b.de" }, { request: fakeLexware({ "/voucherlist": { content: [] } }).request, testMode: false, findContactByEmail: async () => "c" });
  assert.equal(empty.state, "none");
});

test("Lexware: a failing, hanging or unconfigured lookup is one line, never a throw", async () => {
  const failing = fakeLexware({ "/voucherlist": new Error("Lex 406 GET /voucherlist: voucherStatus: invalid") });
  const originalError = console.error;
  console.error = () => {};
  try {
    const failed = await lookupBookingSafely({ booking: "BC-2026-09-3521", email: "a@b.de" }, { request: failing.request, testMode: false });
    assert.equal(failed.state, "error");
    assert.ok(failed.message.startsWith("Lexware lookup failed (Lex 406"));
    assert.equal(lexwareBlock(failed).message, failed.message);

    const hanging = await lookupBookingSafely({ booking: "BC-2026-09-3521", email: "a@b.de" }, { request: () => new Promise(() => {}), testMode: false, timeoutMs: 30 });
    assert.equal(hanging.state, "error");
    assert.match(hanging.message, /timed out/);

    const saved = process.env.LEXWARE_API_KEY;
    delete process.env.LEXWARE_API_KEY;
    try {
      const skipped = await lookupBookingSafely({ booking: "x", email: "a@b.de" });
      assert.equal(skipped.state, "error");
      assert.match(skipped.message, /LEXWARE_API_KEY is not set/);
    } finally {
      if (saved !== undefined) process.env.LEXWARE_API_KEY = saved;
    }
  } finally {
    console.error = originalError;
  }
});

test("Lexware lookup is read-only: GET requests only, and no write calls in the module", async () => {
  const lexware = fakeLexware({
    "/voucherlist": { content: [entry()] },
    "/invoices/": { lineItems: [{ name: "FL2D" }], introduction: "FL2D" },
  });
  await lookupBookingInInvoices({ booking: "BC-2026-09-3521", email: "a@b.de" }, { request: lexware.request, testMode: false });
  await lookupBookingInInvoices({ booking: "x", email: "a@b.de" }, { request: lexware.request, testMode: false, findContactByEmail: async () => "c" });
  assert.ok(lexware.calls.length >= 3);
  for (const call of lexware.calls) assert.equal(call.options, undefined, `${call.path} passed options (a method or body)`);
  const source = readFileSync(join(root, "netlify/functions/lib/lexware-lookup.js"), "utf8");
  assert.ok(!/method\s*:|\bPOST\b|\bPUT\b|\bPATCH\b|\bDELETE\b|finalize|createContact|createInvoice/.test(source), "lexware-lookup.js must not contain write calls");
});

test("courseFromInvoice reads what the invoice states clearly, and only that", () => {
  assert.deepEqual(courseFromInvoice({ lineItems: [{ name: "FL2D" }], introduction: "FL2D\n24.-25. November 2026. Berlin, Germany\nRegistered by: A" }), { course: "FL2D", date: "24.-25. November 2026" });
  assert.deepEqual(courseFromInvoice({ lineItems: [{ name: "FL2D" }], introduction: "FL2D\n28 December 2026 - 2 January 2027. Berlin" }), { course: "FL2D", date: "28 December 2026 - 2 January 2027" });
  assert.deepEqual(courseFromInvoice({ lineItems: [{ name: "FL2D Self-Paced" }], introduction: "FL2D Self-Paced\nStart anytime. Online" }), { course: "FL2D Self-Paced", date: null });
  assert.deepEqual(courseFromInvoice({}), { course: null, date: null });
});

// --- The reply to the customer ------------------------------------------------

const matched = (over = {}, detail = { course: "Flight Level 2 Design (FL2D)", date: "24-25 November 2026" }) => ({
  state: "found",
  via: "email",
  query: "anna@example.de",
  total: 1,
  testMode: false,
  detail,
  invoices: [{ id: "id-1", number: "BC-2026-09-3521", date: "2026-09-30", total: 2606.1, open: 0, paid: 2606.1, status: "paid", currency: "EUR", link: "x", ...over }],
});
const received = new Date("2026-12-03T13:07:11Z");

test("reply template: a fully paid invoice shows only the paid line, with the amount, no labels", () => {
  const { de, en, state, hasBlanks } = buildReplyTemplates(withdrawal, { receivedAt: received, lookup: matched() });
  assert.equal(state, "paid");
  assert.equal(hasBlanks, false);
  assert.equal(de.subject, "Betreff: Ihr Widerruf: Flight Level 2 Design (FL2D) am 24-25 November 2026");
  assert.equal(en.subject, "Subject: Your withdrawal: Flight Level 2 Design (FL2D) on 24-25 November 2026");
  const deText = de.paragraphs.join("\n");
  const enText = en.paragraphs.join("\n");
  assert.ok(deText.includes("Guten Tag Anna Weber,"));
  assert.ok(deText.includes("habe ich am 3. Dezember 2026 erhalten und bearbeitet. Die Rechnung BC-2026-09-3521 ist storniert"));
  assert.ok(deText.includes("Den gezahlten Betrag von 2.606,10 € überweise ich bis spätestens 17. Dezember 2026 auf das Konto zurück"));
  assert.ok(!deText.includes("nichts zu zahlen") && !deText.includes("(bezahlt)") && !deText.includes("(noch nicht bezahlt)"));
  assert.ok(enText.includes("on 3 December 2026, and I've dealt with it. Invoice BC-2026-09-3521 is cancelled"));
  assert.ok(enText.includes("I'll transfer the €2,606.10 you paid back to the account it came from by 17 December 2026 at the latest."));
  assert.ok(!enText.includes("nothing to pay") && !enText.includes("(paid)") && !enText.includes("(not yet paid)"));
  assert.deepEqual(de.signoff, ["Viele Grüße", "Russell Hill"]);
  assert.deepEqual(en.signoff, ["Best wishes,", "Russ"]);
});

test("reply template: an open invoice shows only the unpaid line, no labels", () => {
  for (const over of [{ status: "open", open: 2606.1, paid: 0 }, { status: "draft", number: null, open: 0, paid: 2606.1 }]) {
    const { de, en, state } = buildReplyTemplates(withdrawal, { receivedAt: received, lookup: matched(over) });
    assert.equal(state, "unpaid");
    assert.ok(de.paragraphs.includes("Es ist nichts zu zahlen."));
    assert.ok(en.paragraphs.includes("There's nothing to pay."));
    assert.ok(!de.paragraphs.join().includes("gezahlten Betrag") && !en.paragraphs.join().includes("transfer the"));
  }
});

test("reply template: no clear match shows both lines with their labels and leaves blanks showing", () => {
  const unclear = [
    ["no match", { state: "none", via: "email", query: "anna@example.de" }],
    ["lookup error", { state: "error", message: "Lexware lookup failed (x)." }],
    ["no lookup", null],
    ["several matches", { ...matched(), invoices: [matched().invoices[0], { ...matched().invoices[0], id: "id-2", number: "BC-2026-11-0002" }], detail: null }],
    ["cancelled invoice", matched({ status: "cancelled", open: 0, paid: 0 })],
  ];
  for (const [label, lookup] of unclear) {
    const { de, en, state, hasBlanks, bothPaymentLines } = buildReplyTemplates(withdrawal, { receivedAt: received, lookup });
    assert.equal(state, "unclear", label);
    assert.ok(bothPaymentLines && hasBlanks, label);
    assert.ok(de.paragraphs.includes("(noch nicht bezahlt) Es ist nichts zu zahlen."), label);
    assert.ok(de.paragraphs.some((p) => p.startsWith("(bezahlt) Den gezahlten Betrag von [Betrag] überweise ich bis spätestens 17. Dezember 2026")), label);
    assert.ok(en.paragraphs.includes("(not yet paid) There's nothing to pay."), label);
    assert.ok(en.paragraphs.some((p) => p.startsWith("(paid) I'll transfer the [amount] you paid back")), label);
    if (label === "cancelled invoice") {
      // a single matched invoice still supplies its number, course and date; only the payment is unclear
      assert.ok(de.paragraphs.join().includes("Die Rechnung BC-2026-09-3521 ist storniert"), label);
      assert.equal(de.subject, "Betreff: Ihr Widerruf: Flight Level 2 Design (FL2D) am 24-25 November 2026", label);
      continue;
    }
    assert.ok(de.paragraphs.join().includes("Die Rechnung [Rechnungsnummer] ist storniert"), label);
    assert.ok(en.paragraphs.join().includes("Invoice [number] is cancelled"), label);
    // the course and date fall back to what the customer typed in the booking field
    assert.equal(de.subject, "Betreff: Ihr Widerruf: FL2D Berlin am 24-25 November 2026", label);
  }
});

test("reply template: a part-paid invoice is not clear; the paid line carries what was paid", () => {
  const { de, state } = buildReplyTemplates(withdrawal, { receivedAt: received, lookup: matched({ status: "open", open: 1000, paid: 1606.1 }) });
  assert.equal(state, "unclear");
  assert.ok(de.paragraphs.some((p) => p.startsWith("(bezahlt) Den gezahlten Betrag von 1.606,10 €")));
});

test("reply template: course and date are left in brackets when neither the invoice nor the customer made them clear", () => {
  const { de, en, hasBlanks } = buildReplyTemplates({ name: "Anna Weber", booking: "BC-2026-09-9999" }, { receivedAt: received, lookup: { state: "none", via: "number", query: "BC-2026-09-9999" } });
  assert.equal(de.subject, "Betreff: Ihr Widerruf: [Kurs] am [Kursdatum]");
  assert.equal(en.subject, "Subject: Your withdrawal: [course] on [course date]");
  assert.ok(hasBlanks);
  const { de: sentence } = buildReplyTemplates({ name: "A", booking: "Ich möchte nicht mehr teilnehmen, weil sich mein Plan geändert hat und ich verreise?" }, { receivedAt: received, lookup: null });
  assert.equal(sentence.subject, "Betreff: Ihr Widerruf: [Kurs] am [Kursdatum]");
});

test("reply dates are the Berlin arrival day, plus 14 calendar days, in both formats", () => {
  assert.equal(formatBerlinDate(new Date("2026-12-03T13:07:11Z"), "de"), "3. Dezember 2026");
  assert.equal(formatBerlinDate(new Date("2026-12-03T13:07:11Z"), "en"), "3 December 2026");
  assert.equal(formatBerlinDate(new Date("2026-12-03T13:07:11Z"), "de", 14), "17. Dezember 2026");
  // 23:30 UTC on New Year's Eve is already 1 January in Berlin
  assert.equal(formatBerlinDate(new Date("2026-12-31T23:30:00Z"), "de"), "1. Januar 2027");
  assert.equal(formatBerlinDate(new Date("2026-12-31T23:30:00Z"), "en", 14), "15 January 2027");
  // across the end of daylight saving time (25 Oct 2026) the day count stays 14
  assert.equal(formatBerlinDate(new Date("2026-10-20T10:00:00Z"), "en", 14), "3 November 2026");
});

test("reply amounts: 1.190,00 € in German, €1,190.00 in English", () => {
  assert.equal(formatMoney(1190, "EUR", "de"), "1.190,00 €");
  assert.equal(formatMoney(1190, "EUR", "en"), "€1,190.00");
  assert.equal(formatMoney(99.5, "EUR", "de"), "99,50 €");
});

test("the booking field is split into course and date only when that is plain", () => {
  const cases = [
    ["FL2D Berlin, 24 Nov 2026", { course: "FL2D Berlin", date: "24 Nov 2026" }],
    ["FL2D am 24.-25. November 2026", { course: "FL2D", date: "24.-25. November 2026" }],
    ["Flight Level 2 Design (24-25 November 2026)", { course: "Flight Level 2 Design", date: "24-25 November 2026" }],
    ["KMP1 24.11.2026", { course: "KMP1", date: "24.11.2026" }],
    ["November 24-25, 2026 - Kanban System Design", { course: "Kanban System Design", date: "November 24-25, 2026" }],
    ["FL2D 2026-11-24", { course: "FL2D", date: "2026-11-24" }],
    ["FL2D Berlin", { course: "FL2D Berlin", date: null }],
    ["BC-2026-09-3521", { course: null, date: null }],
    ["FL2D 24 Nov 2026 BC-2026-09-3521", { course: "FL2D", date: "24 Nov 2026" }],
    ["FL2D Berlin, 24-25 November 2026 (invoice 2026-0123)", { course: "FL2D Berlin", date: "24-25 November 2026" }],
    ["KMP1 (Rechnung Nr. 12345) 3 Dec 2026", { course: "KMP1", date: "3 Dec 2026" }],
    ["FL2D (Berlin) 24 Nov 2026", { course: "FL2D (Berlin)", date: "24 Nov 2026" }],
    ["", { course: null, date: null }],
  ];
  for (const [text, expected] of cases) assert.deepEqual(parseTypedBooking(text), expected, text);
});

test("the notification carries the Lexware block and the reply block, as plain paragraphs", () => {
  const html = buildWithdrawalOwnerHtml(withdrawal, { receivedAt: received, confirmation: "sent", lookup: matched() });
  const text = buildWithdrawalOwnerText(withdrawal, { receivedAt: received, confirmation: "sent", lookup: matched() });
  assert.ok(html.includes("Open in Lexware") && html.includes('href="x"'));
  assert.ok(html.indexOf("Lexware") < html.indexOf("Antwort an den Kunden / Reply to the customer"), "Lexware first, the reply last");
  assert.ok(html.indexOf("Deutsch") < html.indexOf(">English<"), "German first");
  assert.ok(html.trimEnd().endsWith("</html>"));
  const replyPart = html.slice(html.indexOf("Antwort an den Kunden"));
  assert.ok(!/<table|<tr|<td/.test(replyPart.slice(0, replyPart.indexOf("</td>"))), "the reply block holds no table");
  assert.ok(text.indexOf("LEXWARE") < text.indexOf("ANTWORT AN DEN KUNDEN / REPLY TO THE CUSTOMER"));
  assert.ok(text.includes("- BC-2026-09-3521 · 30 Sept 2026 · €2,606.10 · paid · open €0.00 | x"));
  // what the customer typed is escaped
  const evil = buildWithdrawalOwnerHtml({ ...withdrawal, name: "<b>Anna</b>", booking: "<img src=x>" }, { receivedAt: received, confirmation: "sent", lookup: null });
  assert.ok(!evil.includes("<b>Anna</b>") && !evil.includes("<img src=x>"));
});

test("the sender: consumer's receipt first, Lexware lookup only after it, and the notification always follows", async () => {
  const transporter = fakeTransport();
  let sentWhenLookupStarted = null;
  const results = await sendWithdrawalEmails(withdrawal, {
    receivedAt: received,
    transporter,
    lookup: async (input) => {
      sentWhenLookupStarted = transporter.sent.length;
      assert.deepEqual(input, { booking: withdrawal.booking, email: withdrawal.email });
      return matched();
    },
  });
  assert.equal(sentWhenLookupStarted, 1, "the consumer's email was already sent when the lookup began");
  assert.deepEqual(results, { confirmation: "sent", ownerNotification: "sent" });
  assert.equal(transporter.sent[0].to, "anna@example.de");
  assert.ok(transporter.sent[1].text.includes("BC-2026-09-3521"));
  assert.ok(transporter.sent[1].text.includes("Den gezahlten Betrag von 2.606,10 €"));
});

test("the sender: a lookup that throws, or a failed receipt, still ends in a notification", async () => {
  const originalError = console.error;
  console.error = () => {};
  try {
    const transporter = fakeTransport();
    const results = await sendWithdrawalEmails(withdrawal, {
      receivedAt: received,
      transporter,
      lookup: async () => {
        throw new Error("boom");
      },
    });
    assert.deepEqual(results, { confirmation: "sent", ownerNotification: "sent" });
    assert.equal(transporter.sent.length, 2);
    assert.ok(transporter.sent[1].text.includes("Lexware lookup failed"));
    assert.ok(transporter.sent[1].text.includes("(bezahlt) Den gezahlten Betrag von [Betrag]"));

    const failing = fakeTransport({ failFirst: true });
    const afterFailure = await sendWithdrawalEmails(withdrawal, { receivedAt: received, transporter: failing, lookup: async () => ({ state: "none", via: "email", query: withdrawal.email }) });
    assert.deepEqual(afterFailure, { confirmation: "failed", ownerNotification: "sent" });
    assert.ok(failing.sent[1].text.includes("No matching invoice found in Lexware for anna@example.de"));
    assert.ok(failing.sent[1].text.includes("WAS NOT SENT"));
  } finally {
    console.error = originalError;
  }
});
