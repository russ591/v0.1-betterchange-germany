// Emails for the withdrawal page (§ 356a BGB, /widerruf/), sent by
// submission-created.js when a "withdrawal" form arrives:
//
//   1. A confirmation of receipt to the consumer, straight away. It is one
//      bilingual email (German first, English below), because the page is
//      bilingual and asks for no language. It names the sender, the booking
//      they gave, that they declare the contract withdrawn, and the date and
//      time of receipt in Berlin time. It confirms RECEIPT ONLY. It never says
//      the withdrawal is valid, accepted or in time; that is decided by hand.
//   2. An internal notification to us (English, like the other internal
//      emails), which also says whether the consumer's confirmation went out,
//      what a read-only Lexware lookup found for the booking (lexware-lookup.js)
//      and a pre-filled reply to the customer, German and English
//      (withdrawal-reply.js).
//
// Everything here is pure (no sending), so scripts/test-withdrawal-emails.mjs
// and scripts/preview-registration-email.mjs can render it without Gmail.
import { escapeHtml, signatureBlockHtml, signatureBlockText } from "./registration-email.js";
import { buildReplyTemplates, formatMoney } from "./withdrawal-reply.js";

const MAX_FIELD = 400;

function clean(value) {
  return String(value ?? "")
    .replace(/[\r\n\t]+/g, " ")
    .trim()
    .slice(0, MAX_FIELD);
}

// One plain address, nothing else: the confirmation goes to whatever is typed
// here, so a list ("a@x.de, b@y.de") must never reach the mail transport.
export function isSingleEmail(value) {
  return /^[^\s,;<>"'()[\]\\]+@[^\s,;<>"'()[\]\\@]+\.[^\s,;<>"'()[\]\\@]+$/.test(String(value ?? "").trim());
}

/** Date and time of receipt in Berlin time, e.g. "3. Dezember 2026, 14:07 Uhr (MEZ)". */
export function formatReceivedAt(receivedAt, locale) {
  const date = receivedAt instanceof Date && !Number.isNaN(receivedAt.getTime()) ? receivedAt : new Date();
  const lang = locale === "de" ? "de-DE" : "en-GB";
  const parts = new Intl.DateTimeFormat(lang, {
    timeZone: "Europe/Berlin",
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZoneName: "short",
  }).formatToParts(date);
  const get = (type) => parts.find((part) => part.type === type)?.value ?? "";
  const day = locale === "de" ? `${get("day")}. ${get("month")} ${get("year")}` : `${get("day")} ${get("month")} ${get("year")}`;
  const time = `${get("hour")}:${get("minute")}`;
  return locale === "de" ? `${day}, ${time} Uhr (${get("timeZoneName")})` : `${day}, ${time} (${get("timeZoneName")}, Berlin time)`;
}

const COPY = {
  de: {
    heading: "Ihr Widerruf ist eingegangen.",
    greeting: (name) => (name ? `Guten Tag ${name},` : "Guten Tag,"),
    intro: "wir bestätigen den Eingang Ihrer Erklärung, mit der Sie den folgenden Vertrag widerrufen:",
    summaryTitle: "Inhalt der Erklärung",
    name: "Name",
    booking: "Buchung",
    email: "E-Mail-Adresse",
    declaration: "Erklärung",
    declarationValue: "Der Vertrag über die genannte Buchung wird widerrufen.",
    received: "Eingegangen am",
    receiptOnly:
      "Diese E-Mail bestätigt nur den Eingang Ihrer Erklärung, nicht deren Wirksamkeit. Wir melden uns bei Ihnen, wenn wir Rückfragen haben oder den Widerruf bearbeitet haben.",
    questions: "Fragen? Antworten Sie einfach auf diese E-Mail.",
    signoff: "Mit freundlichen Grüßen",
    role: "Zertifizierter Trainer und Coach",
  },
  en: {
    heading: "Your withdrawal has been received.",
    greeting: (name) => (name ? `Hello ${name},` : "Hello,"),
    intro: "we confirm that we have received your declaration withdrawing from the following contract:",
    summaryTitle: "Content of the declaration",
    name: "Name",
    booking: "Booking",
    email: "Email address",
    declaration: "Declaration",
    declarationValue: "The contract for the booking named above is withdrawn.",
    received: "Received on",
    receiptOnly:
      "This email confirms receipt of your declaration only, not that it is valid. We will get in touch if we have questions or once the withdrawal has been processed.",
    questions: "Questions? Just reply to this email.",
    signoff: "Kind regards",
    role: "Certified Trainer and Coach",
  },
};

