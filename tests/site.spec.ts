import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

const PAGES = ["/", "/impressum/", "/datenschutz/"];
const WIDTHS = [320, 375, 768, 1280];

/** Open a page and scroll to its end, so every scroll-played figure shows its finished picture. */
async function settledPage(page: Page, path: string) {
  await page.goto(path);
  await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: "instant" }));
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  // Settled: no transition still running (the beat cards read so far fade out after the jump).
  await page.waitForFunction(() => document.getAnimations().every((a) => !(a instanceof CSSTransition) || a.playState !== "running"));
}

// --- every page --------------------------------------------------------------------

for (const path of PAGES) {
  test(`${path} loads, in English, with a title`, async ({ page }) => {
    const response = await page.goto(path);
    expect(response?.status()).toBe(200);
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page).toHaveTitle(/Jawad Tahir/);
  });

  test(`${path} has no accessibility violations (WCAG 2.1 AA)`, async ({ page }) => {
    // Check the settled page: the section fades are off with reduced motion, and the figures
    // (which play for everyone) are scrolled past, so they show their finished picture.
    await page.emulateMedia({ reducedMotion: "reduce" });
    await settledPage(page, path);
    const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    expect(results.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
  });

  test(`${path} loads nothing from other sites`, async ({ page, baseURL }) => {
    const external: string[] = [];
    page.on("request", (request) => {
      if (!request.url().startsWith(baseURL!)) external.push(request.url());
    });
    await page.goto(path, { waitUntil: "networkidle" });
    expect(external).toEqual([]);
  });

  for (const width of WIDTHS) {
    test(`${path} fits a ${width}px screen without sideways scrolling`, async ({ page }, info) => {
      // A full-page screenshot does not scroll, so show the finished page, not the scroll reveal's start.
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.setViewportSize({ width, height: 900 });
      await page.goto(path);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow).toBeLessThanOrEqual(0);
      await page.screenshot({ path: info.outputPath(`${width}.png`), fullPage: true });
    });
  }

  test(`${path} has no accessibility violations in dark mode`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
    await settledPage(page, path); // as above
    const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    expect(results.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
  });

  for (const width of WIDTHS) {
    test(`${path} fits a ${width}px screen in dark mode`, async ({ page }, info) => {
      await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
      await page.setViewportSize({ width, height: 900 });
      await page.goto(path);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow).toBeLessThanOrEqual(0);
      await page.screenshot({ path: info.outputPath(`dark-${width}.png`), fullPage: true });
    });
  }

  test(`${path} uses the self-hosted serif and mono fonts`, async ({ page, baseURL }) => {
    const fonts: { url: string; bytes: Promise<number> }[] = [];
    page.on("response", (response) => {
      if (response.url().endsWith(".woff2")) fonts.push({ url: response.url(), bytes: response.body().then((b) => b.length) });
    });
    await page.goto(path, { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready);
    expect(await page.evaluate(() => getComputedStyle(document.body).fontFamily)).toContain("Source Serif 4");
    expect(fonts.length).toBeGreaterThan(0);
    for (const font of fonts) expect(new URL(font.url).origin).toBe(new URL(baseURL!).origin);
    const total = (await Promise.all(fonts.map((font) => font.bytes))).reduce((a, b) => a + b, 0);
    expect(total).toBeLessThan(150_000);
  });

  test(`${path} switches its colours with the system setting`, async ({ page }) => {
    const background = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto(path);
    expect(await background()).toBe("rgb(244, 241, 234)");
    await page.emulateMedia({ colorScheme: "dark" });
    expect(await background()).not.toBe("rgb(244, 241, 234)");
  });

  test(`${path} keeps its text off the screen edges on a phone`, async ({ page }) => {
    // The settled layout: with reduced motion the journey's chapters do not slide in, so none is
    // measured mid-slide.
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 375, height: 800 });
    await page.goto(path);
    const boxes = await page.locator("main :is(h1, h2, p, address)").evaluateAll((elements) =>
      elements.map((element) => element.getBoundingClientRect()).map(({ left, right }) => ({ left, right })),
    );
    for (const box of boxes) {
      expect(box.left).toBeGreaterThanOrEqual(16);
      expect(box.right).toBeLessThanOrEqual(375 - 16);
    }
  });

  test(`${path} marks the German words as German, so screen readers pronounce them right`, async ({ page }) => {
    await page.goto(path);
    const footer = page.getByRole("contentinfo");
    await expect(footer.getByRole("link", { name: "Impressum" })).toHaveAttribute("lang", "de");
    await expect(footer.getByRole("link", { name: "Datenschutz" })).toHaveAttribute("lang", "de");
    const h1 = page.getByRole("heading", { level: 1 });
    if (path === "/impressum/") await expect(h1.locator('[lang="de"]')).toHaveText("Impressum");
    if (path === "/datenschutz/") await expect(h1.locator('[lang="de"]')).toHaveText("Datenschutzerklärung");
  });

  test(`${path} links to the legal notice and the privacy policy`, async ({ page }) => {
    await page.goto(path);
    const footer = page.getByRole("contentinfo");
    await expect(footer.getByRole("link", { name: "Impressum" })).toHaveAttribute("href", "/impressum/");
    await expect(footer.getByRole("link", { name: "Datenschutz" })).toHaveAttribute("href", "/datenschutz/");
  });
}

