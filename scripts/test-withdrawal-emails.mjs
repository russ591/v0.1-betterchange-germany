// Unit tests for the withdrawal flow's emails and the single-source § 6 notice
// (no network, no Gmail): `npm run test:withdrawal`, also run by `npm run build`.
//
//   - the generated notice is exactly what § 6 of the AGB says (no hand copy),
//     and the booker email (both languages) carries all of it;
//   - the receipt confirmation names sender, booking, the withdrawal and the
//     time of receipt in Berlin time, and never claims the withdrawal is valid;
//   - the sender sends the consumer's confirmation first, tells us when it
//     could not be sent, and never mails anything but one plain address.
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
