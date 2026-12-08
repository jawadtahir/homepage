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

/** Where a beat triggers: 55% of the screen height beside the figure, 78% over it (phones held upright). */
const triggerLine = (page: Page) => page.evaluate(() => window.innerHeight * (window.innerWidth <= 720 && window.innerHeight > 500 ? 0.78 : 0.55));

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
        // Inside its box with a little room on either side (4 units), not set against its edge.
        const inside = (t: DOMRect, r: DOMRect) => t.x >= r.x + 4 && t.y >= r.y - 0.5 && t.x + t.width <= r.x + r.width - 4 && t.y + t.height <= r.y + r.height + 0.5;
        return [...svg.querySelectorAll<SVGTextElement>("text")].flatMap((text) => {
          const t = text.getBBox();
          const label = `${fig}: "${text.textContent}"`;
          if (t.x < 0 || t.x + t.width > view.width || t.y < 0 || t.y + t.height > view.height) return [`${label} leaves the figure`];
          const own = text.closest<SVGGElement>(".node");
          if (own) {
            const box = own.querySelector("rect")!.getBBox();
            return inside(t, box) ? [] : [`${label} touches or leaves its box`];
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

test("on a phone the figure fills the screen's width and its cards slide up under it", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const figure = page.locator('[data-story="data-1"] .story-fig');
  expect(await figure.evaluate((el) => getComputedStyle(el).position)).toBe("sticky");
  for (let n = 1; n <= 6; n++) {
    await beatToTrigger(page, "data-1", n);
    const box = (await figure.boundingBox())!;
    expect(box.width, `beat ${n}`).toBeGreaterThanOrEqual(390 * 0.95);
    expect(box.y, `beat ${n}`).toBeGreaterThanOrEqual(0);
    // About half the screen, leaving room below it for the current card.
    expect(box.height, `beat ${n}`).toBeLessThanOrEqual(844 * 0.6);
    // The figure is stacked on top of the cards, not under them...
    const cards = page.locator('[data-story="data-1"] .scene-text');
    const [z1, z2] = await Promise.all([cards.evaluate((el) => Number(getComputedStyle(el).zIndex) || 0), figure.evaluate((el) => Number(getComputedStyle(el).zIndex) || 0)]);
    expect(z2, `beat ${n}`).toBeGreaterThan(z1);
    // ...and the current card is in the room below it.
    const beat = (await page.locator(`[data-story="data-1"] .beat[data-beat="${n}"]`).boundingBox())!;
    expect(beat.y, `beat ${n}`).toBeGreaterThanOrEqual(box.y + box.height);
    const hit = await page.locator(`[data-story="data-1"] .beat[data-beat="${n}"]`).evaluate((el) => {
      const r = el.getBoundingClientRect();
      return document.elementFromPoint(r.left + r.width / 2, r.top + 8) === el || el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + 8));
    });
    expect(hit, `beat ${n} is not covered`).toBe(true);
  }
});

test("the figure is drawn large: labels 17px or more on a desktop", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  const sizes = await page.locator(".story figure.fig").evaluateAll((figs) =>
    figs.map((fig) => {
      const text = fig.querySelector<SVGTextElement>("svg text")!;
      return { fig: (fig as HTMLElement).dataset.fig, px: parseFloat(getComputedStyle(text).fontSize) * text.getScreenCTM()!.a };
    }),
  );
  for (const { fig, px } of sizes) expect(px, fig).toBeGreaterThanOrEqual(17);
});

test("on a phone a card read stays as it moves up and fades once under the figure", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const beat = (n: number) => page.locator(`[data-story="ai-1"] .beat[data-beat="${n}"]`);
  const opacity = (n: number) => beat(n).evaluate((el) => Number(getComputedStyle(el).opacity));
  // Just after the next card takes over, the one read is still there, above it.
  await beatToTrigger(page, "ai-1", 3);
  await expect(beat(2)).toHaveClass(/is-past/);
  expect(await opacity(2)).toBeGreaterThan(0.9);
  // Once it is well under the figure (its top at 20% of the screen), it is gone.
  await beat(2).evaluate((el) => window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - window.innerHeight * 0.2, behavior: "instant" }));
  await expect.poll(() => opacity(2)).toBeLessThan(0.05);
});

for (const [width, height] of [[1280, 800]] as const) {
  test(`beat cards slide up; the ones read fade away (${width}×${height})`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    const beat = (n: number) => page.locator(`[data-story="ai-1"] .beat[data-beat="${n}"]`);
    // Before the story, its first card is still below the screen: it will slide up.
    await page.locator('[data-story="ai-1"] h3').evaluate((el) => window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 80, behavior: "instant" }));
    expect((await beat(1).boundingBox())!.y).toBeGreaterThanOrEqual(height * 0.6);
    await beatToTrigger(page, "ai-1", 3);
    await expect(beat(3)).toHaveClass(/is-current/);
    for (const n of [1, 2]) {
      await expect(beat(n)).toHaveClass(/is-past/);
      await expect.poll(() => beat(n).evaluate((el) => Number(getComputedStyle(el).opacity)), { message: `beat ${n}` }).toBeLessThan(0.05);
    }
    for (const n of [3, 4]) expect(await beat(n).evaluate((el) => getComputedStyle(el).opacity), `beat ${n}`).toBe("1");
  });
}

