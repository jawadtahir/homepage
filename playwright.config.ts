import { defineConfig } from "@playwright/test";

// The site is built against a fixed blog feed (tests/fixtures/feed.xml), so the
// tests never depend on the live blog, then served by `astro preview` on its own
// port (4321 is Astro's default and often taken by a dev or preview server).
const PORT = 4329;
const feed = `file://${process.cwd()}/tests/fixtures/feed.xml`;

export default defineConfig({
  testDir: "tests",
  fullyParallel: true,
  reporter: [["list"]],
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    // Locally: PW_CHANNEL=chrome uses the installed Chrome; CI uses Playwright's own browser.
    channel: process.env.PW_CHANNEL || undefined,
  },
  webServer: {
    // `exec` so that stopping the server stops astro itself, not a wrapper shell.
    // --ignore-lock keeps preview in the foreground and independent of any other
    // preview server (Astro 7 otherwise reuses or backgrounds one, e.g. under an AI agent).
    command: `BLOG_FEED_URL=${feed} node_modules/.bin/astro build && exec node_modules/.bin/astro preview --host 127.0.0.1 --port ${PORT} --ignore-lock`,
    url: `http://127.0.0.1:${PORT}`,
    timeout: 120_000,
    reuseExistingServer: false,
  },
});
