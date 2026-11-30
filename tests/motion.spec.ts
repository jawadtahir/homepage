// The stack's motion (src/scripts/motion.ts): each layer's two figures play as the visitor
// scrolls through its scene, scenes that fit the screen are pinned while they play, and the
// gauge marks the layer on screen. Figures move for every visitor, so most tests ask for
// reduced motion. Each scene's `data-scroll-start` / `data-scroll-end` give its scroll range.
import { expect, type Page, test } from "@playwright/test";
import { cspViolations, withSiteCsp } from "./helpers/csp";

const IDS = ["product", "ai", "data", "platform", "network", "hardware"];

const frames = (page: Page) => page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));

/** Scroll to the start, middle or end of a scene's scroll range, then let it paint. */
async function scrollToScene(page: Page, id: string, at: "start" | "middle" | "end") {
  const scene = page.locator(`#layer-${id}`);
  await expect(scene).toHaveAttribute("data-scroll-end", /\d/);
  const [start, end] = await scene.evaluate((el) => [Number((el as HTMLElement).dataset.scrollStart), Number((el as HTMLElement).dataset.scrollEnd)]);
  const y = { start: start + 1, middle: (start + end) / 2, end: end + 1 }[at];
  await page.evaluate((y) => window.scrollTo({ top: y, behavior: "instant" }), y);
  await frames(page);
  await frames(page);
}

const opacities = (page: Page, selector: string) =>
  page.locator(selector).evaluateAll((els) => els.map((el) => Number(getComputedStyle(el).opacity)));

/** The opacity of each figure's last step in a scene. */
const lastSteps = (page: Page, id: string) =>
  page.locator(`#layer-${id} figure.fig`).evaluateAll((figures) =>
    figures.map((figure) => {
      const steps = [...figure.querySelectorAll<HTMLElement | SVGElement>(".step")];
      const last = Math.max(...steps.map((el) => Number(el.dataset.step)));
      return Math.min(...steps.filter((el) => Number(el.dataset.step) === last).map((el) => Number(getComputedStyle(el).opacity)));
    }),
  );

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1280, height: 800 });
});

test("each scene starts faint and ends on its final frame", async ({ page }) => {
  await page.goto("/");
  for (const id of IDS) {
    await scrollToScene(page, id, "start");
    for (const opacity of await lastSteps(page, id)) expect(opacity, `${id} at its start`).toBeLessThan(0.5);
    await scrollToScene(page, id, "end");
    expect((await opacities(page, `#layer-${id} .step`)).every((o) => o === 1), `${id} at its end`).toBe(true);
    expect((await opacities(page, `#layer-${id} .transient`)).every((o) => o === 0), `${id} transients at its end`).toBe(true);
  }
});

test("transient states show mid-scene", async ({ page }) => {
  await page.goto("/");
  for (const fig of ["data-built", "platform-built"]) {
    const id = fig.replace(/-built$/, "");
    const transients = page.locator(`[data-fig=${fig}] .transient`);
    const seen = new Set<number>();
    const [start, end] = await page.locator(`#layer-${id}`).evaluate((el) => [Number((el as HTMLElement).dataset.scrollStart), Number((el as HTMLElement).dataset.scrollEnd)]);
    for (let i = 1; i < 20; i++) {
      await page.evaluate((y) => window.scrollTo({ top: y, behavior: "instant" }), start + ((end - start) * i) / 20);
      await frames(page);
      (await transients.evaluateAll((els) => els.map((el) => Number(getComputedStyle(el).opacity)))).forEach((o, n) => o > 0.5 && seen.add(n));
    }
    expect(seen.size, fig).toBe(await transients.count());
  }
});

test("the gauge marks the layer on screen", async ({ page }) => {
  await page.goto("/");
  for (const id of IDS) {
    await scrollToScene(page, id, "start");
    await expect(page.locator(".gauge li.is-active")).toHaveCount(1);
    await expect(page.locator(".gauge li.is-active")).toHaveAttribute("data-layer", id);
    await expect(page.locator(".gauge li.is-active a")).toHaveAttribute("aria-current", "true");
  }
});

test("without JavaScript every figure shows its final frame", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("/");
  expect((await opacities(page, "#stack .step")).every((o) => o === 1)).toBe(true);
  expect((await opacities(page, "#stack .transient")).every((o) => o === 0)).toBe(true);
  await context.close();
});

