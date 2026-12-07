// Sends the two registration emails — a confirmation to the person who
// booked, and an internal notification to us — via Gmail SMTP (Google
// Workspace, using an App Password). Deliberately independent of invoice
// generation (see ./lexware-client.js): a missing GMAIL_USER /
// GMAIL_APP_PASSWORD only ever skips these emails, never the Lexware
// invoice, and the caller decides what (if anything) to attach via
// `invoiceResult` rather than this module reaching into Lexware itself.
//
// Requires two environment variables in the Netlify dashboard
// (Site configuration -> Environment variables) before this can actually
// send anything:
//   GMAIL_USER         — the sending mailbox, russ@betterchange-consulting.de
//   GMAIL_APP_PASSWORD — an App Password generated for that mailbox
//                        (Google Account -> Security -> App passwords;
//                        requires 2-Step Verification to be turned on)
//
// Until both are set, this just logs and returns "skipped" results rather
// than sending anything — the registration itself is already safely
// captured by Netlify Forms regardless.
import nodemailer from "nodemailer";
import {
  buildRegistrationEmailHtml,
  buildRegistrationEmailText,
  buildRegistrationEmailSubject,
  buildOwnerNotificationHtml,
  buildOwnerNotificationText,
  buildOwnerNotificationSubject,
  buildWaitlistNotificationHtml,
  buildWaitlistNotificationText,
  buildWaitlistNotificationSubject,
} from "./registration-email.js";
import {
  buildWithdrawalConfirmationSubject,
  buildWithdrawalConfirmationHtml,
  buildWithdrawalConfirmationText,
  buildWithdrawalOwnerSubject,
  buildWithdrawalOwnerHtml,
  buildWithdrawalOwnerText,
  isSingleEmail,
} from "./withdrawal-email.js";
import { lookupBookingSafely } from "./lexware-lookup.js";
import { buildGoogleCalendarUrl } from "./calendarLink.js";

const FROM_ADDRESS = "Better Change Germany <russ@betterchange-consulting.de>";
const OWNER_ADDRESS = "russ@betterchange-consulting.de";

// Shared by every send path below — returns null (never throws) when Gmail
// isn't configured, so each caller just checks for that and reports its
// own "skipped" result rather than duplicating the GMAIL_USER/PASSWORD
// check and transporter setup.
function getTransporter() {
  const user = process.env.GMAIL_USER;
  const pass = process.env.GMAIL_APP_PASSWORD;
  if (!user || !pass) return null;
  return nodemailer.createTransport({ service: "gmail", auth: { user, pass } });
}

// `invoiceResult` is whatever generateInvoicePdf() returned (or null) —
// passed straight through as an attachment when present, never re-derived.
// `locale` ("en" | "de") only affects the booker confirmation; the owner
// notification stays English regardless.
export async function sendRegistrationEmails(data, { discountBreakdown, invoiceResult, locale = "en", netTotalCents } = {}) {
  const results = { confirmation: "not attempted", ownerNotification: "not attempted" };

  const transporter = getTransporter();
  if (!transporter) {
    console.log(
      "submission-created: GMAIL_USER or GMAIL_APP_PASSWORD not set — skipping registration emails."
    );
    results.confirmation = "skipped: email service not configured";
    results.ownerNotification = "skipped: email service not configured";
    return results;
  }

  const attachments = invoiceResult
    ? [
        {
          filename: `Invoice - ${invoiceResult.voucherNumber || invoiceResult.invoiceId}.pdf`,
          content: invoiceResult.pdfBuffer,
          contentType: "application/pdf",
        },
      ]
    : [];
  const emailOpts = { invoiceAttached: Boolean(invoiceResult), discountBreakdown, netTotalCents };
  const bookerEmailOpts = { ...emailOpts, locale, calendarUrl: buildGoogleCalendarUrl(data, locale) };

  if (data.email) {
    try {
      await transporter.sendMail({
        from: FROM_ADDRESS,
        to: data.email,
        replyTo: OWNER_ADDRESS,
        subject: buildRegistrationEmailSubject(data, locale),
        html: buildRegistrationEmailHtml(data, bookerEmailOpts),
        text: buildRegistrationEmailText(data, bookerEmailOpts),
        attachments,
      });
      results.confirmation = "sent";
    } catch (error) {
      console.error("submission-created: booker confirmation send error", error);
      results.confirmation = "failed";
    }
  } else {
    results.confirmation = "skipped: no booker email present";
  }

  try {
    await transporter.sendMail({
      from: FROM_ADDRESS,
      to: OWNER_ADDRESS,
      replyTo: data.email || undefined,
      subject: buildOwnerNotificationSubject(data),
      html: buildOwnerNotificationHtml(data, emailOpts),
      text: buildOwnerNotificationText(data, emailOpts),
      attachments,
    });
    results.ownerNotification = "sent";
  } catch (error) {
    console.error("submission-created: owner notification send error", error);
    results.ownerNotification = "failed";
  }

  return results;
}