function fields(data) {
  return { name: clean(data.name), booking: clean(data.booking), email: clean(data.email) };
}

export function buildWithdrawalConfirmationSubject() {
  return "Eingangsbestätigung Ihres Widerrufs / Confirmation of receipt of your withdrawal";
}

function confirmationSectionHtml(c, locale, { name, booking, email }, receivedAt) {
  const row = (label, value) =>
    `<tr><td style="padding:4px 0;color:#737373;width:40%;vertical-align:top;">${label}</td><td style="padding:4px 0;color:#0a0a0a;">${value}</td></tr>`;
  return `<h1 style="margin:0 0 16px;font-size:24px;line-height:1.2;color:#0a0a0a;">${c.heading}</h1>
                <p style="margin:0 0 4px;font-size:16px;line-height:1.6;color:#525252;">${escapeHtml(c.greeting(name))}</p>
                <p style="margin:0 0 20px;font-size:16px;line-height:1.6;color:#525252;">${c.intro}</p>

                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f9f8f4;border-radius:12px;padding:20px;margin:0 0 20px;">
                  <tr><td colspan="2" style="padding:0 0 12px;font-size:13px;font-weight:600;text-transform:uppercase;letter-spacing:0.06em;color:#737373;">${c.summaryTitle}</td></tr>
                  ${row(c.name, escapeHtml(name || "—"))}
                  ${row(c.booking, escapeHtml(booking || "—"))}
                  ${row(c.email, escapeHtml(email || "—"))}
                  ${row(c.declaration, c.declarationValue)}
                  ${row(c.received, `<strong>${escapeHtml(formatReceivedAt(receivedAt, locale))}</strong>`)}
                </table>

                <p style="margin:0 0 12px;font-size:15px;line-height:1.6;color:#525252;">${c.receiptOnly}</p>
                <p style="margin:0;font-size:15px;line-height:1.6;color:#525252;">${c.questions}</p>`;
}