test("the site's CSP allows the motion", async ({ page, baseURL }) => {
  await withSiteCsp(page, baseURL!);
  await page.goto("/");
  for (const id of IDS) await scrollToScene(page, id, "middle");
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

// --- Review Focus --------------------------------------------------------------------------

for (const [width, height] of [[1280, 600], [740, 360]] as const) {
  test(`a scene taller than the screen is not pinned and stays readable (${width}×${height})`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await expect(page.locator("#layer-hardware")).toHaveAttribute("data-scroll-end", /\d/);
    for (const id of IDS) {
      const scene = page.locator(`#layer-${id}`);
      const tall = await scene.evaluate((el) => el.getBoundingClientRect().height > window.innerHeight);
      if (tall) expect(await scene.evaluate((el) => Boolean(el.closest(".pin-spacer"))), `${id} pinned`).toBe(false);
      for (const paragraph of await scene.locator(".half p").all()) {
        await paragraph.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
        await frames(page);
        const covered = await paragraph.evaluate((el) => {
          const box = el.getBoundingClientRect();
          const hit = document.elementFromPoint(box.left + 4, box.top + box.height / 2);
          return box.top < 0 || box.bottom > window.innerHeight || !(hit && el.contains(hit));
        });
        expect(covered, `${id}: ${await paragraph.textContent()}`).toBe(false);
      }
    }
  });
}

test("opening the page at a layer marks it and shows its figures", async ({ page }) => {
  await page.goto("/#layer-platform");
  await expect(page.locator(".gauge li.is-active")).toHaveAttribute("data-layer", "platform");
  const visible = await opacities(page, "[data-fig=platform-built] .step");
  expect(visible.some((o) => o === 1)).toBe(true);
});

test("after a resize to a phone the scenes still end on their final frame", async ({ page }) => {
  await page.goto("/");
  const before = await page.locator("#layer-data").getAttribute("data-scroll-end");
  await page.setViewportSize({ width: 375, height: 800 });
  await expect(page.locator("#layer-data")).not.toHaveAttribute("data-scroll-end", before!);
  await scrollToScene(page, "data", "end");
  expect((await opacities(page, "#layer-data .step")).every((o) => o === 1)).toBe(true);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test("nav links land on their section with scenes pinned", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#layer-hardware")).toHaveAttribute("data-scroll-end", /\d/);
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Journey", exact: true }).click();
  await expect.poll(() => page.locator("#journey").evaluate((el) => el.getBoundingClientRect().top)).toBeGreaterThanOrEqual(-1);
  await expect.poll(() => page.locator("#journey").evaluate((el) => el.getBoundingClientRect().top)).toBeLessThanOrEqual(80);
});

test("on a phone each figure finishes while it is still on screen", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto("/");
  await expect(page.locator("#layer-hardware")).toHaveAttribute("data-scroll-end", /\d/);
  for (const id of ["product", "data", "platform"]) {
    for (const half of ["built", "researched"]) {
      const figure = page.locator(`[data-fig=${id}-${half}]`);
      // The figure's bottom at 35% of the screen: most of it is still in view.
      await figure.evaluate((el) => window.scrollTo({ top: el.getBoundingClientRect().bottom + window.scrollY - window.innerHeight * 0.35, behavior: "instant" }));
      await frames(page);
      await frames(page);
      const steps = await figure.locator(".step").evaluateAll((els) => els.map((el) => Number(getComputedStyle(el).opacity)));
      expect(steps.every((o) => o === 1), `${id}-${half}`).toBe(true);
    }
  }
});

// --- the hero: one request travels down the stack and back ---------------------------------

test("the request travels the stack", async ({ page }) => {
  await page.goto("/");
  const stack = page.getByTestId("hero-stack");
  await expect(stack).toHaveAttribute("data-playing", "true");
  const dot = stack.locator(".hero-dot");
  const top = () => dot.evaluate((el) => el.getBoundingClientRect().top);
  const first = await top();
  await page.waitForTimeout(600);
  expect(await top()).not.toBe(first);
  const lit = new Set<string>();
  for (let i = 0; i < 40 && lit.size < 6; i++) {
    for (const id of await stack.locator("li.is-lit").evaluateAll((els) => els.map((el) => (el as HTMLElement).dataset.layer!))) lit.add(id);
    await expect(stack.locator(".hero-ticker li.is-current")).toHaveCount(1);
    await page.waitForTimeout(150);
  }
  expect([...lit].sort()).toEqual([...IDS].sort());
});

test("the hero pauses off screen", async ({ page }) => {
  await page.goto("/");
  const stack = page.getByTestId("hero-stack");
  await expect(stack).toHaveAttribute("data-playing", "true");
  await page.locator("#journey").evaluate((el) => el.scrollIntoView({ behavior: "instant" }));
  await expect(stack).toHaveAttribute("data-playing", "false");
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await expect(stack).toHaveAttribute("data-playing", "true");
});

test("without JavaScript the hero shows every layer and every step", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("/");
  const stack = page.getByTestId("hero-stack");
  await expect(stack.locator("li[data-layer]")).toHaveCount(6);
  await expect(stack.locator(".hero-ticker li")).toHaveCount(4);
  for (const item of await stack.locator("li[data-layer], .hero-ticker li").all()) await expect(item).toBeVisible();
  await context.close();
});

// --- final review fixes ----------------------------------------------------------------------