// --- the homepage ---------------------------------------------------------------------

/** Every file a <picture> can load: its <source> and <img> srcset candidates and the img src. */
async function portraitUrls(page: Page): Promise<string[]> {
  const picture = page.locator("picture:has([data-testid=portrait])");
  const srcsets = await picture.locator("source, img").evaluateAll((elements) =>
    elements.flatMap((element) => [element.getAttribute("srcset") ?? "", element.getAttribute("src") ?? ""]),
  );
  const urls = srcsets.flatMap((srcset) => srcset.split(",")).map((candidate) => candidate.trim().split(/\s+/)[0]);
  return [...new Set(urls.filter(Boolean))];
}

/**
 * Metadata blocks (EXIF, XMP, ICC profiles, comments) left in a JPEG, WebP or AVIF
 * file, e.g. ["JPEG APP1"]. Empty when the file is clean.
 */
function metadataBlocks(bytes: Buffer): string[] {
  const found: string[] = [];
  if (bytes[0] === 0xff && bytes[1] === 0xd8) {
    // JPEG: walk the segments up to the image data. APP0 (JFIF) is fine; APP1 to
    // APP15 hold EXIF, XMP, ICC and vendor data, 0xFE holds comments.
    for (let i = 2; i + 4 <= bytes.length && bytes[i] === 0xff; i += 2 + bytes.readUInt16BE(i + 2)) {
      const marker = bytes[i + 1];
      if (marker === 0xda) break;
      if (marker === 0xfe || (marker >= 0xe1 && marker <= 0xef)) found.push(`JPEG ${marker === 0xfe ? "COM" : `APP${marker - 0xe0}`}`);
    }
  } else if (bytes.toString("latin1", 0, 4) === "RIFF") {
    // WebP: a list of chunks; metadata lives in EXIF, XMP and ICCP chunks.
    for (let i = 12; i + 8 <= bytes.length; ) {
      const id = bytes.toString("latin1", i, i + 4);
      const size = bytes.readUInt32LE(i + 4);
      if (["EXIF", "XMP ", "ICCP"].includes(id)) found.push(`WebP ${id}`);
      i += 8 + size + (size % 2);
    }
  }
  // Any format (AVIF stores metadata as items named Exif and XMP packets).
  const text = bytes.toString("latin1");
  for (const marker of ["Exif", "xmpmeta", "Picasa", "colrprof", "colrrICC"]) {
    if (text.includes(marker)) found.push(marker);
  }
  return found;
}

test("the portrait comes from this site, as AVIF and WebP with a JPEG fallback", async ({ page, baseURL }) => {
  await page.goto("/");
  const types = await page.locator("picture:has([data-testid=portrait]) source").evaluateAll((sources) =>
    sources.map((source) => source.getAttribute("type")),
  );
  expect(types).toEqual(["image/avif", "image/webp"]);
  await expect(page.getByTestId("portrait")).toHaveAttribute("src", /\.jpe?g$/);
  const urls = await portraitUrls(page);
  expect(urls.length).toBeGreaterThanOrEqual(6); // 1x and 2x of each format
  for (const url of urls) expect(new URL(url, baseURL).origin).toBe(new URL(baseURL!).origin);
});

