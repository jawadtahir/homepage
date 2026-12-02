// The stack's motion (src/scripts/motion.ts): a story's figure plays one transition per beat as
// the beat reaches the trigger line (55% of the screen height, 72% on phones), reverses when you
// scroll back, jumps without replaying, and never animates two stories at once. Figures move
// for every visitor, so the tests ask for reduced motion. Hooks: `data-beat-current` and
// `data-animating` on each story, `.is-current` on its beat.
import { readFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import { parse } from "yaml";
import type { Site } from "../src/lib/data";
import { cspViolations, withSiteCsp } from "./helpers/csp";

const site = parse(readFileSync("src/data/site.yaml", "utf8")) as Site;
const IDS = ["product", "ai", "data", "platform", "network", "hardware"];
const STORIES = site.stack.flatMap((layer) => layer.stories.map((story, i) => ({ id: `${layer.id}-${i + 1}`, beats: story.beats.length })));

const frames = (page: Page) => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
const triggerLine = (page: Page) => page.evaluate(() => window.innerHeight * (window.innerWidth <= 720 && window.innerHeight > 500 ? 0.78 : 0.55));

/** The scroll position that puts a beat's top just past the trigger line (or, for 0, the first beat just before it). */
async function beatY(page: Page, story: string, n: number) {
  const line = await triggerLine(page);
  return page.locator(`[data-story="${story}"] .beat[data-beat="${Math.max(n, 1)}"]`).evaluate(
    (el, [line, n]) => el.getBoundingClientRect().top + window.scrollY - line + (n === 0 ? -40 : 4),
    [line, n] as const,
  );
}

/** Scroll a story to beat n (0 = before its first beat) and wait for its transition to finish. */
async function toBeat(page: Page, story: string, n: number) {
  const y = await beatY(page, story, n);
  await page.evaluate((y) => window.scrollTo({ top: y, behavior: "instant" }), y);
  const el = page.locator(`[data-story="${story}"]`);
  await expect(el).toHaveAttribute("data-beat-current", String(n));
  await expect(el).not.toHaveAttribute("data-animating", "true");
  await frames(page);
}

const opacities = (page: Page, selector: string) =>
  page.locator(selector).evaluateAll((els) => els.map((el) => Number(getComputedStyle(el).opacity)));
/** The elements that simply appear at beat n (not tokens, transients or interrupted ones). */
const plain = (story: string, n: number) =>
  `[data-story="${story}"] figure [data-beat="${n}"]:not(.token):not(.transient):not(.interrupted)`;

/** A token's centre and a path's point, both in screen pixels. */
const tokenCentre = (page: Page, story: string, path: string) =>
  page.locator(`[data-story="${story}"] .token[data-path~="${path}"]`).first().evaluate((el) => {
    const box = el.getBoundingClientRect();
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  });
const distanceToPath = (page: Page, id: string, point: { x: number; y: number }) =>
  page.locator(`path[id="${id}"]`).evaluate((path, point) => {
    const p = path as SVGPathElement;
    const m = p.getScreenCTM()!;
    let best = Infinity;
    for (let l = 0, total = p.getTotalLength(); l <= total; l += 0.5) {
      const q = p.getPointAtLength(l).matrixTransform(m);
      best = Math.min(best, Math.hypot(q.x - point.x, q.y - point.y));
    }
    return best;
  }, point);
const pathEnd = (page: Page, id: string, at: "start" | "end") =>
  page.locator(`path[id="${id}"]`).evaluate((path, at) => {
    const p = path as SVGPathElement;
    const q = p.getPointAtLength(at === "end" ? p.getTotalLength() : 0).matrixTransform(p.getScreenCTM()!);
    return { x: q.x, y: q.y };
  }, at);

const flowRunning = (page: Page, story: string) =>
  page.locator(`[data-story="${story}"] .flow-dot`).evaluateAll((dots) => dots.some((d) => d.getAnimations().some((a) => a.playState === "running")));

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1280, height: 800 });
});

test("each beat makes its one change", async ({ page }) => {
  test.setTimeout(240_000);
  await page.goto("/");
  for (const { id, beats } of STORIES) {
    await toBeat(page, id, 0);
    for (const o of await opacities(page, plain(id, 1))) expect(o, `${id} before beat 1`).toBeLessThan(0.1);
    for (let n = 1; n <= beats; n++) {
      await toBeat(page, id, n);
      for (const o of await opacities(page, plain(id, n))) expect(o, `${id} beat ${n}`).toBe(1);
      if (n < beats) for (const o of await opacities(page, plain(id, n + 1))) expect(o, `${id} beat ${n + 1} too early`).toBeLessThan(0.1);
      await expect(page.locator(`[data-story="${id}"] .beat.is-current`)).toHaveCount(1);
      await expect(page.locator(`[data-story="${id}"] .beat.is-current`)).toHaveAttribute("data-beat", String(n));
    }
  }
});

