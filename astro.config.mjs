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
  // the four thank-you pages (also noindex), and the old KMP booking pages
  // (kmp1-/kmp2-...), which now 301 to KFT and A-KFT.
  integrations: [
    sitemap({
      filter: (page) => {
        const path = new URL(page).pathname;
        return (
          !path.includes("/admin") &&
          !/\/404\/?$/.test(path) &&
          !/^(\/de)?(\/training\/register)?\/thank-you\/?$/.test(path) &&
          !/^(\/de)?\/training\/register\/kmp[12]-/.test(path)
        );
      },
    }),
  ],
  vite: {
    plugins: [tailwindcss()],
  },
});
