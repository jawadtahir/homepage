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

/** Sample `read` (a JS expression) every frame for `ms`, to see a transition in flight. */
async function sample(page: Page, ms: number, read: string): Promise<number[]> {
  return page.evaluate(
    ([ms, read]) =>
      new Promise<number[]>((resolve) => {
        const values: number[] = [];
        const until = performance.now() + Number(ms);
        const tick = () => {
          values.push(Number(new Function(`return (${read})`)()));
          if (performance.now() < until) requestAnimationFrame(tick);
          else resolve(values);
        };
        requestAnimationFrame(tick);
      }),
    [ms, read] as const,
  );
}

test("a forward beat animates even when the computer asks for reduced motion", async ({ browser }) => {
  const context = await browser.newContext({ reducedMotion: "reduce" });
  const page = await context.newPage();
  await openAt(page, "1.1");
  await page.keyboard.press("ArrowRight");
  const opacities = await sample(page, 900, `getComputedStyle(document.querySelector('.scene[data-active] [data-on="1.2"]')).opacity`);
  expect(opacities.some((o) => o > 0.05 && o < 0.95), `opacities: ${opacities.join(" ")}`).toBe(true);
  await context.close();
});

test("a beat skipped by a quick → or undone by ← leaves no animation state behind", async ({ page }) => {
  await openAt(page, "2.1");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await expect(page.locator(".stage")).toHaveAttribute("data-beat", "2.3");
  await page.waitForTimeout(100);
  await page.keyboard.press("ArrowLeft");
  await page.waitForTimeout(2500);
  const lab = page.locator(".dt-lab");
  await expect(lab).toHaveAttribute("data-state", "off");
  await expect(lab).toBeHidden();
  await expect(page.locator(".pipeline")).toBeVisible();
  // Every animated element is back on the stylesheet: no inline opacity or transform is left.
  const inline = await page.locator(".scene [data-on]").evaluateAll((els) =>
    els.filter((el) => (el as HTMLElement).style.opacity || (el as HTMLElement).style.transform).map((el) => el.outerHTML.slice(0, 80)),
  );
  expect(inline).toEqual([]);
});