test("transients and interruptions follow their beats", async ({ page }) => {
  await page.goto("/");
  const check = async (story: string, n: number, transient: number, interrupted: number) => {
    await toBeat(page, story, n);
    const [t] = await opacities(page, `[data-story="${story}"] .transient`);
    expect(t > 0.9 ? 1 : t < 0.1 ? 0 : t, `${story} transient at ${n}`).toBe(transient);
    for (const o of await opacities(page, `[data-story="${story}"] .interrupted`)) {
      expect(o > 0.9 ? 1 : o < 0.1 ? 0 : o, `${story} interrupted at ${n}`).toBe(interrupted);
    }
  };
  await check("data-1", 3, 1, 0);
  await check("data-1", 4, 0, 1);
  await check("hardware-1", 4, 1, 0);
  await check("hardware-1", 5, 1, 0);
  await check("hardware-1", 6, 0, 1);
});

test("tokens travel along their paths", async ({ page }) => {
  await page.goto("/");
  await toBeat(page, "product-1", 1);
  const start = await pathEnd(page, "product-1-push", "start");
  const before = await tokenCentre(page, "product-1", "product-1-push");
  expect(Math.hypot(before.x - start.x, before.y - start.y)).toBeLessThan(3);
  await page.evaluate((y) => window.scrollTo({ top: y, behavior: "instant" }), await beatY(page, "product-1", 2));
  for (let i = 0; i < 16; i++) {
    const at = await tokenCentre(page, "product-1", "product-1-push");
    expect(await distanceToPath(page, "product-1-push", at), `sample ${i}`).toBeLessThan(3);
    await page.waitForTimeout(50);
  }
  await expect(page.locator('[data-story="product-1"]')).not.toHaveAttribute("data-animating", "true");
  const end = await pathEnd(page, "product-1-push", "end");
  const after = await tokenCentre(page, "product-1", "product-1-push");
  expect(Math.hypot(after.x - end.x, after.y - end.y)).toBeLessThan(3);
});

test("scrolling back reverses each beat", async ({ page }) => {
  await page.goto("/");
  await toBeat(page, "product-1", 6);
  for (const n of [5, 4, 3]) {
    await toBeat(page, "product-1", n);
    for (const o of await opacities(page, plain("product-1", n + 1))) expect(o, `beat ${n + 1} undone`).toBeLessThan(0.1);
    for (const o of await opacities(page, plain("product-1", n))) expect(o, `beat ${n} kept`).toBe(1);
  }
  // At beat 3 the commit sits in the runner and the image waits at the start of its path.
  const commit = await tokenCentre(page, "product-1", "product-1-job");
  const job = await pathEnd(page, "product-1-job", "end");
  expect(Math.hypot(commit.x - job.x, commit.y - job.y)).toBeLessThan(3);
  const image = await tokenCentre(page, "product-1", "product-1-image");
  const imageStart = await pathEnd(page, "product-1-image", "start");
  expect(Math.hypot(image.x - imageStart.x, image.y - imageStart.y)).toBeLessThan(3);
  // The old app is back, the new one gone.
  expect(await opacities(page, '[data-story="product-1"] .transient')).toEqual([1]);
});

test("one animation at a time", async ({ page }) => {
  await page.goto("/");
  await toBeat(page, "ai-1", 6);
  const from = await beatY(page, "ai-1", 6);
  const to = await beatY(page, "data-1", 1);
  await page.evaluate(() => {
    (window as unknown as { __most: number }).__most = 0;
    new MutationObserver(() => {
      const w = window as unknown as { __most: number };
      w.__most = Math.max(w.__most, document.querySelectorAll('.story[data-animating="true"]').length);
    }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ["data-animating"] });
  });
  for (let i = 1; i <= 40; i++) {
    await page.evaluate((y) => window.scrollTo({ top: y, behavior: "instant" }), from + ((to - from) * i) / 40);
    await page.waitForTimeout(30);
  }
  await page.waitForTimeout(1200);
  expect(await page.evaluate(() => (window as unknown as { __most: number }).__most)).toBeLessThanOrEqual(1);
});

test("a jump lands on the right beat without replaying", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => {
    (window as unknown as { __animated: string[] }).__animated = [];
    new MutationObserver((records) => {
      for (const r of records) {
        const el = r.target as HTMLElement;
        if (el.dataset.animating === "true") (window as unknown as { __animated: string[] }).__animated.push(el.dataset.story!);
      }
    }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ["data-animating"] });
  });
  const y = await beatY(page, "data-1", 4);
  await page.evaluate((y) => window.scrollTo({ top: y, behavior: "instant" }), y);
  await expect(page.locator('[data-story="data-1"]')).toHaveAttribute("data-beat-current", "4", { timeout: 400 });
  for (const o of await opacities(page, plain("data-1", 4))) expect(o).toBe(1);
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => (window as unknown as { __animated: string[] }).__animated)).toEqual([]);
});

test("exactly one beat is current at 1920×1080", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto("/");
  for (const { id, beats } of STORIES.filter((s) => s.beats <= 4)) {
    for (let n = 1; n <= beats; n++) {
      await toBeat(page, id, n);
      await expect(page.locator(`[data-story="${id}"] .beat.is-current`)).toHaveCount(1);
      await expect(page.locator(`[data-story="${id}"] .beat.is-current`)).toHaveAttribute("data-beat", String(n));
    }
  }
});

