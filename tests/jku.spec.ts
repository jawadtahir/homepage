// The talk page at /jku: a presenter-paced deck (docs/superpowers/specs/2026-12-21-jku-talk-design.md).
// Each key press moves one beat; the hash names the beat; every element shows from its data-on
// beat until its data-off beat (data-state on/off).
import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import { cspViolations, withSiteCsp } from "./helpers/csp";

const TALK = "/jku/";

/** Open the talk at a beat and wait until the presenter has applied it. */
async function openAt(page: Page, beat?: string) {
  await page.goto(beat ? `${TALK}#${beat}` : TALK);
  await expect(page.locator(".stage")).toHaveAttribute("data-beat", beat ?? "0.1");
}

const beatInUrl = (beat: string) => new RegExp(`#${beat.replace(".", "\\.")}$`);

test("the talk is served, dark and kept out of search", async ({ page, request }) => {
  const response = await page.goto(TALK);
  expect(response?.status()).toBe(200);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex");
  await expect(page.locator("link[rel=canonical]")).toHaveCount(0);
  expect(await (await request.get("/sitemap.xml")).text()).not.toContain("/jku");
  await page.goto("/");
  await expect(page.locator('a[href^="/jku"]')).toHaveCount(0);
});

test("→, Space and PageDown advance; ←, PageUp go back; Home restarts", async ({ page }) => {
  await openAt(page);
  await expect(page).toHaveURL(beatInUrl("0.1"));
  for (const key of ["ArrowRight", "Space", "PageDown"]) await page.keyboard.press(key);
  await expect(page).toHaveURL(beatInUrl("0.4"));
  for (const key of ["ArrowLeft", "PageUp"]) await page.keyboard.press(key);
  await expect(page).toHaveURL(beatInUrl("0.2"));
  await page.keyboard.press("Home");
  await expect(page).toHaveURL(beatInUrl("0.1"));
});

test("holding → never passes the last beat, ← never passes the first", async ({ page }) => {
  await openAt(page);
  for (let i = 0; i < 60; i++) await page.keyboard.press("ArrowRight");
  await expect(page).toHaveURL(beatInUrl("7.2"));
  await openAt(page, "0.1");
  await page.keyboard.press("ArrowLeft");
  await expect(page).toHaveURL(beatInUrl("0.1"));
});

test("a hash resumes at its beat, a bad hash starts at the beginning", async ({ page }) => {
  await openAt(page, "0.4");
  await expect(page.locator('[data-on="0.4"]').first()).toHaveAttribute("data-state", "on");
  await expect(page.locator('[data-on="0.5"]').first()).toHaveAttribute("data-state", "off");
  await page.goto(`${TALK}#nope`);
  await expect(page).toHaveURL(beatInUrl("0.1"));
});

test("reduced motion shows each beat's end state at once", async ({ browser }) => {
  const context = await browser.newContext({ reducedMotion: "reduce" });
  const page = await context.newPage();
  await openAt(page, "0.5");
  const shown = page.locator('[data-on="0.5"]').first();
  expect(await shown.evaluate((el) => getComputedStyle(el).transitionDuration)).toBe("0s");
  expect(await shown.evaluate((el) => getComputedStyle(el).opacity)).toBe("1");
  await context.close();
});

for (const [width, height] of [[1280, 720], [1920, 1080]]) {
  test(`the stage fits a ${width}×${height} screen`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await openAt(page);
    const box = (await page.locator(".stage").boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(width + 0.5);
    expect(box.y + box.height).toBeLessThanOrEqual(height + 0.5);
    expect(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight)).toBe(true);
  });
}

test("the scene counter shows n / 7 after the title", async ({ page }) => {
  await openAt(page, "0.1");
  await expect(page.locator(".counter")).toBeHidden();
  await openAt(page, "1.1");
  await expect(page.locator(".counter")).toHaveText("1 / 7");
});

test("every beat lands in a built scene of its own", async ({ page }) => {
  await openAt(page);
  const ids = (await page.locator(".stage").getAttribute("data-ids"))!.split(" ");
  const scenes = await page.locator(".scene").evaluateAll((els) => els.map((el) => (el as HTMLElement).dataset.scene));
  expect(scenes).toEqual(["0", "1", "2", "3", "4", "5", "6", "7"]);
  // Every beat an element names exists, so no element waits for a beat that never comes.
  const named = await page.locator("[data-on], [data-off], [data-goto]").evaluateAll((els) =>
    els.flatMap((el) => [(el as HTMLElement).dataset.on, (el as HTMLElement).dataset.off, (el as HTMLElement).dataset.goto]).filter(Boolean),
  );
  for (const id of new Set(named)) expect(ids, `data attribute names beat ${id}`).toContain(id);
});