// Waitlist requests are intentionally minimal — one internal email so
// Russell can reach out personally, no booker confirmation and no invoice.
export async function sendWaitlistNotification(data) {
  const transporter = getTransporter();
  if (!transporter) {
    console.log("submission-created: GMAIL_USER or GMAIL_APP_PASSWORD not set — skipping waitlist notification.");
    return "skipped: email service not configured";
  }

  try {
    await transporter.sendMail({
      from: FROM_ADDRESS,
      to: OWNER_ADDRESS,
      replyTo: data.email || undefined,
      subject: buildWaitlistNotificationSubject(data),
      html: buildWaitlistNotificationHtml(data),
      text: buildWaitlistNotificationText(data),
    });
    return "sent";
  } catch (error) {
    console.error("submission-created: waitlist notification send error", error);
    return "failed";
  }
}

// A withdrawal from the /widerruf/ page (§ 356a BGB). Two emails, in this
// order: first the consumer's confirmation of receipt (bilingual, with the
// date and time of receipt in Berlin time), then our internal notification,
// which says whether that confirmation actually went out, so a failure is
// never silent, and carries a read-only Lexware lookup of the booking plus a
// pre-filled reply to the customer (the lookup only starts after the
// confirmation is sent, and cannot stop the notification). `receivedAt` is when Netlify received the submission (its
// `created_at`), not when this function happens to run. `transporter` can be
// injected for tests. No invoice, no Lexware call: whether the withdrawal is
// valid and what follows from it is handled by hand.
export async function sendWithdrawalEmails(
  data,
  { receivedAt = new Date(), transporter = getTransporter(), lookup = lookupBookingSafely } = {}
) {
  const results = { confirmation: "not attempted", ownerNotification: "not attempted" };

  if (!transporter) {
    console.error(
      "submission-created: GMAIL_USER or GMAIL_APP_PASSWORD not set. A withdrawal arrived but NO confirmation of receipt could be sent: handle it by hand (see the Netlify Forms submission)."
    );
    results.confirmation = "skipped: email service not configured";
    results.ownerNotification = "skipped: email service not configured";
    return results;
  }

  if (!isSingleEmail(data.email)) {
    results.confirmation = "skipped: no valid single email address given";
  } else {
    try {
      await transporter.sendMail({
        from: FROM_ADDRESS,
        to: String(data.email).trim(),
        replyTo: OWNER_ADDRESS,
        subject: buildWithdrawalConfirmationSubject(),
        html: buildWithdrawalConfirmationHtml(data, { receivedAt }),
        text: buildWithdrawalConfirmationText(data, { receivedAt }),
      });
      results.confirmation = "sent";
    } catch (error) {
      console.error("submission-created: withdrawal confirmation send error", error);
      results.confirmation = "failed";
    }
  }

  // Only now, with the consumer's receipt already sent (or skipped), look the
  // booking up in Lexware (read-only; it never throws and gives up after 5 s).
  // Whatever happens, the notification below still goes out.
  let lookupResult = null;
  try {
    lookupResult = await lookup({ booking: data.booking, email: data.email });
  } catch (error) {
    console.error("submission-created: withdrawal Lexware lookup threw:", error?.message ?? error);
    lookupResult = { state: "error", message: "Lexware lookup failed. Please check the invoice in Lexware by hand." };
  }

  const ownerOpts = { receivedAt, confirmation: results.confirmation, lookup: lookupResult };
  try {
    await transporter.sendMail({
      from: FROM_ADDRESS,
      to: OWNER_ADDRESS,
      replyTo: isSingleEmail(data.email) ? String(data.email).trim() : undefined,
      subject: buildWithdrawalOwnerSubject(data),
      html: buildWithdrawalOwnerHtml(data, ownerOpts),
      text: buildWithdrawalOwnerText(data, ownerOpts),
    });
    results.ownerNotification = "sent";
  } catch (error) {
    console.error("submission-created: withdrawal owner notification send error", error);
    results.ownerNotification = "failed";
  }

  return results;
}