for (const [width, height] of [[1280, 800], [390, 844], [375, 667]] as const) {
  test(`the current card is fully on screen until the next takes over (${width}×${height})`, async ({ page }) => {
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
        const box = (await page.locator(`[data-story="${story}"] .beat[data-beat="${n}"]`).boundingBox())!;
        expect(box.y, `${story} beat ${n}`).toBeGreaterThanOrEqual(0);
        expect(box.y + box.height, `${story} beat ${n}`).toBeLessThanOrEqual(height + 1);
      }
    }
  });
}

for (const [width, height] of [[1280, 800], [390, 844]] as const) {
  test(`as a scene ends, the next story rises over its fading figure (${width}×${height})`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    // Within a layer (platform-1 → platform-2) and across layers (product-1 → the AI layer).
    for (const [story, next] of [["platform-1", '[data-story="platform-2"]'], ["product-1", "#layer-ai"]] as const) {
      const fig = page.locator(`[data-story="${story}"] .story-fig`);
      const nextEl = page.locator(next);
      // The next story covers what it rises over: on top, on opaque paper.
      const [zNext, bg] = await nextEl.evaluate((el) => [Number(getComputedStyle(el).zIndex) || 0, getComputedStyle(el).backgroundColor]);
      expect(zNext, next).toBeGreaterThan(0);
      expect(bg, next).not.toMatch(/rgba\(.*, 0\)|transparent/);
      // It starts a clear gap below the scene's link...
      const link = page.locator(`[data-story="${story}"] .story-link`);
      const [l, n] = await Promise.all([link.boundingBox(), nextEl.boundingBox()]);
      expect(n!.y - (l!.y + l!.height), `${story}: gap below its link`).toBeGreaterThanOrEqual(64);
      // ...and by the time its top is in the upper half of the screen, the old figure is gone.
      await nextEl.evaluate((el) => window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - window.innerHeight * 0.4, behavior: "instant" }));
      await expect.poll(() => fig.evaluate((el) => Number(getComputedStyle(el).opacity)), { message: story }).toBeLessThan(0.1);
    }
  });
}

for (const [width, height] of [[1280, 800], [390, 844]] as const) {
  test(`a rising story's divider keeps a little paper above it (${width}×${height})`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    const fig = page.locator('[data-story="product-1"] .story-fig');
    const next = page.locator("#layer-ai");
    // Bring the divider (the next layer's top edge) up through the figure's lower half.
    await page.locator('[data-story="product-1"] .story-link').evaluate((el) => window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - window.innerHeight * 0.5, behavior: "instant" }));
    const box = (await fig.boundingBox())!;
    for (const frac of [0.95, 0.8, 0.65]) {
      await next.evaluate((el, y) => window.scrollBy({ top: el.getBoundingClientRect().top - y, behavior: "instant" }), box.y + box.height * frac);
      const above = await next.evaluate((el) => {
        const r = el.getBoundingClientRect();
        const hit = document.elementFromPoint(r.left + r.width / 2, r.top - 12);
        return hit?.closest(".story-fig") ? "figure" : "paper";
      });
      expect(above, `divider at ${frac} of the figure`).toBe("paper");
    }
  });
}

for (const [width, height] of [[390, 844], [375, 667]] as const) {
  test(`on a phone a story's link is gone before it reaches the figure (${width}×${height})`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    const story = page.locator('[data-story="product-1"]');
    const link = story.locator(".story-link");
    const fig = story.locator(".story-fig");
    const opacity = () => link.evaluate((el) => Number(getComputedStyle(el).opacity));
    await beatToTrigger(page, "product-1", await story.locator(".beat").count());
    await expect.poll(opacity).toBeGreaterThan(0.9);
    // Scroll on down, as the scene ends, until the link's top meets the figure's bottom.
    for (let i = 0; i < 400; i++) {
      const [l, f] = await Promise.all([link.boundingBox(), fig.boundingBox()]);
      if (l!.y <= f!.y + f!.height) break;
      await page.evaluate(() => window.scrollBy({ top: 8, behavior: "instant" }));
    }
    await expect.poll(opacity).toBeLessThan(0.05);
  });
}