for (const width of [320, 375]) {
  test(`every hero ticker line fits its box on a ${width}px phone`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/");
    const stack = page.getByTestId("hero-stack");
    await stack.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    await expect(stack).toHaveAttribute("data-playing", "true");
    // Show each line in turn (synchronously, so the loop cannot interleave) and measure it.
    const clipped = await stack.evaluate((figure) => {
      const ticker = figure.querySelector<HTMLElement>(".hero-ticker")!;
      const lines = [...ticker.querySelectorAll<HTMLElement>("li")];
      return lines.filter((line) => {
        lines.forEach((other) => other.classList.toggle("is-current", other === line));
        const box = ticker.getBoundingClientRect();
        const text = line.getBoundingClientRect();
        return text.height === 0 || text.bottom > box.bottom + 0.5 || line.scrollHeight > ticker.clientHeight + 0.5;
      }).map((line) => line.textContent);
    });
    expect(clipped).toEqual([]);
  });
}

test("the hero animation can be paused and resumed", async ({ page }) => {
  await page.goto("/");
  const stack = page.getByTestId("hero-stack");
  await expect(stack).toHaveAttribute("data-playing", "true");
  const pause = page.getByRole("button", { name: "Pause animation" });
  await expect(pause).toBeVisible();
  await pause.click();
  await expect(stack).toHaveAttribute("data-playing", "false");
  const dot = stack.locator(".hero-dot");
  const top = () => dot.evaluate((el) => el.getBoundingClientRect().top);
  const first = await top();
  await page.waitForTimeout(700);
  expect(await top()).toBe(first);
  // Scrolling away and back does not restart what the visitor paused.
  await page.locator("#journey").evaluate((el) => el.scrollIntoView({ behavior: "instant" }));
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await frames(page);
  await expect(stack).toHaveAttribute("data-playing", "false");
  await page.getByRole("button", { name: "Play animation" }).click();
  await expect(stack).toHaveAttribute("data-playing", "true");
});

test("without JavaScript there is no pause button to press", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("/");
  await expect(page.getByRole("button", { name: /animation/ })).toHaveCount(0);
  await context.close();
});

test.describe("on a large screen, where every scene is pinned", () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1920, height: 1080 });
  });

  test("opening the page at a layer shows it finished and marks it", async ({ page }) => {
    await page.goto("/#layer-platform");
    await expect(page.locator("#layer-platform")).toHaveAttribute("data-scroll-end", /\d/);
    expect(await page.locator("#layer-platform").evaluate((el) => Boolean(el.closest(".pin-spacer")))).toBe(true);
    await expect(page.locator(".gauge li.is-active")).toHaveAttribute("data-layer", "platform");
    await expect.poll(() => opacities(page, "#layer-platform .step").then((o) => o.every((v) => v === 1))).toBe(true);
  });

  for (const [from, to] of [["product", "hardware"], ["hardware", "ai"]] as const) {
    test(`a gauge click from ${from} to ${to} lands on ${to}, finished and marked`, async ({ page }) => {
      await page.goto("/");
      await scrollToScene(page, from, "end");
      await page.getByTestId("gauge").getByRole("link", { name: new RegExp(`^${to}$`, "i") }).click();
      await expect(page.locator(".gauge li.is-active")).toHaveAttribute("data-layer", to);
      await expect.poll(() => opacities(page, `#layer-${to} .step`).then((o) => o.every((v) => v === 1))).toBe(true);
      const box = await page.locator(`#layer-${to}`).boundingBox();
      expect(box!.y).toBeGreaterThanOrEqual(0);
      expect(box!.y).toBeLessThan(200);
    });
  }
});

test("packets stop flowing through cloud B while it is down", async ({ page }) => {
  await page.goto("/");
  const figure = page.locator("[data-fig=platform-built]");
  const [start, end] = await page.locator("#layer-platform").evaluate((el) => [Number((el as HTMLElement).dataset.scrollStart), Number((el as HTMLElement).dataset.scrollEnd)]);
  let checked = 0;
  for (let i = 1; i < 30; i++) {
    await page.evaluate((y) => window.scrollTo({ top: y, behavior: "instant" }), start + ((end - start) * i) / 30);
    await frames(page);
    const [down, flowB] = await Promise.all([
      figure.locator(".transient").first().evaluate((el) => Number(getComputedStyle(el).opacity)),
      figure.locator(".flow-b").evaluate((el) => {
        let o = 1;
        for (let n: Element | null = el; n && n.tagName !== "svg"; n = n.parentElement) o *= Number(getComputedStyle(n).opacity);
        return o;
      }),
    ]);
    if (down > 0.9) {
      checked++;
      expect(flowB, `at ${i}/30`).toBeLessThan(0.1);
    }
  }
  expect(checked).toBeGreaterThan(0);
  await scrollToScene(page, "platform", "end");
  expect(await opacities(page, "[data-fig=platform-built] .interrupted")).toEqual([1]);
});
