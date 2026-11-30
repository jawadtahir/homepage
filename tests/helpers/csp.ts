// The site's Content-Security-Policy is set by nginx (nginx.conf), which `astro preview` does not
// run. These helpers add the same header to every response from the site, so a test sees what
// production visitors' browsers would block, and record each violation the browser reports.
import { readFileSync } from "node:fs";
import type { Page } from "@playwright/test";

/** The policy as nginx sends it: the first Content-Security-Policy header in nginx.conf. */
export const SITE_CSP = /add_header Content-Security-Policy "([^"]+)"/.exec(readFileSync("nginx.conf", "utf8"))![1];

/** Serve the page under the site's CSP; violations collect in `window.__cspViolations`. */
export async function withSiteCsp(page: Page, baseURL: string): Promise<void> {
  await page.addInitScript(() => {
    (window as unknown as { __cspViolations: string[] }).__cspViolations = [];
    document.addEventListener("securitypolicyviolation", (event) => {
      (window as unknown as { __cspViolations: string[] }).__cspViolations.push(`${event.violatedDirective}: ${event.blockedURI || event.sample}`);
    });
  });
  await page.route(`${baseURL}/**`, async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, headers: { ...response.headers(), "content-security-policy": SITE_CSP } });
  });
}

/** The violations the page has reported so far. */
export const cspViolations = (page: Page) => page.evaluate(() => (window as unknown as { __cspViolations: string[] }).__cspViolations);
