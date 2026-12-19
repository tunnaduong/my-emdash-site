import inviteFallback from "./integrations/invite-fallback.mjs";
import vietnameseWidgets from "./integrations/vi-widgets.mjs";
import { newsletterPlugin } from "./src/plugins/newsletter";
import { facebookCards } from "./src/plugins/facebook-cards";
import cloudflare from "@astrojs/cloudflare";
import react from "@astrojs/react";
import { cloudflareEmail } from "@emdash-cms/cloudflare/plugins";
import { d1, r2, sandbox } from "@emdash-cms/cloudflare";
import { defineConfig, fontProviders } from "astro/config";
import emdash from "emdash/astro";
import { Features } from "lightningcss";

export default defineConfig({
  output: "server",
  redirects: {
    "/pages/about": "/about",
    "/archives": "/posts",
    "/posts/2": "/posts",
    "/tags/[slug]": "/tag/[slug]",
    "/posts/hanh-trinh-tu-lap-muon-ngay-1-ai-chang-co-luc-bat-djau-tu-djau-djo":
      "/posts/hanh-trinh-tu-lap-muon-ngay-1-ai-chang-co-luc-bat-dau-tu-dau-do",
  },
  adapter: cloudflare(),
  image: {
    layout: "constrained",
    responsiveStyles: true,
  },
  vite: {
    plugins: [vietnameseWidgets(), inviteFallback()],
    css: {
      // Keep light-dark() native so the footer theme switcher works in
      // production. For older browsers, Lightning CSS otherwise rewrites
      // it into variables that follow only prefers-color-scheme, which the
      // :root.light / :root.dark color-scheme rules in Base.astro can't
      // reach. Browsers without light-dark() get the light fallback in
      // tokens.css.
      lightningcss: { exclude: Features.LightDark },
    },
  },
  integrations: [
    react(),
    emdash({
      plugins: [
        cloudflareEmail({
          from: { email: "tung@9h30-zzz.blog", name: "Gác nhỏ của Tùng." },
          replyTo: "contact@tunnaduong.com",
        }),
        newsletterPlugin(),
        facebookCards(),
      ],
      database: d1({ binding: "DB", session: "auto", coalesce: true }),
      storage: r2({ binding: "MEDIA" }),
      // Browsing works on Workers Free. Installs need sandboxRunner: sandbox() and LOADER on Workers Paid.
      registry: "https://registry.emdashcms.com",
      sandboxRunner: sandbox(),
    }),
  ],
  fonts: [
    {
      provider: fontProviders.google(),
      subsets: ["latin", "latin-ext", "vietnamese"],
      name: "Be Vietnam Pro",
      cssVariable: "--font-body",
      weights: [400, 500, 600, 700],
      fallbacks: ["sans-serif"],
    },
    {
      provider: fontProviders.google(),
      subsets: ["latin", "latin-ext", "vietnamese"],
      name: "Roboto Mono",
      cssVariable: "--font-mono",
      weights: [400, 500],
      fallbacks: ["monospace"],
    },
  ],
  devToolbar: { enabled: false },
});