test("the served portrait files are small and carry no EXIF, GPS or other metadata", async ({ page, request }) => {
  await page.goto("/");
  const urls = await portraitUrls(page);
  expect(urls).not.toEqual([]);
  for (const url of urls) {
    const response = await request.get(url);
    expect(response.status(), url).toBe(200);
    const bytes = await response.body();
    expect(bytes.length, url).toBeLessThan(40_000);
    expect(metadataBlocks(bytes), url).toEqual([]);
  }
});

test("the original photo is not published", async ({ request }) => {
  expect((await request.get("/portrait.jpg")).status()).toBe(404);
});

test("the \"more\" links are named without the decorative arrow", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("link", { name: "All publications on Google Scholar", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "All posts on the blog", exact: true })).toBeVisible();
});

test("the three newest blog posts come from the feed", async ({ page }) => {
  await page.goto("/");
  const posts = page.getByTestId("post");
  await expect(posts).toHaveCount(3);
  await expect(posts.getByRole("link")).toHaveText(["Third post", "Second post & more", "First post"]);
  await expect(posts.first().getByRole("link")).toHaveAttribute("href", "https://jawadtahir.de/third/");
});

test("the email address is assembled in the browser, not written into the page", async ({ page, request }) => {
  const html = await (await request.get("/")).text();
  expect(html).not.toContain("ranajawadtahir@gmail.com");
  await page.goto("/");
  // In the hero and in Contact.
  const links = page.getByRole("link", { name: "Email me" });
  await expect(links).toHaveCount(2);
  for (const link of await links.all()) await expect(link).toHaveAttribute("href", "mailto:ranajawadtahir@gmail.com");
});

// --- search engines, link previews and icons ------------------------------------------

const SITE = "https://jawadtahir.de";

for (const path of PAGES) {
  test(`${path} has a canonical URL and a 1200×630 link-preview card`, async ({ page, request }) => {
    await page.goto(path);
    await expect(page.locator("link[rel=canonical]")).toHaveAttribute("href", `${SITE}${path}`);
    await expect(page.locator('meta[property="og:url"]')).toHaveAttribute("content", `${SITE}${path}`);
    await expect(page.locator('meta[property="og:site_name"]')).toHaveAttribute("content", "Jawad Tahir");
    await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute("content", "summary_large_image");
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute("content", `${SITE}/og.png`);
    await expect(page.locator('meta[property="og:image:width"]')).toHaveAttribute("content", "1200");
    await expect(page.locator('meta[property="og:image:height"]')).toHaveAttribute("content", "630");
    await expect(page.locator('meta[property="og:image:alt"]')).toHaveAttribute("content", /Jawad Tahir/);
    const card = await request.get("/og.png");
    expect(card.status()).toBe(200);
    expect(card.headers()["content-type"]).toMatch(/^image\/png/);
    const bytes = await card.body();
    // The PNG header's IHDR chunk holds width and height at bytes 16–23.
    expect([bytes.readUInt32BE(16), bytes.readUInt32BE(20)]).toEqual([1200, 630]);
  });
}

test("the homepage describes itself with the site description", async ({ page }) => {
  const { parse } = await import("yaml");
  const { readFileSync } = await import("node:fs");
  const { description } = parse(readFileSync("src/data/site.yaml", "utf8")) as { description: string };
  await page.goto("/");
  await expect(page.locator('meta[property="og:description"]')).toHaveAttribute("content", description);
  await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", description);
  expect(description).toBe(
    "Dr. Jawad Tahir: I study failure in distributed systems, and build AI stacks that survive it, from the GPU to the answer.",
  );
});

test("robots.txt allows crawling and points to the sitemap", async ({ request }) => {
  const response = await request.get("/robots.txt");
  expect(response.status()).toBe(200);
  const robots = await response.text();
  expect(robots).toContain("User-agent: *");
  expect(robots).not.toMatch(/^Disallow: \/\s*$/m);
  expect(robots).toContain(`Sitemap: ${SITE}/sitemap.xml`);
});

