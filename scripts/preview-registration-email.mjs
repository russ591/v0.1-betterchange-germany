// Local-only preview: renders the booker confirmation email in both
// languages and both variants (with/without a discount) to standalone
// HTML and plain-text files, plus the owner notification and the withdrawal
// emails (consumer confirmation of receipt; the owner notification with each
// Lexware outcome and the pre-filled reply), so they can be
// read or screenshotted without an email service. Not part of the build.
//
// Usage: node scripts/preview-registration-email.mjs <output-dir>
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  buildRegistrationEmailHtml,
  buildRegistrationEmailText,
  buildRegistrationEmailSubject,
  buildOwnerNotificationHtml,
  buildOwnerNotificationText,
} from "../netlify/functions/lib/registration-email.js";
import {
  buildWithdrawalConfirmationSubject,
  buildWithdrawalConfirmationHtml,
  buildWithdrawalConfirmationText,
  buildWithdrawalOwnerSubject,
  buildWithdrawalOwnerHtml,
  buildWithdrawalOwnerText,
} from "../netlify/functions/lib/withdrawal-email.js";
import { invoiceLink } from "../netlify/functions/lib/lexware-lookup.js";
import { buildGoogleCalendarUrl } from "../netlify/functions/lib/calendarLink.js";

const outDir = process.argv[2];
if (!outDir) {
  console.error("Usage: node scripts/preview-registration-email.mjs <output-dir>");
  process.exit(1);
}
mkdirSync(outDir, { recursive: true });

// Mirrors what the registration form submits. The hidden "total" field
// is always en-GB formatted; "session-date" is already in the page's
// language.
const base = {
  course: "Flight Level 2 Design (FL2D)",
  name: "Anna Weber",
  email: "anna.weber@example-corp.de",
  company: "Example Corp GmbH",
  address: "Musterstraße 12",
  postcode: "10115",
  city: "Berlin",
  country: "Germany",
  location: "Berlin, Germany",
  seats: "2",
  total: "€4,380",
  "session-date-iso": "2026-11-24T08:00:00Z",
  "session-end-date-iso": "2026-11-26T08:00:00Z",
  "attendee-name-1": "Anna Weber",
  "attendee-email-1": "anna.weber@example-corp.de",
  "attendee-name-2": "Jonas Richter",
  "attendee-email-2": "jonas.richter@example-corp.de",
};
const sample = {
  en: { ...base, locale: "en", "session-date": "24-25 November 2026" },
  de: { ...base, locale: "de", "session-date": "24.-25. November 2026" },
};
// What computeDiscountBreakdown() returns for a 20% code on €4,380.
const discountBreakdown = { price: "€4,380", discount: "€876", total: "€3,504" };

for (const locale of ["en", "de"]) {
  const data = sample[locale];
  const calendarUrl = buildGoogleCalendarUrl(data, locale);
  const variants = {
    standard: { invoiceAttached: true, discountBreakdown: null, calendarUrl, locale },
    discount: { invoiceAttached: false, discountBreakdown, calendarUrl, locale },
  };
  for (const [name, opts] of Object.entries(variants)) {
    const stem = join(outDir, `booker-${locale}-${name}`);
    writeFileSync(`${stem}.html`, buildRegistrationEmailHtml(data, opts));
    writeFileSync(`${stem}.txt`, `Subject: ${buildRegistrationEmailSubject(data, locale)}\n\n${buildRegistrationEmailText(data, opts)}\n`);
  }
  // A self-paced booking: no session date, so no calendar button, and the
  // "what happens next" list promises the access link on payment instead
  // of logistics before the course.
  const selfPaced = {
    ...data,
    location: "Online",
    seats: "1",
    total: "€1,890",
    "session-date": locale === "de" ? "Jederzeit verfügbar" : "Start anytime",
    "session-date-iso": "",
    "session-end-date-iso": "",
    "attendee-name-2": undefined,
    "attendee-email-2": undefined,
  };
  const selfPacedOpts = { invoiceAttached: true, discountBreakdown: null, calendarUrl: buildGoogleCalendarUrl(selfPaced, locale), locale };
  const stem = join(outDir, `booker-${locale}-self-paced`);
  writeFileSync(`${stem}.html`, buildRegistrationEmailHtml(selfPaced, selfPacedOpts));
  writeFileSync(`${stem}.txt`, `Subject: ${buildRegistrationEmailSubject(selfPaced, locale)}\n\n${buildRegistrationEmailText(selfPaced, selfPacedOpts)}\n`);
}
writeFileSync(join(outDir, "owner-notification.html"), buildOwnerNotificationHtml(sample.de, { discountBreakdown }));
writeFileSync(join(outDir, "owner-notification.txt"), buildOwnerNotificationText(sample.de, { discountBreakdown }));

