// The reply Russ sends a consumer after a withdrawal, pre-filled for the
// notification email (withdrawal-email.js): a German and an English text that
// paste cleanly into a Gmail reply (plain paragraphs, no tables). Pure: it is
// given the form data, when the withdrawal arrived and the Lexware lookup
// result (lexware-lookup.js), and returns the two texts.
//
// What it fills in, and what it leaves for Russ (a leftover [bracket] is a
// blank to fill in by hand, never a guess):
//   [Name]                  the name from the form
//   [Kurs] / [Kursdatum]    from the matched invoice when it states them, else
//                           as the customer typed them, else left showing
//   [Eingangsdatum]         the day the withdrawal arrived, Berlin time
//   [Rechnungsnummer]       from the matched invoice
//   [Betrag]                gross amount actually paid (total minus open amount)
//   [Eingangsdatum + 14 Tage]  arrival date plus 14 calendar days
// With ONE clearly matched invoice: fully paid shows only the paid line, open
// (nothing paid) shows only the unpaid line, labels dropped. Anything else
// (no match, several, a lookup error, a part-paid or cancelled invoice) shows
// both lines with their labels so Russ keeps the one that applies.
import { extractInvoiceNumber } from "./lexware-lookup.js";

const DAY_MS = 86_400_000;

/** The arrival date (Berlin calendar day) plus `addDays`, long form: "3. Dezember 2026" / "3 December 2026". */
export function formatBerlinDate(date, locale, addDays = 0) {
  const when = date instanceof Date && !Number.isNaN(date.getTime()) ? date : new Date();
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(when);
  const get = (type) => Number(parts.find((part) => part.type === type).value);
  // Calendar arithmetic on the Berlin day in UTC, so a daylight-saving change in between cannot shift it.
  const day = new Date(Date.UTC(get("year"), get("month") - 1, get("day")) + addDays * DAY_MS);
  return new Intl.DateTimeFormat(locale === "de" ? "de-DE" : "en-GB", { timeZone: "UTC", day: "numeric", month: "long", year: "numeric" }).format(day);
}

/** "1.190,00 €" (German) / "€1,190.00" (English). */
export function formatMoney(amount, currency, locale) {
  return new Intl.NumberFormat(locale === "de" ? "de-DE" : "en-GB", { style: "currency", currency: currency || "EUR" })
    .format(amount)
    .replace(/ /g, " ");
}

// --- What the customer typed in the booking field -----------------------------

const MONTH =
  "jan(?:uar|uary)?|feb(?:ruar|ruary)?|m(?:ä|ae|a)rz|mar(?:ch)?|apr(?:il)?|mai|may|jun[ei]?|jul[iy]?|aug(?:ust)?|sep(?:t(?:ember)?)?|okt(?:ober)?|oct(?:ober)?|nov(?:ember)?|dez(?:ember)?|dec(?:ember)?";