test("the sitemap lists every page by its canonical URL", async ({ request }) => {
  const response = await request.get("/sitemap.xml");
  expect(response.status()).toBe(200);
  const xml = await response.text();
  expect(xml).toMatch(/^<\?xml /);
  const locations = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
  expect(locations.sort()).toEqual(PAGES.map((path) => `${SITE}${path}`).sort());
});

test("the not-found page answers 404 and is kept out of search results", async ({ page }) => {
  const response = await page.goto("/no-such-page/");
  expect(response?.status()).toBe(404);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex");
  await expect(page.locator("link[rel=canonical]")).toHaveCount(0);
});

test("browsers, feed readers and phones find an icon", async ({ page, request }) => {
  for (const [url, type] of [
    ["/favicon.ico", /^image\/(x-icon|vnd\.microsoft\.icon)/],
    ["/favicon.svg", /^image\/svg\+xml/],
    ["/apple-touch-icon.png", /^image\/png/],
  ] as const) {
    const response = await request.get(url);
    expect(response.status(), url).toBe(200);
    expect(response.headers()["content-type"], url).toMatch(type);
  }
  await page.goto("/");
  await expect(page.locator('link[rel=icon][type="image/svg+xml"]')).toHaveAttribute("href", "/favicon.svg");
  await expect(page.locator("link[rel=apple-touch-icon]")).toHaveAttribute("href", "/apple-touch-icon.png");
});

// --- legal pages ----------------------------------------------------------------------

test("the legal notice names the operator and an address", async ({ page }) => {
  await page.goto("/impressum/");
  for (const text of ["Dr. Jawad Tahir", "Dachauer Str. 161", "80636 München", "Germany"]) {
    await expect(page.getByText(text, { exact: false }).first()).toBeVisible();
  }
  await expect(page.getByRole("link", { name: /ranajawadtahir/ })).toHaveAttribute("href", "mailto:ranajawadtahir@gmail.com");
});

test("the privacy policy covers server logs, cookies and the blog feed", async ({ page }) => {
  await page.goto("/datenschutz/");
  await expect(page.getByRole("heading", { name: /Server logs/ })).toBeVisible();
  await expect(page.getByText(/no cookies/i)).toBeVisible();
  await expect(page.getByText(/blog/i).first()).toBeVisible();
});

// --- works under a strict Content-Security-Policy (script-src 'self') -------------------

for (const path of PAGES) {
  test(`${path} has no inline scripts that a strict CSP would block`, async ({ request }) => {
    const html = await (await request.get(path)).text();
    const inline = [...html.matchAll(/<script(?![^>]*\bsrc=)([^>]*)>/g)]
      .map((match) => match[1])
      .filter((attributes) => !/type="application\/ld\+json"/.test(attributes));
    expect(inline).toEqual([]);
  });

  // style-src 'self' also blocks <style> elements and style="" attributes (Astro adds
  // them for instance for responsive images with `layout`, or with inlineStylesheets).
  test(`${path} has no inline styles that a strict CSP would block`, async ({ request }) => {
    const html = await (await request.get(path)).text();
    expect(html.match(/<style[\s>]|\sstyle=/g) ?? []).toEqual([]);
  });
}

// --- phones and privacy ------------------------------------------------------------------

test("on a 375px phone the header still links to every section", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: "Main" });
  const sections = { Stack: "#stack", Journey: "#journey", Publications: "#publications", Blog: "#writing", "Get in touch": "#contact" };
  for (const [name, href] of Object.entries(sections)) {
    await expect(nav.getByRole("link", { name, exact: true })).toHaveAttribute("href", href);
    await expect(nav.getByRole("link", { name, exact: true })).toBeVisible();
  }
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test("the homepage title names Jawad and the work, with nothing missing", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle("Dr. Jawad Tahir — I study failure in distributed systems, and build AI stacks that survive it");
});

test("sections appear in the agreed order", async ({ page }) => {
  await page.goto("/");
  const ids = await page.locator("main section[id]").evaluateAll((els) => els.map((el) => el.id));
  expect(ids).toEqual(["stack", "journey", "publications", "writing", "contact"]);
});

