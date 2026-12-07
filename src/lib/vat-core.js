// VAT-inclusive price maths and formatting (PAngV). Plain JavaScript with no
// framework imports so the Astro pages, the registration page script's tests
// and the Netlify booking-email functions all use the same code.
//
// All amounts are integer cents. Prices in the content data stay net
// ("€2,190", always en-GB form); gross is calculated here.

import { siteSettings } from "../data/siteSettings.js";

const CURRENCY_SYMBOLS = { EUR: "€" };

/**
 * "€2,190" or "€2,606.10" to integer cents. Anything else (a range, "from
 * DKK 7,000", another currency, free text) is undefined.
 * @param {string} raw
 * @param {string} [currency]
 * @returns {number | undefined}
 */
export function parseNetCents(raw, currency = siteSettings.vat.currency) {
  const symbol = CURRENCY_SYMBOLS[currency];
  if (!symbol || typeof raw !== "string") return undefined;
  const match = raw.trim().match(/^€\s*(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{1,2}))?$/);
  if (!match || !raw.trim().startsWith(symbol)) return undefined;
  const whole = Number(match[1].replace(/,/g, ""));
  const cents = match[2] ? Number(match[2].padEnd(2, "0")) : 0;
  return whole * 100 + cents;
}

/** VAT on a net amount, rounded half-up to the cent. */
export function vatCents(netCents, ratePercent = siteSettings.vat.ratePercent) {
  return Math.floor((netCents * ratePercent) / 100 + 0.5 + 1e-9);
}

/** Net, VAT and gross, all in cents. */
export function breakdown(netCents, ratePercent = siteSettings.vat.ratePercent) {
  const vat = vatCents(netCents, ratePercent);
  return { netCents, vatCents: vat, grossCents: netCents + vat, ratePercent };
}

/**
 * "€2,606.10" (en) or "€2.606,10" (de), symbol first. A whole amount shows
 * no decimals ("€2,190" / "€2.190"). Never pass the result through
 * germanizePrice(), which would turn "€2,606.10" into "€2.606.10".
 * @param {number} cents
 * @param {"en" | "de"} locale
 */
export function formatCents(cents, locale) {
  const negative = cents < 0;
  const abs = Math.abs(cents);
  const whole = Math.floor(abs / 100);
  const frac = abs % 100;
  const [group, decimal] = locale === "de" ? [".", ","] : [",", "."];
  const wholeText = String(whole).replace(/\B(?=(\d{3})+(?!\d))/g, group);
  const text = frac === 0 ? wholeText : `${wholeText}${decimal}${String(frac).padStart(2, "0")}`;
  return `${negative ? "-" : ""}€${text}`;
}

/**
 * The two parts of a VAT-inclusive price for a session price string, or null
 * when the rule does not apply (switched off, a sister-site session, a price
 * that is not a single amount in the configured currency). Callers fall back
 * to today's display on null.
 * @param {string} raw
 * @param {"en" | "de"} locale
 * @param {{ isExternal?: boolean, settings?: typeof siteSettings.vat }} [options]
 * @returns {{ gross: string, net: string, netCents: number, grossCents: number, vatCents: number } | null}
 */
export function vatPriceParts(raw, locale, { isExternal = false, settings = siteSettings.vat } = {}) {
  if (!settings.showInclusive || isExternal) return null;
  const net = parseNetCents(raw, settings.currency);
  if (net === undefined) return null;
  const b = breakdown(net, settings.ratePercent);
  return {
    gross: formatCents(b.grossCents, locale),
    net: formatCents(net, locale),
    netCents: net,
    grossCents: b.grossCents,
    vatCents: b.vatCents,
  };
}

/** Rate for display: "19" (en) or "19" (de, the label adds its own space before %). */
export function vatRateLabel(ratePercent = siteSettings.vat.ratePercent) {
  return String(ratePercent).replace(".", ",");
}
