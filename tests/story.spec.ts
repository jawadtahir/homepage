// The scroll-played figures (Fig. 1 in §1, Fig. 2 in §2): each plays as its story scrolls past,
// ends on its final frame, and shows that final frame at once with reduced motion.
import { expect, type Page, test } from "@playwright/test";

type At = "before" | "middle" | "after";

/** Scroll so a story is just below the screen, centred on it, or scrolled past; then let it paint. */
async function scrollToStory(page: Page, name: "airel" | "cluster", at: At) {
  await page.getByTestId(`story-${name}`).evaluate((el, at) => {
    const box = el.getBoundingClientRect();
    const top = box.top + window.scrollY;
    const y = {
      before: top - window.innerHeight,
      middle: top + box.height / 2 - window.innerHeight / 2,
      after: top + box.height - 100,
    }[at];
    window.scrollTo({ top: y, behavior: "instant" });
  }, at);
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
}

const opacity = (page: Page, selector: string) =>
  page.locator(selector).first().evaluate((el) => Number(getComputedStyle(el).opacity));

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.setViewportSize({ width: 1280, height: 800 });
});

test("Fig. 1 starts faint and plays as you scroll", async ({ page }) => {
  await page.goto("/");
  await scrollToStory(page, "airel", "before");
  expect(await opacity(page, "#now .s-out")).toBeLessThan(0.5);
  await scrollToStory(page, "airel", "middle");
  expect(await opacity(page, "#now .s-ollama")).toBeGreaterThan(await opacity(page, "#now .s-out"));
});

test("Fig. 1 ends on its final frame once scrolled past", async ({ page }) => {
  await page.goto("/");
  await scrollToStory(page, "airel", "after");
  expect(await opacity(page, "#now .s-out")).toBe(1);
  expect(await page.locator("#now .s-strike").evaluate((el) => getComputedStyle(el).strokeDashoffset)).toBe("0px");
});

test("Fig. 1 shows the final frame with reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await scrollToStory(page, "airel", "before");
  expect(await opacity(page, "#now .s-out")).toBe(1);
  const dots = await page.locator("#now .fig-dot").evaluateAll((els) => els.map((el) => Number(getComputedStyle(el).opacity)));
  expect(dots.length).toBeGreaterThan(0);
  for (const dot of dots) expect(dot).toBe(0);
});

test("at 320px the story text is not hidden under the figure", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/");
  await scrollToStory(page, "airel", "middle");
  const figure = await page.locator("#now figure").boundingBox();
  expect(figure!.height).toBeLessThan(640 * 0.6);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});

test("Fig. 2 takes a node down mid-story and ends with all three up", async ({ page }) => {
  await page.goto("/");
  await scrollToStory(page, "cluster", "middle");
  expect(await opacity(page, "#platform .s-down")).toBeGreaterThan(0.5);
  expect(await opacity(page, "#platform .s-cpB")).toBeLessThan(0.6);
  await scrollToStory(page, "cluster", "after");
  expect(await opacity(page, "#platform .s-down")).toBe(0);
  expect(await opacity(page, "#platform .s-cpB")).toBe(1);
});

test("Fig. 2 shows all three nodes up with reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await scrollToStory(page, "cluster", "middle");
  expect(await opacity(page, "#platform .s-down")).toBe(0);
  expect(await opacity(page, "#platform .s-cpB")).toBe(1);
});

test("a figure opened mid-page is not blank", async ({ page }) => {
  await page.goto("/#platform");
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  for (const selector of [".s-cpA", ".s-cpC", ".s-workers"]) expect(await opacity(page, `#platform ${selector}`)).toBeGreaterThan(0.2);
});
