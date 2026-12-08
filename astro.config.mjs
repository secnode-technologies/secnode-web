// @ts-check
import process from "node:process";
import { defineConfig } from "astro/config";

import tailwindcss from "@tailwindcss/vite";
import icon from "astro-icon";

// Política CSP de diagnóstico para el entorno local.
const localCspReportOnly = [
  "default-src 'self'",
  "script-src 'self' https://challenges.cloudflare.com",
  "script-src-attr 'none'",
  "style-src 'self'",
  "style-src-attr 'none'",
  "img-src 'self'",
  "font-src 'self'",
  "connect-src 'self' http://127.0.0.1:8081",
  "frame-src https://challenges.cloudflare.com",
  "frame-ancestors 'none'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'self'",
  "worker-src 'none'",
  "media-src 'none'",
].join("; ");

export default defineConfig({
  site: "https://secnode.cl",

  output: "static",

  build: {
    inlineStylesheets: "never",
  },

  vite: {
    plugins: [tailwindcss()],

    build: {
      assetsInlineLimit: 0,
    },
  },

  server: {
    headers:
      process.env.SECNODE_CSP_REPORT_ONLY === "1" ||
      process.env.SECNODE_CSP_ENFORCE === "1"
        ? {
            [process.env.SECNODE_CSP_ENFORCE === "1"
              ? "Content-Security-Policy"
              : "Content-Security-Policy-Report-Only"]: localCspReportOnly,
          }
        : {},
  },

  integrations: [icon()],
});
