// READ-ONLY Lexware lookup for the withdrawal notification (see
// send-registration-emails.js): given what the consumer typed on /widerruf/,
// find the invoice(s) it most likely refers to, so the notification to Russ can
// show their number, date, amount, status and a link, and so the reply
// template (withdrawal-reply.js) can fill itself in.
//
// This module only ever issues GET requests (a test fails if a method other
// than GET, or any write-looking call, ever appears here). It creates,
// changes and cancels nothing in Lexware. It runs AFTER the consumer's receipt
// email has been sent, so it can never delay or block that; a failure here is
// reported as one line in the notification and nothing more.
//
// API shape used (from Lexware's public API docs, which could not be re-read
// from the session that wrote this; the first real run on a deploy preview is
// the check, and a rejected call surfaces as a one-line message in the
// notification, see summarizeErrorBody in lexware-client.js):
//   GET /voucherlist?voucherType=invoice&voucherStatus=...&voucherNumber=...
//   GET /voucherlist?voucherType=invoice&voucherStatus=...&contactId=...
//        -> { content: [{ id, voucherStatus, voucherNumber, voucherDate,
//             totalAmount (gross), openAmount, currency, ... }], totalElements }
//   GET /invoices/{id} -> { lineItems: [{ name }], introduction, ... }
import { findContactByEmail, lexwareRequest, isTestMode } from "./lexware-client.js";

// The address Russ sees in his browser when he is in Lexware Office. The ONE
// place it lives: the invoice links in the notification are built from it.
export const LEXWARE_APP_BASE_URL = "https://app.lexware.de";

export function invoiceLink(id) {
  return `${LEXWARE_APP_BASE_URL}/permalink/invoices/view/${id}`;
}

// How many of a contact's newest invoices are listed.
export const MAX_LISTED = 5;
// The whole lookup (contact, voucherlist, one invoice read) gets this long.
// The consumer's email has already gone out; this only keeps the notification
// from waiting on a slow Lexware.
export const LOOKUP_TIMEOUT_MS = 5000;

const INVOICE_NUMBER = /\bBC-[0-9A-Z]+(?:-[0-9A-Z]+)*/i;

/** The first thing in the booking field that looks like one of our invoice numbers (BC-...), upper-cased, or null. */
export function extractInvoiceNumber(booking) {
  const match = String(booking ?? "").match(INVOICE_NUMBER);
  return match ? match[0].toUpperCase() : null;
}

function toNumber(value) {
  const n = typeof value === "number" ? value : Number.parseFloat(value);
  return Number.isFinite(n) ? n : null;
}

const round2 = (n) => Math.round(n * 100) / 100;

/** open / paid / cancelled / draft, or Lexware's own word for anything else. */
export function normalizeStatus(voucherStatus) {
  const status = String(voucherStatus ?? "").toLowerCase();
  if (status === "paid" || status === "paidoff") return "paid";
  if (status === "open" || status === "overdue") return "open";
  if (status === "voided") return "cancelled";
  if (status === "draft") return "draft";
  return status || "unknown";
}

/** One voucherlist entry as the notification and the template use it. */
export function toInvoice(entry) {
  const total = toNumber(entry.totalAmount);
  const open = toNumber(entry.openAmount);
  return {
    id: entry.id,
    number: entry.voucherNumber || null,
    date: String(entry.voucherDate ?? "").slice(0, 10) || null,
    total,
    open,
    // Gross amount actually paid so far: total minus what is still open.
    paid: total !== null && open !== null ? round2(total - open) : null,
    status: normalizeStatus(entry.voucherStatus),
    currency: entry.currency || "EUR",
    link: invoiceLink(entry.id),
  };
}

function voucherlistPath(filter, testMode) {
  // Drafts only count in test mode, so a preview test finds the test
  // booking's draft invoice and a live lookup never offers one.
  const statuses = ["open", "overdue", "paid", "paidoff", "voided", ...(testMode ? ["draft"] : [])].join(",");
  return `/voucherlist?voucherType=invoice&voucherStatus=${statuses}&${filter}&sort=voucherDate,DESC&page=0&size=${MAX_LISTED}`;
}

