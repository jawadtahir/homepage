// The stack's layout and figures, read without relying on motion: six layers and their stories,
// every figure drawn in its final frame, every token on a line, every label inside its box.
import { readFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import { parse } from "yaml";
import type { Site } from "../src/lib/data";
import { BANNED } from "./helpers/terms";

const site = parse(readFileSync("src/data/site.yaml", "utf8")) as Site;
const IDS = ["product", "ai", "data", "platform", "network", "hardware"];
const STORIES = site.stack.flatMap((layer) => layer.stories.map((story, i) => ({ id: `${layer.id}-${i + 1}`, layer, story })));

/** Where a beat triggers: 55% of the screen height beside the figure, 95% below it (phones held upright). */
const triggerLine = (page: Page) => page.evaluate(() => window.innerHeight * (window.innerWidth <= 720 && window.innerHeight > 500 ? 0.95 : 0.55));

/** Scroll so a beat's top sits on the trigger line. */
async function beatToTrigger(page: Page, story: string, n: number) {
  const line = await triggerLine(page);
  await page.locator(`[data-story="${story}"] .beat[data-beat="${n}"]`).evaluate((el, line) => {
    window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - line + 4, behavior: "instant" });
  }, line);
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
}

const overlaps = (a: DOMRect | { x: number; y: number; width: number; height: number }, b: typeof a) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
});

test("each layer tells its stories in order, with no heading or story labels", async ({ page }) => {
  await page.goto("/");
  const scenes = page.locator("#stack [data-testid=scene]");
  expect(await scenes.evaluateAll((els) => els.map((el) => el.id))).toEqual(IDS.map((id) => `layer-${id}`));
  for (const { id, story } of STORIES) {
    const el = page.locator(`[data-story="${id}"]`);
    await expect(el.getByRole("heading", { level: 3 })).toHaveText(story.title);
    await expect(el.locator(".story-intro")).toHaveText(story.intro);
    await expect(el.locator(".beat")).toHaveText(story.beats);
    if (story.venue) await expect(el.locator(".story-link")).toContainText(story.venue);
    if (story.link) {
      const link = el.locator(".story-link").getByRole("link", { name: story.link.label });
      await expect(link).toHaveAttribute("href", story.link.url);
      await expect(link).toHaveAttribute("target", "_blank");
    }
  }
  await expect(page.locator(".scene")).toHaveCount(6);
  for (const layer of site.stack) await expect(page.locator(`#layer-${layer.id} .story`)).toHaveCount(layer.stories.length);
  // The stack goes straight into its layers: no section heading, no "Story N · kind" labels.
  await expect(page.locator("#stack h2")).toHaveCount(0);
  await expect(page.locator("#stack")).not.toContainText("Every layer");
  await expect(page.locator(".story-kind")).toHaveCount(0);
  await expect(page.locator("#stack")).not.toContainText(/Story \d · (built|researched)/);
});

test("a story's link stands out from its text", async ({ page }) => {
  await page.goto("/");
  const link = page.locator('[data-story="data-1"] .story-link a');
  const intro = page.locator('[data-story="data-1"] .story-intro');
  const size = (el: typeof link) => el.evaluate((e) => parseFloat(getComputedStyle(e).fontSize));
  expect(await size(link)).toBeGreaterThanOrEqual(await size(intro));
  expect(await link.evaluate((e) => getComputedStyle(e).borderTopStyle)).toBe("solid");
  expect(await link.evaluate((e) => getComputedStyle(e).fontWeight)).toMatch(/^(6|7)00$/);
});

test("every figure has as many beats as its story", async ({ page }) => {
  await page.goto("/");
  for (const { id, story } of STORIES) {
    const figure = page.locator(`[data-story="${id}"] figure.fig`);
    await expect(figure).toHaveAttribute("data-beats", String(story.beats.length));
    const highest = await figure.evaluate((fig) =>
      Math.max(...[...fig.querySelectorAll<SVGElement>("[data-beat]")].flatMap((el) => el.dataset.beat!.split(" ").map(Number)),
        ...[...fig.querySelectorAll<SVGElement>("[data-until]")].map((el) => Number(el.dataset.until) - 1)),
    );
    expect(highest, id).toBe(story.beats.length);
    // Every beat changes something: some element appears, hides, shows or moves at it.
    const beats = new Set(await figure.evaluate((fig) => [...fig.querySelectorAll<SVGElement>("[data-beat]")].flatMap((el) => el.dataset.beat!.split(" ").map(Number))));
    for (let n = 1; n <= story.beats.length; n++) expect(beats.has(n), `${id} beat ${n}`).toBe(true);
  }
});