export function buildWithdrawalConfirmationHtml(data, { receivedAt = new Date() } = {}) {
  const f = fields(data);
  return `<!doctype html>
<html>
  <body style="margin:0;padding:0;background:#f9f8f4;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f9f8f4;padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" style="max-width:560px;background:#ffffff;border-radius:16px;overflow:hidden;">
            <tr>
              <td style="background:#0a0a0a;padding:28px 32px;">
                <span style="color:#9aff5b;font-weight:700;font-size:15px;letter-spacing:-0.01em;">Better Change Germany</span>
              </td>
            </tr>
            <tr>
              <td style="padding:32px;">
                ${confirmationSectionHtml(COPY.de, "de", f, receivedAt)}

                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:28px 0;border-top:1px solid #e4e4e4;">
                  <tr><td style="padding-top:28px;"></td></tr>
                </table>

                ${confirmationSectionHtml(COPY.en, "en", f, receivedAt)}

                <p style="margin:28px 0 20px;font-size:15px;line-height:1.6;color:#525252;">${COPY.de.signoff} / ${COPY.en.signoff}</p>

                ${signatureBlockHtml(`${COPY.de.role} / ${COPY.en.role}`)}
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

function confirmationSectionText(c, locale, { name, booking, email }, receivedAt) {
  return [
    c.heading,
    "",
    c.greeting(name),
    c.intro,
    "",
    c.summaryTitle,
    `${c.name}: ${name || "—"}`,
    `${c.booking}: ${booking || "—"}`,
    `${c.email}: ${email || "—"}`,
    `${c.declaration}: ${c.declarationValue}`,
    `${c.received}: ${formatReceivedAt(receivedAt, locale)}`,
    "",
    c.receiptOnly,
    c.questions,
  ];
}

export function buildWithdrawalConfirmationText(data, { receivedAt = new Date() } = {}) {
  const f = fields(data);
  return [
    ...confirmationSectionText(COPY.de, "de", f, receivedAt),
    "",
    "----------------------------------------",
    "",
    ...confirmationSectionText(COPY.en, "en", f, receivedAt),
    "",
    `${COPY.de.signoff} / ${COPY.en.signoff}`,
    "",
    ...signatureBlockText(`${COPY.de.role} / ${COPY.en.role}`),
  ].join("\n");
}

// --- Internal notification (English) -----------------------------------------

export function buildWithdrawalOwnerSubject(data) {
  const { name, booking } = fields(data);
  return `WITHDRAWAL received: ${name || "unknown"}${booking ? ` — ${booking}` : ""}`;
}

const invoiceDate = (iso) =>
  iso ? new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", day: "numeric", month: "short", year: "numeric" }).format(new Date(`${iso}T00:00:00Z`)) : "no date";

// The "Lexware" block: one line per matching invoice, or one line saying why
// there is none. Plain data first, so the HTML and text versions agree.
export function lexwareBlock(lookup, data = {}) {
  if (!lookup) return { message: "Lexware lookup not attempted.", scope: null, items: [], notes: [] };
  if (lookup.state === "error") return { message: lookup.message, scope: null, items: [], notes: [] };
  if (lookup.state === "none") {
    return { message: `No matching invoice found in Lexware for ${lookup.query}`, scope: null, items: [], notes: [] };
  }
  const items = lookup.invoices.map((invoice) => {
    const money = (value) => (value === null ? "n/a" : formatMoney(value, invoice.currency, "en"));
    return {
      text: `${invoice.number || "draft, no number yet"} · ${invoiceDate(invoice.date)} · ${money(invoice.total)} · ${invoice.status} · open ${money(invoice.open)}`,
      link: invoice.link,
    };
  });
  const scope = lookup.via === "number" ? `Found by invoice number ${lookup.query}` : `Found by email address ${lookup.query}, newest first`;
  const notes = [];
  if (lookup.via === "email" && lookup.total > lookup.invoices.length) notes.push(`Showing the newest ${lookup.invoices.length} of ${lookup.total} invoices for this contact.`);
  if (lookup.testMode) notes.push("Test mode: draft invoices are included.");
  if (lookup.detailError) notes.push(`The invoice itself could not be read, so the course and date come from what the customer typed (${lookup.detailError}).`);
  return { message: null, scope, items, notes };
}

function lexwareHtml(block) {
  const muted = "margin:0 0 6px;font-size:13px;line-height:1.6;color:#737373;";
  const body = block.message
    ? `<p style="margin:0;font-size:15px;line-height:1.6;color:#525252;">${escapeHtml(block.message)}</p>`
    : `<p style="${muted}">${escapeHtml(block.scope)}</p>
                ${block.items
                  .map(
                    (item) =>
                      `<p style="margin:0 0 6px;font-size:15px;line-height:1.6;color:#0a0a0a;">${escapeHtml(item.text)} · <a href="${escapeHtml(item.link)}" style="color:#0a0a0a;font-weight:600;">Open in Lexware</a></p>`
                  )
                  .join("\n                ")}
                ${block.notes.map((note) => `<p style="${muted}">${escapeHtml(note)}</p>`).join("")}`;
  return `<p style="margin:24px 0 8px;font-size:13px;font-weight:600;text-transform:uppercase;letter-spacing:0.06em;color:#737373;">Lexware</p>
                ${body}`;
}

function lexwareText(block) {
  if (block.message) return ["LEXWARE", block.message];
  return ["LEXWARE", block.scope, ...block.items.map((item) => `- ${item.text} | ${item.link}`), ...block.notes];
}

function replyHtml(templates) {
  const p = "margin:0 0 12px;font-size:15px;line-height:1.6;color:#0a0a0a;";
  const one = (reply) =>
    `<p style="${p}font-weight:600;">${escapeHtml(reply.subject)}</p>
                ${reply.paragraphs.map((text) => `<p style="${p}">${escapeHtml(text)}</p>`).join("\n                ")}
                <p style="${p}">${reply.signoff.map(escapeHtml).join("<br>")}</p>`;
  const hints = [
    templates.hasBlanks ? "Parts still in [square brackets] need filling in by hand." : null,
    templates.bothPaymentLines ? "No single clear invoice: delete the payment line that does not apply." : null,
  ].filter(Boolean);
  return `<p style="margin:28px 0 8px;font-size:13px;font-weight:600;text-transform:uppercase;letter-spacing:0.06em;color:#737373;">Antwort an den Kunden / Reply to the customer</p>
                ${hints.map((hint) => `<p style="margin:0 0 8px;font-size:13px;line-height:1.6;color:#737373;">${escapeHtml(hint)}</p>`).join("")}
                <p style="margin:16px 0 8px;font-size:13px;font-weight:600;color:#737373;">Deutsch</p>
                ${one(templates.de)}
                <p style="margin:24px 0 8px;font-size:13px;font-weight:600;color:#737373;">English</p>
                ${one(templates.en)}`;
}

function replyText(templates) {
  const hints = [
    templates.hasBlanks ? "Parts still in [square brackets] need filling in by hand." : null,
    templates.bothPaymentLines ? "No single clear invoice: delete the payment line that does not apply." : null,
  ].filter(Boolean);
  const one = (reply) => [reply.subject, "", ...reply.paragraphs.flatMap((text) => [text, ""]), ...reply.signoff];
  return ["ANTWORT AN DEN KUNDEN / REPLY TO THE CUSTOMER", ...hints, "", "--- Deutsch ---", ...one(templates.de), "", "--- English ---", ...one(templates.en)];
}

// `confirmation` is what the sender reported for the consumer's email:
// "sent", "failed", "skipped: ..." (see send-registration-emails.js).
// `lookup` is the read-only Lexware lookup result (lexware-lookup.js), or null.
export function buildWithdrawalOwnerHtml(data, { receivedAt = new Date(), confirmation = "not attempted", lookup = null } = {}) {
  const { name, booking, email } = fields(data);
  const ok = confirmation === "sent";
  const templates = buildReplyTemplates(data, { receivedAt, lookup });
  return `<!doctype html>
<html>
  <body style="margin:0;padding:0;background:#f9f8f4;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f9f8f4;padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" style="max-width:560px;background:#ffffff;border-radius:16px;overflow:hidden;">
            <tr>
              <td style="background:#0a0a0a;padding:28px 32px;">
                <span style="color:#9aff5b;font-weight:700;font-size:15px;letter-spacing:-0.01em;">Better Change Germany</span>
              </td>
            </tr>
            <tr>
              <td style="padding:32px;">
                <h1 style="margin:0 0 16px;font-size:22px;line-height:1.2;color:#0a0a0a;">New withdrawal (Widerruf)</h1>
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f9f8f4;border-radius:12px;padding:20px;margin:0 0 16px;">
                  <tr><td style="padding:4px 0;color:#737373;width:40%;">Name</td><td style="padding:4px 0;color:#0a0a0a;">${escapeHtml(name || "—")}</td></tr>
                  <tr><td style="padding:4px 0;color:#737373;vertical-align:top;">Booking</td><td style="padding:4px 0;color:#0a0a0a;">${escapeHtml(booking || "—")}</td></tr>
                  <tr><td style="padding:4px 0;color:#737373;">Email</td><td style="padding:4px 0;color:#0a0a0a;"><a href="mailto:${escapeHtml(email)}" style="color:#0a0a0a;">${escapeHtml(email || "—")}</a></td></tr>
                  <tr><td style="padding:4px 0;color:#737373;">Received</td><td style="padding:4px 0;color:#0a0a0a;">${escapeHtml(formatReceivedAt(receivedAt, "en"))}</td></tr>
                </table>
                <p style="margin:0 0 12px;font-size:15px;line-height:1.6;color:${ok ? "#525252" : "#b91c1c"};">
                  ${
                    ok
                      ? "The confirmation of receipt (German and English) has been emailed to the consumer. It confirms receipt only, not validity."
                      : `<strong>The confirmation of receipt was NOT sent to the consumer (${escapeHtml(confirmation)}).</strong> Please send it by hand: it must state the content of the declaration and the date and time of receipt above.`
                  }
                </p>
                <p style="margin:0;font-size:15px;line-height:1.6;color:#525252;">Whether the withdrawal is valid and in time (14 days, § 6 of the AGB) is for you to decide; nothing has been cancelled or refunded automatically.</p>
                ${lexwareHtml(lexwareBlock(lookup, data))}
                ${replyHtml(templates)}
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

export function buildWithdrawalOwnerText(data, { receivedAt = new Date(), confirmation = "not attempted", lookup = null } = {}) {
  const { name, booking, email } = fields(data);
  const templates = buildReplyTemplates(data, { receivedAt, lookup });
  return [
    "New withdrawal (Widerruf)",
    "",
    `Name: ${name || "—"}`,
    `Booking: ${booking || "—"}`,
    `Email: ${email || "—"}`,
    `Received: ${formatReceivedAt(receivedAt, "en")}`,
    "",
    confirmation === "sent"
      ? "The confirmation of receipt (German and English) has been emailed to the consumer. It confirms receipt only, not validity."
      : `THE CONFIRMATION OF RECEIPT WAS NOT SENT to the consumer (${confirmation}). Please send it by hand: it must state the content of the declaration and the date and time of receipt above.`,
    "",
    "Whether the withdrawal is valid and in time (14 days, § 6 of the AGB) is for you to decide; nothing has been cancelled or refunded automatically.",
    "",
    ...lexwareText(lexwareBlock(lookup, data)),
    "",
    ...replyText(templates),
  ].join("\n");
}