test("after a resize the current beat follows the trigger line", async ({ page }) => {
  await page.goto("/");
  await toBeat(page, "ai-1", 3);
  await page.setViewportSize({ width: 375, height: 800 });
  await page.waitForTimeout(400);
  await toBeat(page, "ai-1", 5);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});

test("the gauge marks the layer at the middle of the screen", async ({ page }) => {
  await page.goto("/");
  for (const id of IDS) {
    await page.locator(`#layer-${id}`).evaluate((el) => window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - window.innerHeight * 0.4, behavior: "instant" }));
    await expect(page.locator(".gauge li.is-active")).toHaveCount(1);
    await expect(page.locator(".gauge li.is-active")).toHaveAttribute("data-layer", id);
    await expect(page.locator(".gauge li.is-active a")).toHaveAttribute("aria-current", "true");
  }
});

for (const [width, height] of [[1920, 1080], [375, 800]] as const) {
  test(`opening the page at a layer shows the matching state (${width}×${height})`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/#layer-platform");
    await expect(page.locator(".gauge li.is-active")).toHaveAttribute("data-layer", "platform");
    await page.waitForTimeout(500);
    const states = await page.locator(".story").evaluateAll((stories) => {
      const line = window.innerHeight * (window.innerWidth <= 720 && window.innerHeight > 500 ? 0.78 : 0.55);
      return stories.map((s) => ({
        id: (s as HTMLElement).dataset.story,
        current: Number((s as HTMLElement).dataset.beatCurrent),
        expected: [...s.querySelectorAll(".beat")].filter((b) => b.getBoundingClientRect().top <= line).length,
        animating: (s as HTMLElement).dataset.animating === "true",
      }));
    });
    for (const s of states) {
      expect(s.current, s.id).toBe(s.expected);
      expect(s.animating, s.id).toBe(false);
    }
  });
}

test("flows run only while their story is current", async ({ page }) => {
  await page.goto("/");
  await toBeat(page, "data-1", 1);
  expect(await flowRunning(page, "data-1")).toBe(true);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await frames(page);
  await expect.poll(() => flowRunning(page, "data-1")).toBe(false);
});

test("the site's CSP allows the motion", async ({ page, baseURL }) => {
  await withSiteCsp(page, baseURL!);
  await page.goto("/");
  for (const { id } of STORIES) await toBeat(page, id, 2);
  expect(await cspViolations(page)).toEqual([]);
  // The policy really applied: an inline style set by markup would have been reported.
  await page.evaluate(() => document.body.insertAdjacentHTML("beforeend", "<style>body{}</style>"));
  await expect.poll(() => cspViolations(page)).not.toEqual([]);
});

test("motion is bundled from this site and stays small", async ({ page, baseURL }) => {
  const scripts: { url: string; bytes: number }[] = [];
  page.on("response", async (response) => {
    if (response.request().resourceType() === "script") scripts.push({ url: response.url(), bytes: (await response.body()).length });
  });
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  expect(scripts.length).toBeGreaterThan(0);
  for (const { url } of scripts) expect(url.startsWith(`${baseURL}/_astro/`), url).toBe(true);
  expect(scripts.reduce((sum, s) => sum + s.bytes, 0)).toBeLessThan(150_000);
});

test("nav links land on their section", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Journey", exact: true }).click();
  await expect.poll(() => page.locator("#journey").evaluate((el) => el.getBoundingClientRect().top)).toBeGreaterThanOrEqual(-1);
  await expect.poll(() => page.locator("#journey").evaluate((el) => el.getBoundingClientRect().top)).toBeLessThanOrEqual(80);
});


test("flows stop on their own, after their beats and when another story moves", async ({ page }) => {
  await page.goto("/");
  await toBeat(page, "data-1", 1);
  expect(await flowRunning(page, "data-1")).toBe(true);
  await page.waitForTimeout(6000);
  expect(await flowRunning(page, "data-1"), "still looping after 6s").toBe(false);
  await toBeat(page, "data-1", 2);
  expect(await flowRunning(page, "data-1")).toBe(true);
  await toBeat(page, "data-1", 5);
  expect(await flowRunning(page, "data-1"), "past its beats").toBe(false);
  await toBeat(page, "data-1", 4);
  expect(await flowRunning(page, "data-1")).toBe(true);
  // Another story's transition stops it: one thing moves at a time.
  await page.evaluate((y) => window.scrollTo({ top: y, behavior: "instant" }), await beatY(page, "platform-1", 1));
  await expect(page.locator('[data-story="platform-1"]')).toHaveAttribute("data-animating", "true");
  expect(await flowRunning(page, "data-1"), "while platform-1 animates").toBe(false);
});

test("the old app is there before the first beat", async ({ page }) => {
  await page.goto("/");
  await toBeat(page, "product-1", 0);
  expect(await opacities(page, '[data-story="product-1"] .transient')).toEqual([1]);
});
