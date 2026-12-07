import { defineConfig } from "astro/config";
import tailwindcss from "@tailwindcss/vite";
import sitemap from "@astrojs/sitemap";

export default defineConfig({
  site: "https://betterchange-consulting.de",
  // German lives under /de/; English is the default and stays unprefixed
  // so today's URLs (/services, /training/...) don't change.
  i18n: {
    defaultLocale: "en",
    locales: ["en", "de"],
    routing: {
      prefixDefaultLocale: false,
    },
  },
  // Left out of the sitemap: /admin, the 404 pages (Astro's built-in 404
  // exclusion only catches the bare /404; /de/404 is a distinct routed page),
  // the four thank-you pages (also noindex), and every registration page under
  // /training/register/ and /de/training/register/ (noindex, follow; this also
  // covers the old kmp1-/kmp2- booking pages, which now 301 to KFT and A-KFT).
  integrations: [
    sitemap({
      filter: (page) => {
        const path = new URL(page).pathname;
        return (
          !path.includes("/admin") &&
          !/\/404\/?$/.test(path) &&
          !/^\/thank-you\/?$/.test(path) &&
          !/^\/de\/thank-you\/?$/.test(path) &&
          !/^(\/de)?\/training\/register\//.test(path)
        );
      },
    }),
  ],
  vite: {
    plugins: [tailwindcss()],
  },
});
