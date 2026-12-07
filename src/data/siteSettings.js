// Site-level settings that differ between copies of this site. Sweden pulls
// the same code from this repository and the rebuilt .com will too, so each
// copy sets its own values here (or switches a feature off) instead of
// editing components. Plain JavaScript on purpose: the Netlify functions
// (booking emails) import it too.

export const siteSettings = {
  // VAT-inclusive price display (German PAngV, § 3). When `showInclusive` is
  // true every price of a session this site sells itself (not `isExternal`,
  // priced in `currency`) shows the price including VAT as the headline with
  // the net price beside it, and the booking emails and the registration
  // summary add the VAT line and the total including VAT. Sessions sold by
  // sister sites are never touched. Set `showInclusive: false` to go back to
  // net-only prices ("excl. VAT") everywhere. Invoicing is not affected by
  // any of this: Lexware invoices stay net with their own tax rate.
  vat: {
    showInclusive: true,
    ratePercent: 19,
    currency: "EUR",
  },
};