const DATE_PATTERNS = [
  new RegExp(String.raw`\b\d{1,2}\.?(?:\s*[-–]\s*\d{1,2}\.?)?\s+(?:${MONTH})\.?,?\s+\d{4}\b`, "i"), // 24-25 November 2026, 24.-25. November 2026
  new RegExp(String.raw`\b(?:${MONTH})\.?\s+\d{1,2}(?:\s*[-–]\s*\d{1,2})?,?\s+\d{4}\b`, "i"), // November 24-25, 2026
  /\b\d{1,2}\.(?:\s*[-–]\s*\d{1,2}\.)?\d{1,2}\.\d{2,4}\b/, // 24.11.2026, 24.-26.11.2026
  /\b\d{4}-\d{2}-\d{2}\b/, // 2026-11-24
];
const CONNECTORS = /(?:\s+(?:am|vom|ab|im|in|on|from|at|dated|for|für))+$/i;
// "(invoice 2026-0123)", "Rechnung Nr. 12345": an invoice reference is not part of the course name.
const INVOICE_PHRASE = /\(?\s*(?:invoice|rechnung(?:s?nummer|s?nr\.?)?|rg\.?|inv\.?|re[-\s]?nr\.?)\s*(?:no\.?|nr\.?|number|nummer)?\s*[:#]?\s*(?=[\w\-/]*\d)[\w\-/]+\s*\)?/gi;

// Drops any bracket that has no partner, so removing a date or a reference from
// "(…)" never leaves half a pair behind.
function balanceBrackets(text) {
  const keep = new Array(text.length).fill(true);
  const open = [];
  [...text].forEach((char, i) => {
    if (char === "(") open.push(i);
    else if (char === ")") {
      if (open.length) open.pop();
      else keep[i] = false;
    }
  });
  open.forEach((i) => (keep[i] = false));
  return [...text].filter((_, i) => keep[i]).join("");
}

/**
 * Splits "FL2D Berlin, 24 Nov 2026" into { course: "FL2D Berlin", date: "24 Nov 2026" }.
 * Only what is plainly a course name and a date comes out; a leftover that
 * looks like a sentence, or nothing at all, is null.
 */
export function parseTypedBooking(text) {
  let rest = String(text ?? "").replace(/\s+/g, " ").trim();
  const invoiceNumber = extractInvoiceNumber(rest);
  if (invoiceNumber) rest = rest.replace(new RegExp(invoiceNumber.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"), " ");
  rest = rest.replace(INVOICE_PHRASE, " ");

  let date = null;
  for (const pattern of DATE_PATTERNS) {
    const match = rest.match(pattern);
    if (match) {
      date = match[0].replace(/[,\s]+$/, "");
      rest = `${rest.slice(0, match.index)} ${rest.slice(match.index + match[0].length)}`;
      break;
    }
  }

  const edge = /^[\s,;:\-–—|/]+|[\s,;:\-–—|/]+$/g;
  let course = rest.replace(/\(\s*\)/g, " ").replace(/\s+/g, " ");
  course = balanceBrackets(course).replace(edge, "").replace(CONNECTORS, "").replace(edge, "").trim();
  if (!course || course.length > 100 || /[?!]/.test(course) || course.split(" ").length > 14) course = null;
  return { course, date };
}

// --- The two texts ------------------------------------------------------------

const BLANK = {
  de: { name: "[Name]", course: "[Kurs]", date: "[Kursdatum]", number: "[Rechnungsnummer]", amount: "[Betrag]" },
  en: { name: "[name]", course: "[course]", date: "[course date]", number: "[number]", amount: "[amount]" },
};

/**
 * "paid" | "unpaid" | "unclear", plus the paid amount when it is known.
 * Only ONE invoice that is fully paid, or open with nothing paid (a draft in
 * test mode counts as unpaid), is clear. Part-paid, cancelled, several or none is not.
 */
export function paymentState(lookup) {
  if (lookup?.state !== "found" || lookup.invoices.length !== 1) return { kind: "unclear", invoice: null };
  const invoice = lookup.invoices[0];
  const paidKnown = invoice.paid !== null && invoice.paid > 0;
  if (invoice.status === "paid" && paidKnown) return { kind: "paid", invoice };
  if (invoice.status === "draft") return { kind: "unpaid", invoice };
  if (invoice.status === "open" && invoice.total !== null && invoice.open !== null && Math.abs(invoice.open - invoice.total) < 0.005) {
    return { kind: "unpaid", invoice };
  }
  return { kind: "unclear", invoice };
}

function buildOne(locale, data, receivedAt, lookup) {
  const blank = BLANK[locale];
  const state = paymentState(lookup);
  const invoice = lookup?.state === "found" && lookup.invoices.length === 1 ? lookup.invoices[0] : null;
  const typed = parseTypedBooking(data.booking);
  const detail = invoice ? lookup.detail : null;

  const name = String(data.name ?? "").replace(/\s+/g, " ").trim() || blank.name;
  const course = detail?.course || typed.course || blank.course;
  const date = detail?.date || typed.date || blank.date;
  const number = invoice?.number || blank.number;
  const received = formatBerlinDate(receivedAt, locale);
  const due = formatBerlinDate(receivedAt, locale, 14);
  const paidAmount = invoice && invoice.paid !== null && invoice.paid > 0 ? formatMoney(invoice.paid, invoice.currency, locale) : blank.amount;

  const showUnpaid = state.kind !== "paid";
  const showPaid = state.kind !== "unpaid";
  const labelled = state.kind === "unclear";

  const paragraphs =
    locale === "de"
      ? [
          `Guten Tag ${name},`,
          `Ihren Widerruf der Buchung für ${course} am ${date} habe ich am ${received} erhalten und bearbeitet. Die Rechnung ${number} ist storniert, die Rechnungskorrektur liegt dieser E-Mail bei.`,
          ...(showUnpaid ? [`${labelled ? "(noch nicht bezahlt) " : ""}Es ist nichts zu zahlen.`] : []),
          ...(showPaid
            ? [`${labelled ? "(bezahlt) " : ""}Den gezahlten Betrag von ${paidAmount} überweise ich bis spätestens ${due} auf das Konto zurück, von dem die Zahlung kam.`]
            : []),
          "Schade, dass es diesmal nicht passt. Falls ein späterer Termin besser liegt, stehen alle Daten unter betterchange-consulting.de/de/training/.",
        ]
      : [
          `Hello ${name},`,
          `I received your withdrawal from the booking for ${course} on ${date} on ${received}, and I've dealt with it. Invoice ${number} is cancelled, and the correction invoice is attached.`,
          ...(showUnpaid ? [`${labelled ? "(not yet paid) " : ""}There's nothing to pay.`] : []),
          ...(showPaid ? [`${labelled ? "(paid) " : ""}I'll transfer the ${paidAmount} you paid back to the account it came from by ${due} at the latest.`] : []),
          "Sorry it didn't work out this time. If a later date suits you better, all the dates are at betterchange-consulting.de/training/.",
        ];

  return {
    subject: locale === "de" ? `Betreff: Ihr Widerruf: ${course} am ${date}` : `Subject: Your withdrawal: ${course} on ${date}`,
    paragraphs,
    signoff: locale === "de" ? ["Viele Grüße", "Russell Hill"] : ["Best wishes,", "Russ"],
    blanks: [...[course, date, number, ...(showPaid ? [paidAmount] : []), name].filter((value) => /^\[[^\]]+\]$/.test(value))],
  };
}

/**
 * { de, en, state, hasBlanks, bothPaymentLines } for the notification. Never
 * throws: if anything about the inputs is odd, everything is left in brackets.
 */
export function buildReplyTemplates(data, { receivedAt = new Date(), lookup = null } = {}) {
  let de;
  let en;
  let state;
  try {
    state = paymentState(lookup).kind;
    de = buildOne("de", data ?? {}, receivedAt, lookup);
    en = buildOne("en", data ?? {}, receivedAt, lookup);
  } catch {
    state = "unclear";
    de = buildOne("de", {}, new Date(), null);
    en = buildOne("en", {}, new Date(), null);
  }
  return { de, en, state, hasBlanks: de.blanks.length + en.blanks.length > 0, bothPaymentLines: state === "unclear" };
}