// The withdrawal page's emails (/widerruf/). Received at 14:07 Berlin time on
// 3 Dec 2026 (13:07 UTC, winter time) and, for the summer-time stamp, a July date.
const withdrawal = { name: "Anna Weber", booking: "FL2D Berlin, 24-25 November 2026 (invoice 2026-0123)", email: "anna.weber@example-corp.de" };
const winter = new Date("2026-12-03T13:07:11Z");
const summer = new Date("2026-07-03T13:07:11Z");
for (const [label, receivedAt] of [["winter", winter], ["summer", summer]]) {
  const stem = join(outDir, `withdrawal-confirmation-${label}`);
  writeFileSync(`${stem}.html`, buildWithdrawalConfirmationHtml(withdrawal, { receivedAt }));
  writeFileSync(`${stem}.txt`, `Subject: ${buildWithdrawalConfirmationSubject()}\n\n${buildWithdrawalConfirmationText(withdrawal, { receivedAt })}\n`);
}
// The notification to Russ, with each Lexware outcome: a paid invoice, an open
// one, no match, a failed lookup, and a failed receipt email (which shows the
// reply template with both payment lines and blanks).
const found = (invoice) => ({
  state: "found",
  via: "email",
  query: withdrawal.email,
  total: 1,
  testMode: false,
  detail: { course: "Flight Level 2 Design (FL2D)", date: "24-25 November 2026" },
  invoices: [{ id: "6f1a0c2e-0000-4000-8000-000000000001", date: "2026-11-02", total: 2606.1, currency: "EUR", link: invoiceLink("6f1a0c2e-0000-4000-8000-000000000001"), ...invoice }],
});
const ownerVariants = {
  paid: { confirmation: "sent", lookup: found({ number: "BC-2026-11-0042", status: "paid", open: 0, paid: 2606.1 }) },
  unpaid: { confirmation: "sent", lookup: found({ number: "BC-2026-11-0042", status: "open", open: 2606.1, paid: 0 }) },
  none: { confirmation: "sent", lookup: { state: "none", via: "email", query: withdrawal.email, testMode: false } },
  error: { confirmation: "sent", lookup: { state: "error", message: "Lexware lookup failed (Lex 406 GET /voucherlist: voucherStatus: invalid). Please check the invoice in Lexware by hand." } },
  "receipt-failed": { confirmation: "failed", lookup: { state: "none", via: "email", query: withdrawal.email, testMode: false } },
};
for (const [label, variant] of Object.entries(ownerVariants)) {
  const stem = join(outDir, `withdrawal-owner-${label}`);
  const opts = { receivedAt: winter, ...variant };
  writeFileSync(`${stem}.html`, buildWithdrawalOwnerHtml(withdrawal, opts));
  writeFileSync(`${stem}.txt`, `Subject: ${buildWithdrawalOwnerSubject(withdrawal)}\n\n${buildWithdrawalOwnerText(withdrawal, opts)}\n`);
}
console.log(`written to ${outDir}`);