test("as a story ends its figure fades away", async ({ page }) => {
  for (const reducedMotion of ["no-preference", "reduce"] as const) {
    await page.emulateMedia({ reducedMotion });
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/");
    const fig = page.locator('[data-story="product-1"] .story-fig');
    await beatToTrigger(page, "product-1", 6);
    expect(await fig.evaluate((el) => Number(getComputedStyle(el).opacity)), reducedMotion).toBeGreaterThan(0.95);
    // The story body's end a third of the screen above the bottom: the figure is mostly gone.
    await page.locator('[data-story="product-1"] .story-body').evaluate((el) => {
      window.scrollTo({ top: el.getBoundingClientRect().bottom + window.scrollY - window.innerHeight * 0.6, behavior: "instant" });
    });
    await expect.poll(() => fig.evaluate((el) => Number(getComputedStyle(el).opacity)), { message: reducedMotion }).toBeLessThan(0.5);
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
  test(`a story's link waits for the last beat, then is pinned to the bottom of the screen (${width}×${height})`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    for (const story of await page.locator(".story:has(.story-link)").all()) {
      const id = (await story.getAttribute("data-story"))!;
      const link = story.locator(".story-link");
      const beats = await story.locator(".beat").count();
      const opacity = () => link.evaluate((el) => Number(getComputedStyle(el).opacity));
      // Out of sight while the earlier beats play (still reachable by keyboard and screen readers)...
      await beatToTrigger(page, id, beats - 1);
      await expect.poll(opacity, { message: `${id} before its last beat` }).toBe(0);
      // ...then, from the last beat on, pinned to the bottom of the screen.
      await beatToTrigger(page, id, beats);
      await expect.poll(opacity, { message: `${id} at its last beat` }).toBe(1);
      const box = (await link.boundingBox())!;
      expect(height - (box.y + box.height), `${id}: off the bottom`).toBeGreaterThanOrEqual(0);
      expect(height - (box.y + box.height), `${id}: off the bottom`).toBeLessThanOrEqual(40);
      // On screen beside the figure, it never covers it (on a phone held upright it is pinned
      // to the bottom of the screen, in the room below the figure).
      const sideBySide = width > 720 || height <= 500;
      const fig = (await story.locator(".story-fig").boundingBox())!;
      if (sideBySide) expect(overlaps(fig, box), `${id}: over the figure`).toBe(false);
    }
  });
}

test("a story's link shows as soon as it has keyboard focus", async ({ page }) => {
  await page.goto("/");
  const link = page.locator('[data-story="product-1"] .story-link a');
  await link.focus();
  await expect.poll(() => link.evaluate((el) => Number(getComputedStyle(el.closest(".story-link")!).opacity))).toBe(1);
});

test("before its last beat, a story's link is still in the page for screen readers and the Tab key", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  await beatToTrigger(page, "product-1", 2);
  const story = page.locator('[data-story="product-1"]');
  // Screen readers: in the accessibility tree, by its name.
  await expect(story.getByRole("link", { name: /Try AIRel/ })).toHaveCount(1);
  // Keyboard: Tab from the element before it lands on it, and it shows.
  await story.locator(".story-link a").evaluate((link) => {
    const all = [...document.querySelectorAll<HTMLElement>("a[href], button, [tabindex]:not([tabindex='-1'])")];
    all[all.indexOf(link as HTMLElement) - 1].focus();
  });
  await page.keyboard.press("Tab");
  await expect(story.locator(".story-link a")).toBeFocused();
  await expect.poll(() => story.locator(".story-link").evaluate((el) => Number(getComputedStyle(el).opacity))).toBe(1);
});

for (const width of [1280, 390]) {
  test(`a story's venue chip sits below its link (${width}px)`, async ({ browser }) => {
    // Without the script every link shows, so each one can be measured where it stands.
    const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width, height: 800 } });
    const page = await context.newPage();
    await page.goto("/");
    for (const row of await page.locator(".story-link:has(.venue):has(a)").all()) {
      const [venue, link] = await Promise.all([row.locator(".venue").boundingBox(), row.locator("a").boundingBox()]);
      expect(venue!.y, await row.locator(".venue").textContent() ?? "").toBeGreaterThanOrEqual(link!.y + link!.height);
    }
    await context.close();
  });
}

test("without the script a story's link is always shown", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("/");
  for (const link of await page.locator(".story-link").all()) expect(await link.evaluate((el) => getComputedStyle(el).visibility)).toBe("visible");
  await context.close();
});

test("the data figure names a data source and a data sink; the platform figure a Kubernetes cluster", async ({ page }) => {
  await page.goto("/");
  const data = page.locator("[data-story=data-1] svg");
  await expect(data).toContainText("data source");
  await expect(data).toContainText("data sink");
  await expect(data).not.toContainText("generator");
  await expect(data).not.toContainText("event log");
  await expect(page.locator("[data-story=platform-1] svg")).toContainText("Kubernetes cluster");
});
