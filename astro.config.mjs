import { defineConfig } from "astro/config";

// A fully static site: `astro build` writes plain files to dist/, served by nginx.
export default defineConfig({
  site: "https://jawadtahir.de",
  trailingSlash: "always",
  build: { format: "directory", inlineStylesheets: "never" },
  compressHTML: true,
  // Never inline scripts: the site is served with a Content-Security-Policy of
  // script-src 'self', which would block them.
  vite: { build: { assetsInlineLimit: 0 } },
});
