// The hero: one request travels down the stack and back, lighting each layer, with a ticker,
// pausing off screen and on the visitor's request (WCAG 2.2.2).
import { expect, type Page, test } from "@playwright/test";

const IDS = ["product", "ai", "data", "platform", "network", "hardware"];
const frames = (page: Page) => page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1280, height: 800 });
});

test("the request travels the stack", async ({ page }) => {
  await page.goto("/");
  const stack = page.getByTestId("hero-stack");
  await expect(stack).toHaveAttribute("data-playing", "true");
  const dot = stack.locator(".hero-dot");
  const top = () => dot.evaluate((el) => el.getBoundingClientRect().top);
  const first = await top();
  // The first line holds for 1.6 s before the dot sets off.
  await page.waitForTimeout(2300);
  expect(await top()).not.toBe(first);
  const lit = new Set<string>();
  for (let i = 0; i < 100 && lit.size < 6; i++) {
    for (const id of await stack.locator("li.is-lit").evaluateAll((els) => els.map((el) => (el as HTMLElement).dataset.layer!))) lit.add(id);
    await expect(stack.locator(".hero-ticker li.is-current")).toHaveCount(1);
    await page.waitForTimeout(150);
  }
  expect([...lit].sort()).toEqual([...IDS].sort());
});

test("the ticker describes the lit layer", async ({ page }) => {
  const { readFileSync } = await import("node:fs");
  const { parse } = await import("yaml");
  const site = parse(readFileSync("src/data/site.yaml", "utf8")) as { stack: { id: string; ticker: string }[]; intro: { return_step: string } };
  await page.goto("/");
  const stack = page.getByTestId("hero-stack");
  await expect(stack).toHaveAttribute("data-playing", "true");
  let checked = 0;
  for (let i = 0; i < 80; i++) {
    const state = await stack.evaluate((el) => ({
      lit: el.querySelector<HTMLElement>("li.is-lit")?.dataset.layer ?? null,
      direction: (el as HTMLElement).dataset.direction,
      line: el.querySelector(".hero-ticker li.is-current")?.textContent ?? null,
    }));
    if (state.lit) {
      const expected = state.direction === "up" ? site.intro.return_step : site.stack.find((l) => l.id === state.lit)!.ticker;
      expect(state.line, `${state.direction} at ${state.lit}`).toBe(expected);
      checked++;
    }
    await page.waitForTimeout(100);
  }
  expect(checked).toBeGreaterThan(40);
});

test("each line shows as the dot sets off, and stays long enough to read", async ({ page }) => {
  await page.goto("/");
  const stack = page.getByTestId("hero-stack");
  await expect(stack).toHaveAttribute("data-playing", "true");
  // Record, at the moment each ticker line appears, where the dot is and which way it is going.
  const changes = await stack.evaluate((figure) => new Promise<{ t: number; step: number; y: number; dir: string }[]>((resolve) => {
    const dot = figure.querySelector<HTMLElement>(".hero-dot")!;
    const lines = [...figure.querySelectorAll(".hero-ticker li")];
    const out: { t: number; step: number; y: number; dir: string }[] = [];
    let last = -1;
    const observer = new MutationObserver(() => {
      const step = lines.findIndex((li) => li.classList.contains("is-current"));
      if (step === last) return;
      last = step;
      out.push({ t: performance.now(), step, y: new DOMMatrix(getComputedStyle(dot).transform).m42, dir: figure.dataset.direction ?? "" });
    });
    observer.observe(figure, { subtree: true, attributes: true, attributeFilter: ["class"] });
    setTimeout(() => { observer.disconnect(); resolve(out); }, 9000);
  }));
  const offsets = await stack.evaluate((figure) => {
    const layers = [...figure.querySelectorAll<HTMLElement>("li[data-layer]")];
    const centre = (el: HTMLElement) => el.offsetTop + el.offsetHeight / 2;
    return layers.map((el) => centre(el) - centre(layers[0]));
  });
  const down = changes.filter((c) => c.dir === "down" && c.step > 0 && c.step < offsets.length);
  expect(down.length, JSON.stringify(changes)).toBeGreaterThanOrEqual(3);
  for (const c of down) {
    // The line changes as the dot leaves the layer above, not after it has arrived.
    expect(Math.abs(c.y - offsets[c.step - 1]), `step ${c.step}`).toBeLessThan(Math.abs(c.y - offsets[c.step]));
  }
  for (let i = 1; i < changes.length; i++) {
    const [a, b] = [changes[i - 1], changes[i]];
    if (a.dir === "down" && b.dir === "down") expect(b.t - a.t, `line ${a.step}`).toBeGreaterThanOrEqual(1400);
  }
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
  await expect(stack.locator(".hero-ticker li")).toHaveCount(7);
  for (const item of await stack.locator("li[data-layer], .hero-ticker li").all()) await expect(item).toBeVisible();
  await context.close();
});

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

