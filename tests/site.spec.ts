import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

const PAGES = ["/", "/impressum/", "/datenschutz/"];
const WIDTHS = [375, 768, 1280];

// --- every page --------------------------------------------------------------------

for (const path of PAGES) {
  test(`${path} loads, in English, with a title`, async ({ page }) => {
    const response = await page.goto(path);
    expect(response?.status()).toBe(200);
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page).toHaveTitle(/Jawad Tahir/);
  });

  test(`${path} has no accessibility violations (WCAG 2.1 AA)`, async ({ page }) => {
    await page.goto(path);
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
      await page.setViewportSize({ width, height: 900 });
      await page.goto(path);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow).toBeLessThanOrEqual(0);
      await page.screenshot({ path: info.outputPath(`${width}.png`), fullPage: true });
    });
  }

  test(`${path} has no accessibility violations in dark mode`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto(path);
    const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    expect(results.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
  });

  for (const width of WIDTHS) {
    test(`${path} fits a ${width}px screen in dark mode`, async ({ page }, info) => {
      await page.emulateMedia({ colorScheme: "dark" });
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

test("the hero has the headline, the lead and the three actions", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Distributed systems, made reliable.");
  await expect(page.getByText("an engineer and researcher in Munich")).toBeVisible();
  await expect(page.getByRole("link", { name: "View CV" })).toHaveAttribute("href", "https://airel.jawadtahir.de/p/jawad/profile");
  await expect(page.getByRole("link", { name: "Check my fit for your job" })).toHaveAttribute("href", "https://airel.jawadtahir.de/p/jawad/match");
  await expect(page.getByRole("link", { name: "Get in touch" })).toHaveAttribute("href", "#contact");
});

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

test("the portrait is shown at a fixed size, with alt text that adds to the name", async ({ page }) => {
  await page.goto("/");
  const portrait = page.getByTestId("portrait");
  await expect(portrait).toHaveJSProperty("tagName", "IMG");
  // Width and height up front, so the page does not jump when the image arrives.
  await expect(portrait).toHaveAttribute("width", "200");
  await expect(portrait).toHaveAttribute("height", "200");
  await expect.poll(() => portrait.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth)).toBeGreaterThan(0);
  expect(await portrait.boundingBox()).toMatchObject({ width: 200, height: 200 });

  const alt = (await portrait.getAttribute("alt")) ?? "";
  const h1 = await page.getByRole("heading", { level: 1 }).textContent();
  expect(alt).toContain("Jawad Tahir");
  // More than "Portrait of <name>": the name is already in the lead next to it.
  expect(alt).not.toMatch(/^(portrait|photo|picture|image)?( of)? ?(Dr\. )?Jawad Tahir\.?$/i);
  expect(alt).not.toBe(h1);
});

test("on a phone, the portrait is smaller and above the headline", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto("/");
  const portrait = await page.getByTestId("portrait").boundingBox();
  const h1 = await page.getByRole("heading", { level: 1 }).boundingBox();
  expect(portrait).toMatchObject({ width: 120, height: 120 });
  expect(portrait!.y + portrait!.height).toBeLessThanOrEqual(h1!.y);
});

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

test("the four headline numbers are shown", async ({ page }) => {
  await page.goto("/");
  const stats = page.getByTestId("stat");
  await expect(stats).toHaveCount(4);
  await expect(stats.first()).toContainText("10+");
  await expect(stats.last()).toContainText("Computer Science, TUM");
});

test("experience is a timeline, newest first", async ({ page }) => {
  await page.goto("/");
  const roles = page.getByTestId("role");
  await expect(roles).toHaveCount(4);
  await expect(roles.nth(0)).toContainText("Scientific Researcher");
  await expect(roles.nth(0)).toContainText("Technical University of Munich");
  await expect(roles.nth(3)).toContainText("NETSOL Technologies");
});

test("projects are cards with links and technology tags", async ({ page }) => {
  await page.goto("/");
  const cards = page.getByTestId("project");
  await expect(cards).toHaveCount(4);
  await expect(cards.first().getByRole("link", { name: "PGVal" })).toHaveAttribute("href", "https://github.com/jawadtahir/DSPF-BM");
  await expect(cards.first().getByTestId("tag")).toHaveText(["flink", "storm", "kafka-streams", "terraform"]);
});

test("publications are listed newest first, each linked", async ({ page }) => {
  await page.goto("/");
  const pubs = page.getByTestId("publication");
  await expect(pubs).toHaveCount(10);
  await expect(pubs.first()).toContainText("Resilient Stream Processing");
  await expect(pubs.nth(2).getByRole("link")).toHaveAttribute("href", "https://www.vldb.org/pvldb/vol18/p585-tahir.pdf");
  await expect(pubs.last()).toContainText("2021");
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
  await expect(page.getByRole("link", { name: "Email me" })).toHaveAttribute("href", "mailto:ranajawadtahir@gmail.com");
});

// --- search engines, link previews and icons ------------------------------------------

const SITE = "https://jawadtahir.de";

for (const path of PAGES) {
  test(`${path} has a canonical URL and a link preview with the portrait`, async ({ page, request }) => {
    await page.goto(path);
    await expect(page.locator("link[rel=canonical]")).toHaveAttribute("href", `${SITE}${path}`);
    await expect(page.locator('meta[property="og:url"]')).toHaveAttribute("content", `${SITE}${path}`);
    await expect(page.locator('meta[property="og:site_name"]')).toHaveAttribute("content", "Jawad Tahir");
    await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute("content", "summary");
    const image = await page.locator('meta[property="og:image"]').getAttribute("content");
    expect(image).toMatch(new RegExp(`^${SITE}/_astro/[^/]+\\.jpg$`));
    expect((await request.get(new URL(image!).pathname)).status()).toBe(200);
    await expect(page.locator('meta[property="og:image:width"]')).toHaveAttribute("content", "400");
    await expect(page.locator('meta[property="og:image:height"]')).toHaveAttribute("content", "400");
    await expect(page.locator('meta[property="og:image:alt"]')).toHaveAttribute("content", /Jawad Tahir/);
  });
}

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
  for (const name of ["Work", "Projects", "Publications", "Contact"]) {
    await expect(nav.getByRole("link", { name, exact: true })).toBeVisible();
  }
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test("nginx keeps no access log (visitor IPs are not stored by the site)", async () => {
  const { readFileSync } = await import("node:fs");
  const conf = readFileSync("nginx.conf", "utf8");
  // Server-wide, not only for /healthz: the server block's own access_log line.
  expect(conf).toMatch(/server \{[^}]*?\n    access_log off;/s);
});