// Screens the talk may be shown on: 16:9, ultrawide, 16:10, 4:3 and a browser window with its toolbars.
const SCREENS = [[1280, 720], [1920, 1080], [2560, 1080], [1440, 900], [1024, 768], [1920, 960]];
for (const [width, height] of SCREENS) {
  test(`the stage fills a ${width}×${height} screen and every beat stays on it`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await openAt(page);
    const box = (await page.locator(".stage").boundingBox())!;
    expect([box.x, box.y, box.width, box.height].map(Math.round)).toEqual([0, 0, width, height]);
    expect(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight)).toBe(true);
    const ids = (await page.locator(".stage").getAttribute("data-ids"))!.split(" ");
    const outside: string[] = [];
    for (const id of ids) {
      await page.evaluate((id) => (location.hash = id), id);
      await expect(page.locator(".stage")).toHaveAttribute("data-beat", id);
      outside.push(
        ...(await page.evaluate(
          ([id, width, height]) =>
            [...document.querySelectorAll(".scene[data-active] *")]
              .filter((el) => el.checkVisibility({ opacityProperty: true, visibilityProperty: true }))
              .map((el) => [el, el.getBoundingClientRect()] as const)
              .filter(([, r]) => r.width > 0 && (r.left < -1 || r.top < -1 || r.right > Number(width) + 1 || r.bottom > Number(height) + 1))
              .map(([el]) => `${id} ${el.tagName} ${el.getAttribute("class") ?? ""}`),
          [id, width, height] as const,
        )),
      );
    }
    expect(outside).toEqual([]);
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
  await page.waitForTimeout(1500);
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

test("the commit rides the pipeline, also with reduced motion", async ({ browser }) => {
  const context = await browser.newContext({ reducedMotion: "reduce" });
  const page = await context.newPage();
  await openAt(page, "2.2");
  const xs = await sample(page, 1200, `document.querySelector(".commit").getBoundingClientRect().x`);
  expect(new Set(xs.map(Math.round)).size, `x: ${xs.join(" ")}`).toBeGreaterThan(5);
  await context.close();
});

test("the spread narrows in place: one curve per build, reshaped on each toggle", async ({ page }) => {
  await openAt(page, "2.3");
  const old = page.locator(".noise .dist.old");
  await expect(old).toHaveCount(1);
  const shapes = (await old.getAttribute("data-shapes"))!.split("|");
  expect(shapes).toHaveLength(4);
  expect(await old.getAttribute("d")).toBe(shapes[0]);
  await page.keyboard.press("ArrowRight");
  // In flight the curve is neither the wide nor the narrower shape.
  const known = await sample(page, 600, `${JSON.stringify(shapes)}.indexOf(document.querySelector(".noise .dist.old").getAttribute("d"))`);
  expect(known.some((i) => i === -1), `shape indices: ${known.join(" ")}`).toBe(true);
  await expect(old).toHaveAttribute("d", shapes[1], { timeout: 3000 });
  await openAt(page, "2.6");
  await expect(old).toHaveAttribute("d", shapes[3]);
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

// The scenes' own motion (each scene's hook): sampled mid-beat, then checked at rest.
test("a journey leg draws itself while a plane flies it", async ({ page }) => {
  await openAt(page, "1.2");
  await page.keyboard.press("ArrowRight");
  const offsets = await sample(page, 900, `parseFloat(getComputedStyle(document.querySelector('.leg[data-on="1.3"] .leg-out')).strokeDashoffset)`);
  expect(offsets.some((o) => o > 0.05 && o < 0.95), `offsets: ${offsets.join(" ")}`).toBe(true);
  const xs = await sample(page, 500, `document.querySelector(".journey-scene .plane").getBoundingClientRect().x`);
  expect(new Set(xs.map(Math.round)).size, `plane x: ${xs.join(" ")}`).toBeGreaterThan(3);
});

test("the failure-cost bars grow and their seconds count up to the exact value", async ({ page }) => {
  await openAt(page, "3.6");
  await page.keyboard.press("ArrowRight");
  const storm = `document.querySelector('.cost-bar[data-system="Storm"]')`;
  const widths = await sample(page, 1000, `${storm}.getBoundingClientRect().width`);
  const values = await sample(page, 1, `parseFloat(${storm}.parentElement.querySelector(".cost-value").textContent)`);
  expect(Math.min(...widths)).toBeLessThan(Math.max(...widths) * 0.9);
  expect(values[0]).toBeLessThan(440);
  await expect(page.locator(".cost-row").filter({ hasText: "Storm" }).locator(".cost-value")).toHaveText("440 s", { timeout: 4000 });
});

test("the strike crosses the unsupported line", async ({ page }) => {
  await openAt(page, "6.3");
  await page.keyboard.press("ArrowRight");
  const read = `(document.querySelector(".ai-ground .struck .line-text").style.getPropertyValue("--strike") || "-1")`;
  const strikes = await sample(page, 2000, read);
  expect(strikes.some((s) => s > 0.05 && s < 0.95), `--strike: ${strikes.join(" ")}`).toBe(true);
  // At rest the property is cleared and the stylesheet draws the whole line.
  await expect.poll(() => page.evaluate((read) => Number(new Function(`return ${read}`)()), read), { timeout: 4000 }).toBe(-1);
});

test("the threads draw in at the close", async ({ page }) => {
  await openAt(page, "6.7");
  await page.keyboard.press("ArrowRight");
  const offsets = await sample(page, 1200, `parseFloat(getComputedStyle(document.querySelector(".join-line")).strokeDashoffset)`);
  expect(offsets.some((o) => o > 0.05 * offsets[0] && o < 0.95 * offsets[0] && offsets[0] > 0), `offsets: ${offsets.join(" ")}`).toBe(true);
});

test("walking the whole talk quickly leaves every element at rest on the stylesheet", async ({ page }) => {
  test.setTimeout(60_000);
  await openAt(page, "0.1");
  const ids = (await page.locator(".stage").getAttribute("data-ids"))!.split(" ");
  for (let i = 1; i < ids.length; i++) {
    await page.keyboard.press("ArrowRight");
    await page.waitForTimeout(250);
  }
  await page.waitForTimeout(4000);
  // Inline styles GSAP may write; the AIRel bars' --w and Daisytuner's endless ride are meant to stay.
  const left = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement | SVGElement>(".scene *")]
      .filter((el) => !el.closest(".pipeline"))
      .filter((el) => ["opacity", "transform", "visibility", "stroke-dashoffset", "stroke-dasharray", "width", "color", "background-color", "--strike"].some((p) => el.style.getPropertyValue(p)) || el.getAttribute("transform"))
      .map((el) => `${el.tagName}.${el.getAttribute("class")}: ${el.getAttribute("style")} ${el.getAttribute("transform") ?? ""}`),
  );
  expect(left).toEqual([]);
});

// Fixes from the final review.
test("the ride lights each stage as the commit reaches it, not all at once", async ({ page }) => {
  await openAt(page, "2.2");
  await page.waitForTimeout(300);
  const lit = await page.locator(".stage-box rect").evaluateAll((rects) => rects.filter((r) => getComputedStyle(r).stroke === "rgb(88, 166, 255)").length);
  expect(lit).toBeLessThanOrEqual(2);
});

test("holding → (key repeat) moves one beat only", async ({ page }) => {
  await openAt(page, "0.1");
  for (let i = 0; i < 4; i++) await page.keyboard.down("ArrowRight");
  await page.keyboard.up("ArrowRight");
  await expect(page).toHaveURL(beatInUrl("0.2"));
});

test("a leaving journey card fades where it is, without a jump", async ({ page }) => {
  await openAt(page, "1.3");
  await page.waitForTimeout(300);
  const card = `document.querySelector('.journey-card[data-on="1.3"]')`;
  const rest = await page.evaluate(`${card}.getBoundingClientRect().top`);
  await page.keyboard.press("ArrowRight");
  const tops = await sample(page, 400, `getComputedStyle(${card}).visibility === "visible" ? ${card}.getBoundingClientRect().top : ${rest}`);
  expect(Math.max(...tops.map((t) => Math.abs(t - Number(rest)))), `tops: ${tops.join(" ")}`).toBeLessThan(1);
});