test("the title types the name, then three threads", async ({ page }) => {
  await openAt(page, "0.1");
  await expect(page.locator(".scene[data-active] h1")).toHaveText("Dr. Jawad Tahir");
  await expect(page.locator(".strip")).toBeHidden();
  await openAt(page, "0.5");
  for (const label of ["reliable benchmarking", "stream processing", "cloud-native systems"]) {
    await expect(page.locator(".scene[data-active]").getByText(label)).toBeVisible();
  }
});

test("no CSP violations and nothing from other sites", async ({ page, baseURL }) => {
  const external: string[] = [];
  page.on("request", (request) => {
    if (!request.url().startsWith(baseURL!)) external.push(request.url());
  });
  await withSiteCsp(page, baseURL!);
  // Chrome fetches the favicon again on every hash change and drops the previous fetch, which
  // the CSP helper cannot fulfil; an icon is no document, so it skips the helper.
  await page.route("**/favicon.*", (route) => route.continue());
  await openAt(page);
  await page.waitForLoadState("networkidle"); // fonts too, so no request is cut off at the end
  for (let i = 0; i < 10; i++) await page.keyboard.press("ArrowRight");
  await expect(page).toHaveURL(beatInUrl("1.6"));
  expect(await cspViolations(page)).toEqual([]);
  expect(external).toEqual([]);
});

test("no accessibility violations", async ({ browser }) => {
  const context = await browser.newContext({ reducedMotion: "reduce" });
  const page = await context.newPage();
  await openAt(page, "0.5");
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(results.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
  await context.close();
});

test("each journey beat flies one leg and lights its threads", async ({ page }) => {
  await openAt(page, "1.3");
  const scene = page.locator('.scene[data-scene="1"]');
  await expect(scene.locator('.leg[data-on="1.3"]')).toHaveAttribute("data-state", "on");
  await expect(scene.locator('.leg[data-on="1.4"]')).toHaveAttribute("data-state", "off");
  await expect(scene.getByText("Kubernetes scheduler benchmarking")).toBeVisible();
  await expect(page.locator(".strip")).toHaveAttribute("data-lit", "bench cloud");
  await openAt(page, "1.5");
  await expect(page.locator(".strip")).toHaveAttribute("data-lit", "");
  await expect(scene.getByText("Intel Invention Discovery award")).toBeVisible();
  await expect(scene.getByText("Kubernetes scheduler benchmarking")).toBeHidden();
  await openAt(page, "1.7");
  await expect(page.locator(".strip")).toHaveAttribute("data-lit", "bench stream cloud");
  await expect(scene.getByText("10+ years · research, industry, academia")).toBeVisible();
});

test("the daisytuner toggles are beats: → presses them, a click jumps", async ({ page }) => {
  await openAt(page, "2.3");
  const toggle = (beat: string) => page.locator(`button[data-goto="${beat}"]`);
  await page.keyboard.press("ArrowRight");
  await expect(page).toHaveURL(beatInUrl("2.4"));
  await expect(toggle("2.4")).toHaveAttribute("aria-pressed", "true");
  await expect(toggle("2.5")).toHaveAttribute("aria-pressed", "false");
  await toggle("2.6").click();
  await expect(page).toHaveURL(beatInUrl("2.6"));
  await page.reload();
  await expect(page.locator(".stage")).toHaveAttribute("data-beat", "2.6");
  for (const beat of ["2.4", "2.5", "2.6"]) await expect(toggle(beat)).toHaveAttribute("aria-pressed", "true");
});

test("Space on a focused toggle advances once", async ({ page }) => {
  await openAt(page, "2.3");
  await page.locator('button[data-goto="2.4"]').focus();
  await page.keyboard.press("Space");
  await expect(page).toHaveURL(beatInUrl("2.4"));
  await page.waitForTimeout(300);
  await expect(page).toHaveURL(beatInUrl("2.4"));
});

test("reduced motion pauses the pipeline particles", async ({ browser }) => {
  const context = await browser.newContext({ reducedMotion: "reduce" });
  const page = await context.newPage();
  await openAt(page, "2.2");
  expect(await page.locator(".pipeline").evaluate((svg) => (svg as SVGSVGElement).animationsPaused())).toBe(true);
  await context.close();
});

test("the noise chart says it is an illustration", async ({ page }) => {
  await openAt(page, "2.4");
  await expect(page.locator('.scene[data-scene="2"]').getByText("illustration, not measured data")).toBeVisible();
  await openAt(page, "2.7");
  await expect(page.locator('.scene[data-scene="2"]').getByText("regression alert you can trust")).toBeVisible();
});

test("each PGVal fault button is its own beat", async ({ page }) => {
  await openAt(page, "3.5b");
  const button = (beat: string) => page.locator(`button[data-goto="${beat}"]`);
  await expect(button("3.5a")).toHaveAttribute("aria-pressed", "true");
  await expect(button("3.5b")).toHaveAttribute("aria-pressed", "true");
  await expect(button("3.5c")).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator('.curve[data-on="3.5b"]')).toHaveAttribute("data-state", "on");
  await expect(page.locator('.curve[data-on="3.5a"]')).toHaveAttribute("data-state", "off");
  const card = page.locator('.fault-card[data-state="on"]');
  await expect(card).toHaveCount(1);
  await expect(card).toContainText("delay > timeout");
  await expect(card).toContainText("2–4 s");
  await page.keyboard.press("ArrowRight");
  await expect(card).toContainText("up to 11×");
  await expect(card).toContainText("27–29 s");
});