const byNewest = (a, b) => String(b.date ?? "").localeCompare(String(a.date ?? ""));

// The course and its date as the invoice states them: the line item's name is
// the course, and the introduction's second line is "<session date>. <location>"
// (see buildInvoiceIntroduction in lexware-client.js). A date is only taken
// when it ends in a year, so "Start anytime" (self-paced) stays unknown.
export function courseFromInvoice(invoice) {
  const lineItem = (invoice?.lineItems ?? []).find((item) => item?.name) ?? null;
  const lines = String(invoice?.introduction ?? "")
    .split("\n")
    .map((line) => line.trim());
  const course = (lineItem?.name || lines[0] || "").trim() || null;
  let date = null;
  const dateLine = lines[1] ?? "";
  const years = [...dateLine.matchAll(/\b20\d{2}\b/g)];
  if (years.length > 0) {
    const last = years[years.length - 1];
    date = dateLine.slice(0, last.index + last[0].length).trim() || null;
  }
  return { course, date };
}

/**
 * Looks the booking up. Never writes. Returns one of:
 *   { state: "found", via, invoices, total, testMode, detail }
 *   { state: "none", via, query, testMode }
 *   { state: "error", message }
 * `via` is "number" or "email". `detail` is { course, date } read from the
 * invoice when exactly one invoice matched, else null.
 */
export async function lookupBookingInInvoices({ booking, email }, deps = {}) {
  const request = deps.request ?? lexwareRequest;
  const findContact = deps.findContactByEmail ?? findContactByEmail;
  const testMode = deps.testMode ?? isTestMode();
  const get = async (path) => (await request(path)).json();

  const number = extractInvoiceNumber(booking);
  let via;
  let query;
  let entries = [];
  let total = 0;

  if (number) {
    via = "number";
    query = number;
    const page = await get(voucherlistPath(`voucherNumber=${encodeURIComponent(number)}`, testMode));
    // Keep only exact number matches, whatever the search does with partial ones.
    entries = (page.content ?? []).filter((entry) => String(entry.voucherNumber ?? "").toUpperCase() === number);
    total = entries.length;
  } else {
    via = "email";
    query = String(email ?? "").trim();
    if (!query) return { state: "none", via, query: "(no email address given)", testMode };
    let contactId = await findContact(query);
    if (!contactId && query !== query.toLowerCase()) contactId = await findContact(query.toLowerCase());
    if (contactId) {
      const page = await get(voucherlistPath(`contactId=${encodeURIComponent(contactId)}`, testMode));
      entries = page.content ?? [];
      total = toNumber(page.totalElements) ?? entries.length;
    }
  }

  if (entries.length === 0) return { state: "none", via, query, testMode };

  const invoices = entries.map(toInvoice).sort(byNewest).slice(0, MAX_LISTED);

  let detail = null;
  if (invoices.length === 1) {
    try {
      detail = courseFromInvoice(await get(`/invoices/${encodeURIComponent(invoices[0].id)}`));
    } catch {
      detail = null; // the template then falls back to what the customer typed
    }
  }

  return { state: "found", via, invoices, total: Math.max(total, invoices.length), testMode, detail };
}

function withTimeout(promise, ms) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`timed out after ${ms / 1000} s`)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

/**
 * The lookup the notification uses: never throws, never takes longer than
 * LOOKUP_TIMEOUT_MS, and says "skipped" instead of calling Lexware when there
 * is no API key.
 */
export async function lookupBookingSafely(input, deps = {}) {
  if (!deps.request && !process.env.LEXWARE_API_KEY) {
    return { state: "error", message: "Lexware lookup skipped (LEXWARE_API_KEY is not set)." };
  }
  try {
    return await withTimeout(lookupBookingInInvoices(input, deps), deps.timeoutMs ?? LOOKUP_TIMEOUT_MS);
  } catch (error) {
    console.error("submission-created: Lexware lookup for a withdrawal failed:", error?.message ?? error);
    return { state: "error", message: `Lexware lookup failed (${String(error?.message ?? error).slice(0, 160)}). Please check the invoice in Lexware by hand.` };
  }
}
