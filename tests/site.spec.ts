import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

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

test("without a photo, the portrait shows the initials", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("portrait")).toHaveText("JT");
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
}