test("the PGVal failure-cost bars scale with the seconds", async ({ page }) => {
  await openAt(page, "3.7");
  const width = async (system: string) => (await page.locator(`.cost-bar[data-system="${system}"]`).boundingBox())!.width;
  expect(await width("Storm")).toBeGreaterThan(5 * (await width("Kafka Streams")));
  expect(await width("Flink")).toBeGreaterThan(await width("Kafka Streams"));
  await expect(page.locator('.scene[data-scene="3"]').getByText("440 s")).toBeVisible();
});

test("the callback shows the lab's paper, then Config 2.0's loop", async ({ page }) => {
  const scene = page.locator('.scene[data-scene="4"]');
  await openAt(page, "4.3");
  await expect(scene.getByText("You told me your students were already working on it.")).toBeVisible();
  await openAt(page, "4.4");
  await expect(scene.locator(".cfg-paper")).toBeVisible();
  await expect(scene.getByText("Chen, Henning, Matteussi, Rabiser")).toBeVisible();
  await openAt(page, "4.5");
  for (const label of ["observe", "configure", "reward"]) await expect(scene.locator(".cfg-loop").getByText(label)).toBeVisible();
  await expect(page.locator(".strip")).toHaveAttribute("data-lit", "stream");
});

test("Challenger's old platform morphs into the new one, then the finish times", async ({ page }) => {
  const scene = page.locator('.scene[data-scene="5"]');
  await openAt(page, "5.2");
  await expect(scene.getByText("PostgreSQL")).toBeVisible();
  await openAt(page, "5.3");
  for (const old of await scene.locator(".ch-old").all()) await expect(old).toHaveAttribute("data-state", "off");
  for (const part of ["REST", "MongoDB", "containers on Kubernetes"]) await expect(scene.getByText(part, { exact: true })).toBeVisible();
  await openAt(page, "5.5");
  const bars = scene.locator(".finish-bar");
  await expect(bars).toHaveCount(8);
  const heights = await bars.evaluateAll((els) => els.map((el) => ({ id: `${el.getAttribute("data-kind")}-${el.getAttribute("data-cores")}`, h: el.getBoundingClientRect().height })));
  const tallest = heights.reduce((a, b) => (b.h > a.h ? b : a));
  expect(tallest.id).toBe("vm-1");
});

test("AIRel strikes the unsupported line, benchmarks its GPU, and links nowhere", async ({ page }) => {
  const scene = page.locator('.scene[data-scene="6"]');
  await openAt(page, "6.4");
  await expect(scene.locator(".ai-ground .struck")).toHaveCount(1);
  await expect(scene.locator(".ai-ground .struck")).toBeVisible();
  await openAt(page, "6.6");
  await expect(page.locator(".strip")).toHaveAttribute("data-lit", "bench cloud");
  await expect(scene.getByText("17.6 min")).toBeVisible();
  await expect(scene.locator(".run-box")).toHaveCount(8);
  await openAt(page, "6.7");
  await expect(scene.getByText("airel.jawadtahir.de")).toBeVisible();
  await expect(scene.locator('a[href*="airel"]')).toHaveCount(0);
});

test("the close joins the threads and shows three QR codes, and the page names no e-mail", async ({ page }) => {
  const scene = page.locator('.scene[data-scene="7"]');
  await openAt(page, "7.1");
  await expect(scene.getByText("reliable benchmarking · stream processing · cloud-native systems")).toBeVisible();
  await openAt(page, "7.2");
  await expect(scene.getByText("Thank you.")).toBeVisible();
  await expect(scene.locator("svg.qr")).toHaveCount(3);
  expect(await scene.locator("svg.qr").evaluateAll((els) => els.map((el) => el.getAttribute("aria-label")))).toEqual([
    "QR code: https://github.com/jawadtahir",
    "QR code: https://scholar.google.com/citations?user=7bbJS58AAAAJ",
    "QR code: https://jawadtahir.de",
  ]);
  for (const label of ["GitHub", "Google Scholar", "Homepage"]) await expect(scene.getByText(label, { exact: true })).toBeVisible();
  expect(await page.content()).not.toMatch(/mailto:|instagram/i);
});
