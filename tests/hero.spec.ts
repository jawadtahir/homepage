// The hero: a dot travels down the stack and back, lighting each layer, and pauses off screen.
// No ticker line and no pause button (the owner's call, 2026-12-08).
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
    await page.waitForTimeout(150);
  }
  expect([...lit].sort()).toEqual([...IDS].sort());
});

test("each layer lights as the dot sets off, and stays lit long enough to read", async ({ page }) => {
  await page.goto("/");
  const stack = page.getByTestId("hero-stack");
  await expect(stack).toHaveAttribute("data-playing", "true");
  // Record, at the moment each layer lights up, where the dot is and which way it is going.
  const changes = await stack.evaluate((figure) => new Promise<{ t: number; step: number; y: number; dir: string }[]>((resolve) => {
    const dot = figure.querySelector<HTMLElement>(".hero-dot")!;
    const lines = [...figure.querySelectorAll("li[data-layer]")];
    const out: { t: number; step: number; y: number; dir: string }[] = [];
    let last = -1;
    const observer = new MutationObserver(() => {
      const step = lines.findIndex((li) => li.classList.contains("is-lit"));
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
    // The layer lights as the dot leaves the layer above, not after it has arrived.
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

test("without JavaScript the hero shows every layer", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("/");
  const stack = page.getByTestId("hero-stack");
  await expect(stack.locator("li[data-layer]")).toHaveCount(6);
  for (const item of await stack.locator("li[data-layer]").all()) await expect(item).toBeVisible();
  await context.close();
});

for (const javaScriptEnabled of [true, false]) {
  test(`the hero has no ticker line and no pause button (JavaScript ${javaScriptEnabled ? "on" : "off"})`, async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled });
    const page = await context.newPage();
    await page.goto("/");
    const stack = page.getByTestId("hero-stack");
    if (javaScriptEnabled) await expect(stack).toHaveAttribute("data-playing", "true");
    await expect(stack.locator(".hero-ticker")).toHaveCount(0);
    await expect(page.getByRole("button", { name: /animation/ })).toHaveCount(0);
    await context.close();
  });
}