test("every token rides on a drawn path", async ({ page }) => {
  await page.goto("/");
  const problems = await page.locator(".story svg").evaluateAll((svgs) =>
    svgs.flatMap((svg) =>
      [...svg.querySelectorAll<SVGGElement>(".token")].flatMap((token) => {
        const ids = (token.dataset.path ?? "").split(" ");
        const beats = (token.dataset.beat ?? "").split(" ");
        if (!ids[0] || ids.length !== beats.length) return [`${token.closest("figure")?.dataset.fig}: path/beat lists differ`];
        const paths = ids.map((id) => svg.querySelector<SVGPathElement>(`path[id="${id}"]`));
        if (paths.some((p) => !p)) return [`${ids.join(" ")}: missing path`];
        const last = paths.at(-1)!;
        const end = last.getPointAtLength(last.getTotalLength());
        const box = token.getBBox();
        const [cx, cy] = [box.x + box.width / 2, box.y + box.height / 2];
        return Math.hypot(cx - end.x, cy - end.y) > 2 ? [`${ids.at(-1)}: token at ${cx},${cy}, path ends ${end.x},${end.y}`] : [];
      }),
    ),
  );
  expect(problems).toEqual([]);
});

for (const width of [320, 375, 768, 1280]) {
  test(`figure text stays inside its box at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    const problems = await page.locator(".story svg").evaluateAll((svgs) =>
      svgs.flatMap((svg) => {
        const fig = svg.closest("figure")?.dataset.fig;
        const view = (svg as SVGSVGElement).viewBox.baseVal;
        const rects = [...svg.querySelectorAll<SVGGElement>(".node")].map((node) => ({ node, box: node.querySelector("rect")!.getBBox() }));
        const inside = (t: DOMRect, r: DOMRect) => t.x >= r.x - 0.5 && t.y >= r.y - 0.5 && t.x + t.width <= r.x + r.width + 0.5 && t.y + t.height <= r.y + r.height + 0.5;
        return [...svg.querySelectorAll<SVGTextElement>("text")].flatMap((text) => {
          const t = text.getBBox();
          const label = `${fig}: "${text.textContent}"`;
          if (t.x < 0 || t.x + t.width > view.width || t.y < 0 || t.y + t.height > view.height) return [`${label} leaves the figure`];
          const own = text.closest<SVGGElement>(".node");
          if (own) {
            const box = own.querySelector("rect")!.getBBox();
            return inside(t, box) ? [] : [`${label} leaves its box`];
          }
          const hit = rects.find(({ box }) => t.x < box.x + box.width && box.x < t.x + t.width && t.y < box.y + box.height && box.y < t.y + t.height);
          return hit ? [`${label} runs into a box`] : [];
        });
      }),
    );
    expect(problems).toEqual([]);
  });
}

test("figures use generic terms", async ({ page }) => {
  await page.goto("/");
  for (const text of await page.locator(".story svg").allTextContents()) expect(text).not.toMatch(BANNED);
});

test("the final frame needs no script", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("/");
  const opacity = (selector: string) => page.locator(selector).evaluateAll((els) => els.map((el) => Number(getComputedStyle(el).opacity)));
  const shown = await opacity(".story figure [data-beat]:not(.transient):not(.interrupted)");
  expect(shown.length).toBeGreaterThan(60);
  expect(shown.every((o) => o === 1)).toBe(true);
  expect((await opacity(".story .transient")).every((o) => o === 0)).toBe(true);
  expect((await opacity(".story .interrupted")).every((o) => o === 1)).toBe(true);
  for (const beat of await page.locator(".beat").all()) await expect(beat).toBeVisible();
  await context.close();
});

test("the figure stays in view beside its beats", async ({ page }) => {
  await page.goto("/");
  const figure = page.locator('[data-story="product-1"] .story-fig');
  for (let n = 1; n <= 6; n++) {
    await beatToTrigger(page, "product-1", n);
    const box = (await figure.boundingBox())!;
    const beat = (await page.locator(`[data-story="product-1"] .beat[data-beat="${n}"]`).boundingBox())!;
    expect(box.y, `beat ${n}`).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height, `beat ${n}`).toBeLessThanOrEqual(800);
    expect(overlaps(box, beat), `beat ${n}`).toBe(false);
  }
});

test("on a phone the figure sits above the beats", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto("/");
  const figure = page.locator('[data-story="data-1"] .story-fig');
  expect(await figure.evaluate((el) => getComputedStyle(el).position)).toBe("sticky");
  for (let n = 1; n <= 6; n++) {
    await beatToTrigger(page, "data-1", n);
    const box = (await figure.boundingBox())!;
    expect(box.height).toBeLessThanOrEqual(800 * 0.62 + 1);
    const beat = (await page.locator(`[data-story="data-1"] .beat[data-beat="${n}"]`).boundingBox())!;
    expect(overlaps(box, beat), `beat ${n}`).toBe(false);
  }
});

for (const [width, height] of [[1366, 650], [375, 667], [320, 640], [320, 568], [740, 360], [667, 375], [844, 390]] as const) {
  test(`on short screens the figure stays in view while its beats play (${width}×${height})`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    for (const story of ["product-1", "ai-1", "data-1"]) {
      const beats = await page.locator(`[data-story="${story}"] .beat`).count();
      for (let n = 1; n <= beats; n++) {
        await beatToTrigger(page, story, n);
        const shown = await page.locator(`[data-story="${story}"] figure.fig`).evaluate((el) => {
          const box = el.getBoundingClientRect();
          return (Math.min(box.bottom, window.innerHeight) - Math.max(box.top, 0)) / box.height;
        });
        expect(shown, `${story} beat ${n}`).toBeGreaterThan(0.5);
      }
    }
  });
}

// 375×553 is an iPhone SE in Safari with its toolbars showing. A 320×568 screen (iPhone 5/SE 2016) is too
// short for a beat beside a figure whose labels are readable: the labels win (mobile.spec.ts).
for (const [width, height] of [[375, 800], [375, 667], [375, 553], [320, 640]] as const) {
  test(`on a phone the current beat stays readable until the next takes over (${width}×${height})`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    const line = await triggerLine(page);
    for (const story of ["data-1", "ai-1"]) {
      const beats = await page.locator(`[data-story="${story}"] .beat`).count();
      for (let n = 1; n < beats; n++) {
        // The last moment beat n is current: beat n+1 just short of the trigger line.
        await page.locator(`[data-story="${story}"] .beat[data-beat="${n + 1}"]`).evaluate((el, line) => {
          window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - line - 2, behavior: "instant" });
        }, line);
        const figure = (await page.locator(`[data-story="${story}"] .story-fig`).boundingBox())!;
        const beat = (await page.locator(`[data-story="${story}"] .beat[data-beat="${n}"]`).boundingBox())!;
        expect(beat.y, `${story} beat ${n} under the figure`).toBeGreaterThanOrEqual(figure.y + figure.height - 1);
      }
    }
  });
}

test("Data 1's crash line stays clear of the throughput chart", async ({ page }) => {
  await page.goto("/");
  const crossings = await page.locator('[data-fig="data-1"] svg').evaluate((svg) => {
    const chart = [...svg.querySelectorAll(".node")].find((n) => n.textContent?.includes("throughput"))!.querySelector("rect")!.getBBox();
    const line = svg.querySelector<SVGPathElement>(".transient path.fig-dashed")!;
    let hits = 0;
    for (let l = 0, total = line.getTotalLength(); l <= total; l += 2) {
      const p = line.getPointAtLength(l);
      if (p.x > chart.x && p.x < chart.x + chart.width && p.y > chart.y && p.y < chart.y + chart.height) hits++;
    }
    return hits;
  });
  expect(crossings).toBe(0);
});


test("Hardware 1's packets wait for the network before travelling it", async ({ page }) => {
  await page.goto("/");
  // The legs from the clouds to the workers flow from beat 2, when the network is drawn.
  await expect(page.locator('[data-fig="hardware-1"] .flow[data-beat="2"]')).toHaveCount(1);
  const legs = await page.locator('[data-fig="hardware-1"] .flow[data-beat="1"] .flow-dot').evaluateAll((dots) =>
    dots.map((d) => getComputedStyle(d).offsetPath).filter((p) => /V(100|140)/.test(p)),
  );
  expect(legs).toEqual([]);
});

test("stories and the hero have the right accessible names", async ({ page }) => {
  await page.goto("/");
  for (const { story } of STORIES) await expect(page.getByRole("group", { name: story.title, exact: true })).toHaveCount(1);
  await expect(page.getByRole("figure", { name: "Pause animation" })).toHaveCount(0);
  const rows = page.getByTestId("hero-stack").locator("a.hero-row");
  for (const [i, layer] of site.stack.entries()) await expect(rows.nth(i)).toHaveAccessibleName(`${layer.name}: ${layer.short}`);
});


for (const [width, height] of [[1280, 800], [390, 844], [740, 360]] as const) {
  test(`a story's link keeps its distance from the figure (${width}×${height})`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    for (const link of await page.locator(".story-link").all()) {
      // Bring the link onto the screen: the sticky figure has come to rest at the end of its story.
      await link.evaluate((el) => window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - window.innerHeight * 0.8, behavior: "instant" }));
      const story = link.locator("xpath=ancestor::div[contains(@class, 'story')][1]");
      const [fig, box] = await Promise.all([story.locator(".story-fig").boundingBox(), link.boundingBox()]);
      expect(box!.y - (fig!.y + fig!.height), (await story.getAttribute("data-story")) ?? undefined).toBeGreaterThanOrEqual(31);
    }
  });
}
