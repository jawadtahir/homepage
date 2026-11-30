// The scroll-played figures (Fig. 1 in §1, Fig. 2 in §2): each plays as its story scrolls past,
// ends on its final frame, and keeps its dots flowing, for every visitor.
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

test("Fig. 1 plays even for visitors who ask for reduced motion", async ({ page }) => {
  // Jawad's call: the figures are the story, so they move for everyone.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await scrollToStory(page, "airel", "before");
  expect(await opacity(page, "#now .s-out")).toBeLessThan(0.5);
  await scrollToStory(page, "airel", "after");
  expect(await opacity(page, "#now .s-out")).toBe(1);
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

test("Fig. 2 takes a node down even for visitors who ask for reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await scrollToStory(page, "cluster", "middle");
  expect(await opacity(page, "#platform .s-down")).toBeGreaterThan(0.5);
});

test("cloud B's packets stop while it is down", async ({ page }) => {
  await page.goto("/");
  await scrollToStory(page, "cluster", "middle");
  expect(await opacity(page, "#platform .s-flowB")).toBe(0);
  await scrollToStory(page, "cluster", "after");
  expect(await opacity(page, "#platform .s-flowB")).toBe(1);
});

for (const motion of ["no-preference", "reduce"] as const) {
  test(`the figures keep moving without scrolling (${motion} motion)`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: motion });
    await page.goto("/");
    for (const [name, id] of [["airel", "#now"], ["cluster", "#platform"]] as const) {
      await scrollToStory(page, name, "after");
      const positions = () =>
        page.locator(`${id} .fig-flow`).evaluateAll((dots) => dots.map((dot) => `${getComputedStyle(dot).cx},${getComputedStyle(dot).cy}`));
      const first = await positions();
      expect(first.length, name).toBeGreaterThanOrEqual(3);
      await page.waitForTimeout(400);
      const moved = (await positions()).filter((position, i) => position !== first[i]);
      expect(moved.length, name).toBeGreaterThanOrEqual(3);
    }
  });
}

test("a figure opened mid-page is not blank", async ({ page }) => {
  for (const [hash, steps] of [["#now", [".s-job"]], ["#platform", [".s-cpB", ".s-ha"]]] as const) {
    await page.goto(`/${hash}`); // the page smooth-scrolls there, hence the polling below
    for (const step of steps) {
      const element = page.locator(`${hash} ${step}`);
      // The step really is animated, so this checks the frame for this scroll position…
      expect(await element.evaluate((el) => el.getAnimations().length), step).toBeGreaterThan(0);
      // …and once the scroll settles, that frame shows the start of the story, not a faint first frame.
      await expect.poll(() => opacity(page, `${hash} ${step}`), { message: step, timeout: 3000 }).toBe(1);
    }
  }
});

for (const [width, height] of [[667, 375], [700, 500]] as const) {
  test(`on a short ${width}×${height} screen the story text can still be read`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    for (const name of ["airel", "cluster"] as const) {
      await scrollToStory(page, name, "middle");
      // Some feature label is on screen and not covered by the figure.
      const readable = await page.getByTestId(`story-${name}`).getByTestId("feature-label").evaluateAll((labels) =>
        labels.some((label) => {
          const box = label.getBoundingClientRect();
          const [x, y] = [box.left + box.width / 2, box.top + box.height / 2];
          return y > 0 && y < window.innerHeight && label.contains(document.elementFromPoint(x, y));
        }),
      );
      expect(readable, name).toBe(true);
    }
  });
}

for (const [width, height] of [[1280, 800], [1920, 1080]] as const) {
  test(`on a ${width}×${height} screen each story plays on while its figure is pinned and ends as it unpins`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    for (const [name, step] of [["airel", ".s-out"], ["cluster", ".s-cpB"]] as const) {
      const story = page.getByTestId(`story-${name}`);
      const progressWhen = async (where: "pins" | "unpins") => {
        await story.evaluate((el, where) => {
          const box = el.getBoundingClientRect();
          const figure = el.querySelector("figure")!.getBoundingClientRect().height;
          // The figure is sticky 24px from the top: it pins when the story's top reaches 24px
          // and unpins when the story's bottom reaches 24px + its height.
          const top = where === "pins" ? 24 : 24 + figure - box.height;
          window.scrollTo({ top: box.top + window.scrollY - top, behavior: "instant" });
        }, where);
        await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
        return story.locator(step).first().evaluate((el) => Number(el.getAnimations()[0].effect!.getComputedTiming().progress ?? 0));
      };
      expect(await progressWhen("pins"), `${name} when it pins`).toBeLessThan(0.75);
      expect(await progressWhen("unpins"), `${name} when it unpins`).toBe(1);
    }
  });
}