test("structured data names the schools", async ({ page }) => {
  await page.goto("/");
  const person = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent())!);
  expect(person.jobTitle).toBe("AI and distributed-systems engineer");
  const schools = person.alumniOf.map((school: { "@type": string; name: string }) => school.name);
  expect(schools).toEqual(["Technical University of Munich", "Lahore University of Management Sciences", "University of Engineering and Technology, Lahore"]);
  for (const school of person.alumniOf) expect(school["@type"]).toBe("EducationalOrganization");
  expect(person.knowsAbout).toContain("Kubernetes");
});

test("nginx keeps no access log (visitor IPs are not stored by the site)", async () => {
  const { readFileSync } = await import("node:fs");
  const conf = readFileSync("nginx.conf", "utf8");
  // Server-wide, not only for /healthz: the server block's own access_log line.
  expect(conf).toMatch(/server \{[^}]*?\n    access_log off;/s);
});

// --- links ---------------------------------------------------------------------------------

test("every link to another site opens a new tab; in-page links stay", async ({ page }) => {
  await page.goto("/");
  const external = await page.locator('a[href^="http"]').evaluateAll((links) =>
    links.map((a) => ({ href: a.getAttribute("href"), target: a.getAttribute("target"), rel: a.getAttribute("rel") ?? "" })),
  );
  expect(external.length).toBeGreaterThan(5);
  for (const link of external) {
    expect(link.target, link.href!).toBe("_blank");
    expect(link.rel, link.href!).toContain("noopener");
  }
  const local = await page.locator('a[href^="#"], a[href^="/"]').evaluateAll((links) => links.map((a) => a.getAttribute("target")));
  expect(local.length).toBeGreaterThan(5);
  for (const target of local) expect(target).toBeNull();
});

test("clicking an in-page link stays on the page", async ({ page, context }) => {
  await page.goto("/");
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Journey", exact: true }).click();
  await expect(page).toHaveURL(/#journey$/);
  expect(context.pages()).toHaveLength(1);
});

test("links in the page body are underlined", async ({ page }) => {
  await page.goto("/");
  // Navigation (the stack's layer gauge) is not running text, like the header's nav.
  const plain = await page.locator("main a:not(.btn):not(nav a)").evaluateAll((links) =>
    links.filter((a) => !getComputedStyle(a).textDecorationLine.includes("underline")).map((a) => a.textContent?.trim()),
  );
  expect(plain).toEqual([]);
});

test("external links show an arrow that is not part of their name", async ({ page }) => {
  await page.goto("/");
  const github = page.locator("#contact").getByRole("link", { name: "GitHub", exact: true });
  expect(await github.evaluate((a) => getComputedStyle(a, "::after").content)).toContain("↗");
});

test("the blog lives at blog.jawadtahir.de", async ({ page }) => {
  const { readFileSync } = await import("node:fs");
  await page.goto("/");
  await expect(page.getByRole("link", { name: "All posts on the blog" })).toHaveAttribute("href", "https://blog.jawadtahir.de/");
  expect(readFileSync("src/lib/feed.ts", "utf8")).toContain('"https://blog.jawadtahir.de/rss/"');
  await page.goto("/404.html");
  await expect(page.getByRole("link", { name: "blog.jawadtahir.de" })).toHaveAttribute("href", "https://blog.jawadtahir.de/");
});

test("the image builds for both processor types and reads the blog's feed", async () => {
  const { readFileSync } = await import("node:fs");
  const dockerfile = readFileSync("Dockerfile", "utf8");
  // Node runs on the builder's own platform; only the final nginx stage is per-platform.
  expect(dockerfile).toContain("FROM --platform=$BUILDPLATFORM node:26-alpine AS deps");
  expect(dockerfile).toContain("ARG BLOG_FEED_URL=https://blog.jawadtahir.de/rss/");
  const workflow = readFileSync(".github/workflows/deploy.yml", "utf8");
  expect(workflow).toContain("packages: write");
  expect(workflow).toContain("GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}");
});

test("screen readers hear that a link opens a new tab", async ({ page }) => {
  await page.goto("/");
  const external = page.locator('a[target="_blank"]');
  expect(await external.count()).toBeGreaterThan(5);
  const undescribed = await external.evaluateAll((links) => links.filter((a) => a.getAttribute("aria-describedby") !== "new-tab").length);
  expect(undescribed).toBe(0);
  await expect(page.locator("#contact").getByRole("link", { name: "GitHub", exact: true })).toHaveAccessibleDescription("opens in a new tab");
});
