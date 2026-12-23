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
  await expect(page).toHaveURL(beatInUrl("1.2"));
  for (const key of ["ArrowLeft", "PageUp"]) await page.keyboard.press(key);
  await expect(page).toHaveURL(beatInUrl("0.2"));
  await page.keyboard.press("Home");
  await expect(page).toHaveURL(beatInUrl("0.1"));
});

test("holding → never passes the last beat, ← never passes the first", async ({ page }) => {
  await openAt(page);
  for (let i = 0; i < 60; i++) await page.keyboard.press("ArrowRight");
  await expect(page).toHaveURL(beatInUrl("7.1"));
  await openAt(page, "0.1");
  await page.keyboard.press("ArrowLeft");
  await expect(page).toHaveURL(beatInUrl("0.1"));
});

test("a hash resumes at its beat, a bad hash starts at the beginning", async ({ page }) => {
  await openAt(page, "1.3");
  await expect(page.locator('[data-on="1.3"]').first()).toHaveAttribute("data-state", "on");
  await expect(page.locator('[data-on="1.4"]').first()).toHaveAttribute("data-state", "off");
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
  await openAt(page, "2.1b");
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

const HEADERS: Record<string, string> = {
  "1": "Professional journey: research, industry, academia",
  "2": "At Daisytuner: performance numbers you can trust",
  "3": "PhD at TU Munich: how reliable are stream processors?",
  "4": "An open problem: configuring stream processors",
  "5": "DEBS Grand Challenge: benchmarking Distributed streaming solutions, fairly",
  "6": "Building with GenAI and RAG",
};

test("every slide from 1 to 6 names its context in a header that stays for the whole slide", async ({ page }) => {
  await openAt(page, "0.2");
  await expect(page.locator(".slide-header:visible")).toHaveCount(0);
  for (const [scene, text] of Object.entries(HEADERS)) {
    const ids = (await page.locator(".stage").getAttribute("data-ids"))!.split(" ").filter((id) => id.split(".")[0] === scene);
    // Scene 2 opens with its own header (the test below); its main one holds from 2.2 to the end.
    for (const id of scene === "2" ? ["2.2", ids.at(-1)!] : [ids[0], ids.at(-1)!]) {
      await openAt(page, id);
      await expect(page.locator(".slide-header:visible"), id).toHaveText([text]);
    }
  }
  await openAt(page, "7.1");
  await expect(page.locator(".slide-header:visible")).toHaveCount(0);
});

test("Daisytuner's header names the optimizing on 2.1a–2.1b, then the trust it is about from 2.2 on", async ({ page }) => {
  for (const [beat, text] of [
    ["2.1a", "At Daisytuner: optimizing ML workloads"],
    ["2.1b", "At Daisytuner: optimizing ML workloads"],
    ["2.2", "At Daisytuner: performance numbers you can trust"],
    ["2.7", "At Daisytuner: performance numbers you can trust"],
  ]) {
    await openAt(page, beat);
    await expect(page.locator(".slide-header:visible"), beat).toHaveText([text]);
  }
});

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

test("the title types the name and subtitle, then four threads", async ({ page }) => {
  await openAt(page, "0.1");
  await expect(page.locator(".scene[data-active] h1")).toHaveText("Dr. Jawad Tahir");
  await expect(page.locator(".scene[data-active]").getByText("Researcher & Software Engineer")).toBeVisible();
  await expect(page.locator(".strip")).toBeHidden();
  await openAt(page, "0.2");
  for (const label of ["distributed systems", "performance benchmarking", "cloud-native systems", "GenAI / ML"]) {
    await expect(page.locator(".scene[data-active]").getByText(label)).toBeVisible();
  }
});

test("the cursor moves with the name as it types, and the subtitle follows the name", async ({ page }) => {
  await page.goto(TALK);
  const cursor = await sample(page, 600, `document.querySelector(".title-name .cursor").getBoundingClientRect().x`);
  expect(new Set(cursor.map(Math.round)).size, `cursor x: ${cursor.join(" ")}`).toBeGreaterThan(5);
  expect(cursor.at(-1)!).toBeGreaterThan(cursor[0] + 60);
  // While the name is still typing, the subtitle is not there yet.
  expect(Number(await page.evaluate(`getComputedStyle(document.querySelector(".title-sub")).opacity`))).toBeLessThan(0.1);
  await expect.poll(() => page.evaluate(`Number(getComputedStyle(document.querySelector(".title-sub")).opacity)`), { timeout: 4000 }).toBe(1);
});

test("the name types quickly: about 40 ms a letter, first letter to last", async ({ page }) => {
  await page.goto(TALK);
  // Per frame: the time and how many letters are typed.
  const frames = await page.evaluate(
    () =>
      new Promise<[number, number][]>((resolve) => {
        const out: [number, number][] = [];
        const until = performance.now() + 2500;
        const tick = () => {
          out.push([performance.now(), document.querySelectorAll(".title-name .tw:not(.is-hidden)").length]);
          if (performance.now() < until) requestAnimationFrame(tick);
          else resolve(out);
        };
        requestAnimationFrame(tick);
      }),
  );
  const total = await page.locator(".title-name .tw").count();
  const first = frames.find(([, n]) => n >= 1)!;
  const last = frames.find(([, n]) => n === total)!;
  expect(first, "typing starts").toBeDefined();
  expect(last, "typing ends").toBeDefined();
  const ms = last[0] - first[0];
  // 14 gaps at 40 ms is 560 ms; still visibly typed, not shown at once.
  expect(ms).toBeLessThan(700);
  expect(ms).toBeGreaterThan(350);
});

test("leaving the title, the four threads fly up into the strip", async ({ page }) => {
  await openAt(page, "0.2");
  await page.waitForTimeout(3500);
  const bar = `document.querySelector('.strip .thread[data-thread="ai"] i')`;
  const line = await page.evaluate(`document.querySelector('.metric[data-thread="ai"] path').getBoundingClientRect().top`);
  await page.keyboard.press("ArrowRight");
  const tops = await sample(page, 1600, `${bar}.getBoundingClientRect().top`);
  const rest = Number(await page.evaluate(`${bar}.getBoundingClientRect().top`));
  // It starts down where the title's line was and lands in the strip.
  expect(tops[0], `tops: ${tops.join(" ")}`).toBeGreaterThan(rest + 0.5 * (Number(line) - rest));
  expect(Math.abs(tops.at(-1)! - rest)).toBeLessThan(1);
  expect(new Set(tops.map(Math.round)).size).toBeGreaterThan(5);
});

test("the threads land in the strip before the journey map appears, so they never cross it", async ({ page }) => {
  await openAt(page, "0.2");
  await page.waitForTimeout(3500);
  await page.keyboard.press("ArrowRight");
  // Per frame: is any bar still in flight, and how visible are the journey scene and its header?
  const frames = await page.evaluate(
    () =>
      new Promise<[boolean, number, number][]>((resolve) => {
        const out: [boolean, number, number][] = [];
        const until = performance.now() + 2600;
        const tick = () => {
          const flying = [...document.querySelectorAll(".strip .thread i")].some((b) => getComputedStyle(b).transform !== "none");
          const map = Number(getComputedStyle(document.querySelector(".journey-scene")!).opacity);
          const header = Number(getComputedStyle(document.querySelector('.slide-header[data-for="1"]')!).opacity);
          out.push([flying, map, header]);
          if (performance.now() < until) requestAnimationFrame(tick);
          else resolve(out);
        };
        requestAnimationFrame(tick);
      }),
  );
  const inFlight = frames.filter(([flying]) => flying);
  expect(inFlight.length, "the bars fly").toBeGreaterThan(5);
  expect(Math.max(...inFlight.map(([, map, header]) => Math.max(map, header))), "nothing of the journey shows while they fly").toBeLessThan(0.05);
  expect(frames.at(-1)![1], "then the journey fades in").toBeGreaterThan(0.95);
});

test("the four threads draw one after another on one beat", async ({ page }) => {
  await openAt(page, "0.1");
  await page.keyboard.press("ArrowRight");
  const read = `[...document.querySelectorAll(".metric path")].map((p) => parseFloat(getComputedStyle(p).strokeDashoffset) || 0).join(",")`;
  const frames = (await page.evaluate(
    (read) => new Promise<string[]>((resolve) => {
      const out: string[] = [];
      const t0 = performance.now();
      const tick = () => { out.push(new Function(`return ${read}`)()); performance.now() - t0 < 900 ? requestAnimationFrame(tick) : resolve(out); };
      requestAnimationFrame(tick);
    }),
    read,
  )).map((f) => f.split(",").map(Number));
  expect(frames[0]).toHaveLength(4);
  // Some frame shows the first thread already drawing while the last has not started.
  expect(frames.some(([first, , , last]) => first < 0.9 && last > 0.99), frames.map((f) => f.join("/")).join(" ")).toBe(true);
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
  for (let i = 0; i < 7; i++) await page.keyboard.press("ArrowRight");
  await expect(page).toHaveURL(beatInUrl("1.6"));
  expect(await cspViolations(page)).toEqual([]);
  expect(external).toEqual([]);
});

test("no accessibility violations", async ({ browser }) => {
  const context = await browser.newContext({ reducedMotion: "reduce" });
  const page = await context.newPage();
  await openAt(page, "0.2");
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
  const card = scene.locator('.journey-card[data-on="1.3"]');
  await expect(card.getByText("Visiting Researcher")).toBeVisible();
  await expect(card.getByText(/gang scheduling/)).toBeVisible();
  await expect(card).not.toContainText("New York");
  await expect(page.locator(".strip")).toHaveAttribute("data-lit", "ds bench cloud");
  await openAt(page, "1.5");
  await expect(page.locator(".strip")).toHaveAttribute("data-lit", "ds ai");
  await expect(scene.getByText("Munich, Pre-PhD")).toBeVisible();
  await expect(card).toBeHidden();
  await openAt(page, "1.7");
  await expect(page.locator(".strip")).toHaveAttribute("data-lit", "ds bench cloud ai");
  await expect(scene.getByText("13 years · research, industry, academia")).toBeVisible();
  await expect(scene.getByText("9 papers at venues like VLDB, Middleware, DataEd and DEBS")).toBeVisible();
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

test("commits flow through the pipeline, also with reduced motion", async ({ browser }) => {
  const context = await browser.newContext({ reducedMotion: "reduce" });
  const page = await context.newPage();
  await openAt(page, "2.2");
  const xs = await sample(page, 2500, `[...document.querySelectorAll(".flow .commit")].reduce((sum, c) => sum + c.getBoundingClientRect().x, 0)`);
  expect(new Set(xs.map(Math.round)).size, `x: ${xs.join(" ")}`).toBeGreaterThan(5);
  await context.close();
});

test("the queue holds cards and each pool is three machines", async ({ page }) => {
  await openAt(page, "2.2");
  await expect(page.locator('.stage-box[data-step="queue"] .slot')).toHaveCount(3);
  await expect(page.locator('.stage-box[data-step="build"] .machine')).toHaveCount(3);
  await expect(page.locator('.stage-box[data-step="bench"] .machine')).toHaveCount(3);
});

for (const [width, height] of [[1280, 720], [1024, 768], [1920, 1080]]) {
  test(`2.1a shows the code as written; 2.1b puts the compiler's rewrite beside it at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const scene = page.locator('.scene[data-scene="2"]');
    const before = scene.locator(".dt-code .before");
    const after = scene.locator(".dt-code .after");
    await openAt(page, "2.1a");
    await expect(scene.locator("h2:visible")).toHaveText(["A compiler that makes code faster"]);
    await expect(before).toBeVisible();
    await expect(after).toBeHidden();
    await openAt(page, "2.1b");
    await expect(scene.locator("h2:visible")).toHaveText(["A compiler that makes code faster"]);
    await expect(before).toBeVisible();
    await expect(after).toBeVisible();
    // Side by side: the original on the left, dimmed; the rewrite to its right, in full; both on the screen.
    await expect.poll(() => before.evaluate((el) => Number(getComputedStyle(el).opacity))).toBeLessThan(0.7);
    await expect.poll(() => after.evaluate((el) => Number(getComputedStyle(el).opacity))).toBe(1);
    const b = (await before.boundingBox())!;
    const a = (await after.boundingBox())!;
    expect(a.x, "the rewrite is right of the original").toBeGreaterThanOrEqual(b.x + b.width);
    expect(Math.abs(a.y - b.y), "on the same row").toBeLessThan(2);
    const strip = (await page.locator(".strip").boundingBox())!;
    expect(a.x + a.width, "inside the slide's margins").toBeLessThanOrEqual(strip.x + strip.width + 1);
  });
}

test("the story's pieces travel visibly through the boxes, on a lane under the labels", async ({ page }) => {
  test.setTimeout(30_000);
  await openAt(page, "2.1b");
  await page.keyboard.press("ArrowRight");
  // Per frame: how many labels a visible piece covers, and which boxes hold a visible piece.
  const frames = await page.evaluate(
    () =>
      new Promise<[number, string[]][]>((resolve) => {
        const out: [number, string[]][] = [];
        const until = performance.now() + 12500;
        const meets = (a: DOMRect, b: DOMRect) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
        const tick = () => {
          const pieces = [...document.querySelectorAll(".pipeline .traffic :is(circle, rect)")]
            .filter((p) => Number(getComputedStyle(p).opacity) > 0.5 && p.getBoundingClientRect().width > 2)
            .map((p) => p.getBoundingClientRect());
          const labels = [...document.querySelectorAll(".pipeline .stage-box text")].map((t) => t.getBoundingClientRect());
          const covered = labels.filter((l) => pieces.some((p) => meets(p, l))).length;
          const holding = [...document.querySelectorAll<SVGGElement>(".pipeline .stage-box")]
            .filter((box) => {
              const r = box.querySelector("rect")!.getBoundingClientRect();
              return pieces.some((p) => p.left > r.left && p.right < r.right && p.top > r.top && p.bottom < r.bottom);
            })
            .map((box) => box.dataset.step!);
          out.push([covered, holding]);
          if (performance.now() < until) requestAnimationFrame(tick);
          else resolve(out);
        };
        requestAnimationFrame(tick);
      }),
  );
  expect(Math.max(...frames.map(([covered]) => covered)), "no piece covers a label").toBe(0);
  const seen = new Set(frames.flatMap(([, holding]) => holding));
  expect([...seen].sort()).toEqual(["actions", "analysis", "bench", "build", "code", "queue", "store"]);
});

test("on 2.2 one commit becomes a job card, then a package, then many runs", async ({ page }) => {
  test.setTimeout(30_000);
  await openAt(page, "2.1b");
  await page.keyboard.press("ArrowRight");
  const visible = (sel: string) => `[...document.querySelectorAll(".pipeline ${sel}")].filter((e) => Number(getComputedStyle(e).opacity) > 0.5).length`;
  const frames = await page.evaluate(
    ([card, pkg, runs, busy]) =>
      new Promise<number[][]>((resolve) => {
        const out: number[][] = [];
        const until = performance.now() + 13000;
        const tick = () => {
          out.push([card, pkg, runs, busy].map((read) => Number(new Function(`return (${read})`)())));
          if (performance.now() < until) requestAnimationFrame(tick);
          else resolve(out);
        };
        requestAnimationFrame(tick);
      }),
    [visible(".hero.card"), visible(".hero.package"), visible(".run"), `[...document.querySelectorAll('.pipeline .load[data-step="build"]')].filter((l) => l.getBBox().width * Number(getComputedStyle(l).opacity) > 1).length`] as const,
  );
  const first = (k: number, min = 1) => frames.findIndex((f) => f[k] >= min);
  expect(first(0), "a job card").toBeGreaterThan(-1);
  expect(first(1), "a package after the card").toBeGreaterThan(first(0));
  expect(first(2, 8), "many runs after the package").toBeGreaterThan(first(1));
  // Other commits keep the build pool's other machines busy at the same time.
  expect(Math.max(...frames.map((f) => f[3])), "build machines busy at once").toBeGreaterThanOrEqual(2);
  // The story ends with the card and package gone and the runs stacked in the analysis box.
  expect(frames.at(-1)!.slice(0, 3)).toEqual([0, 0, 12]);
});

test("on 2.3 the runs fall from the pipeline into the chart", async ({ page }) => {
  await openAt(page, "2.2");
  await page.waitForTimeout(500);
  await page.keyboard.press("ArrowRight");
  const chartTop = Number(await page.evaluate(`document.querySelector(".noise").getBoundingClientRect().top`));
  const tops = await sample(page, 1800, `(() => { const r = [...document.querySelectorAll(".run")].filter((e) => Number(getComputedStyle(e).opacity) > 0.5); return r.length ? Math.max(...r.map((e) => e.getBoundingClientRect().top)) : -1; })()`);
  const seen = tops.filter((t) => t >= 0);
  expect(seen.length, `tops: ${tops.join(" ")}`).toBeGreaterThan(5);
  expect(Math.max(...seen)).toBeGreaterThan(chartTop);
  await page.waitForTimeout(1500);
  await expect(page.locator(".run").first()).toHaveCSS("opacity", "0");
});

test("the flow is full on 2.2 and faint from 2.3 on", async ({ page }) => {
  await openAt(page, "2.2");
  await expect(page.locator(".pipeline .flow")).toHaveCSS("opacity", "1");
  await openAt(page, "2.4");
  await page.waitForTimeout(800);
  expect(Number(await page.locator(".pipeline .flow").evaluate((g) => getComputedStyle(g).opacity))).toBeLessThan(0.5);
  const xs = await sample(page, 2500, `[...document.querySelectorAll(".flow .commit")].reduce((sum, c) => sum + c.getBoundingClientRect().x, 0)`);
  expect(new Set(xs.map(Math.round)).size).toBeGreaterThan(5);
});

test("back on 2.2 the story does not replay: the flow runs at once", async ({ page }) => {
  await openAt(page, "2.3");
  await page.keyboard.press("ArrowLeft");
  await page.waitForTimeout(400);
  for (const sel of [".hero.card", ".hero.package", ".hero.commit"]) await expect(page.locator(`.pipeline ${sel}`)).toHaveCSS("opacity", "0");
  // The runs wait in the analysis box as a small histogram, where 2.2's story left them.
  const box = await page.locator('.stage-box[data-step="analysis"] > rect').boundingBox();
  const runs = await page.locator(".pipeline .run").evaluateAll((all) => all.map((r) => [Number(getComputedStyle(r).opacity), r.getBoundingClientRect().x, r.getBoundingClientRect().y]));
  for (const [opacity, x, y] of runs) {
    expect(opacity).toBe(1);
    expect(x).toBeGreaterThan(box!.x);
    expect(x).toBeLessThan(box!.x + box!.width);
    expect(y).toBeGreaterThan(box!.y);
    expect(y).toBeLessThan(box!.y + box!.height);
  }
  const xs = await sample(page, 2500, `[...document.querySelectorAll(".flow .commit")].reduce((sum, c) => sum + c.getBoundingClientRect().x, 0)`);
  expect(new Set(xs.map(Math.round)).size).toBeGreaterThan(5);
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

test("3.2: source and sink are stacks of three, and one bus joins them to every check", async ({ page }) => {
  await openAt(page, "3.2");
  for (const role of ["source", "sink"]) {
    await expect(page.locator(`.pg-arch [data-role="${role}"] rect.layer`)).toHaveCount(3);
    await expect(page.locator(`.pg-arch [data-role="${role}"] .node`)).toHaveCount(0);
  }
  // One bus, from the source to the sink.
  await expect(page.locator(".pg-arch .bus")).toHaveCount(1);
  const bus = (await page.locator(".pg-arch .bus").boundingBox())!;
  for (const role of ["source", "sink"]) {
    const front = (await page.locator(`.pg-arch [data-role="${role}"] rect.front`).boundingBox())!;
    const middle = front.x + front.width / 2;
    expect(middle, `the bus reaches the ${role}`).toBeGreaterThanOrEqual(bus.x - 2);
    expect(middle).toBeLessThanOrEqual(bus.x + bus.width + 2);
  }
  // Each check taps it, right above itself.
  const taps = await page.locator(".pg-arch .tap").evaluateAll((all) => all.map((t) => t.getBoundingClientRect().x + t.getBoundingClientRect().width / 2));
  expect(taps).toHaveLength(3);
  for (const check of await page.locator(".pg-arch .check").all()) {
    const box = (await check.locator("rect").boundingBox())!;
    expect(taps.some((x) => x > box.x && x < box.x + box.width), `${await check.textContent()} on the bus`).toBe(true);
  }
});

test("3.2: the events ride under the labels, never over them", async ({ page }) => {
  await openAt(page, "3.2");
  const frames = await page.evaluate(
    () =>
      new Promise<[number, number][]>((resolve) => {
        const out: [number, number][] = [];
        const until = performance.now() + 3000;
        const meets = (a: DOMRect, b: DOMRect) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
        const tick = () => {
          const dots = [...document.querySelectorAll(".pg-arch .flow circle")].map((d) => d.getBoundingClientRect());
          const labels = [...document.querySelectorAll(".pg-arch text")].map((t) => t.getBoundingClientRect());
          // A dot off the lane (say, parked at the drawing's corner before it starts) counts as one too.
          const lane = dots[0] ? dots[0].y : 0;
          const astray = dots.filter((d) => Math.abs(d.y - lane) > 2).length;
          out.push([labels.filter((l) => dots.some((d) => meets(d, l))).length + astray, dots[0]?.x ?? 0]);
          if (performance.now() < until) requestAnimationFrame(tick);
          else resolve(out);
        };
        requestAnimationFrame(tick);
      }),
  );
  expect(new Set(frames.map(([, x]) => Math.round(x))).size, "the events move").toBeGreaterThan(5);
  expect(Math.max(...frames.map(([covered]) => covered)), "no label covered").toBe(0);
});

test("3.2: the fault injector fades in last, with its wire", async ({ page }) => {
  await openAt(page, "3.1");
  await page.keyboard.press("ArrowRight");
  await expect(page.locator(".pg-arch .fault .wire-fault")).toHaveCount(1);
  const frames = await page.evaluate(
    () =>
      new Promise<[number, number, string][]>((resolve) => {
        const out: [number, number, string][] = [];
        const until = performance.now() + 5000;
        const fault = document.querySelector(".pg-arch .fault")!;
        const others = [...document.querySelectorAll(".pg-arch .build:not(.fault), .pg-arch .flow")];
        const tick = () => {
          out.push([Math.min(...others.map((o) => Number(getComputedStyle(o).opacity))), Number(getComputedStyle(fault).opacity), getComputedStyle(fault).transform]);
          if (performance.now() < until) requestAnimationFrame(tick);
          else resolve(out);
        };
        requestAnimationFrame(tick);
      }),
  );
  const allIn = frames.findIndex(([others]) => others > 0.95);
  const faultShows = frames.findIndex(([, fault]) => fault > 0.05);
  expect(allIn, "everything else arrives").toBeGreaterThan(-1);
  expect(faultShows, "the fault injector comes after everything else").toBeGreaterThan(allIn);
  expect(frames.at(-1)![1]).toBeGreaterThan(0.95);
  // A fade, not a pop: it never scales.
  expect(frames.filter(([, , transform]) => transform !== "none")).toEqual([]);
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

test("3.5c draws throughput only: no latency curve, the card keeps the 11×", async ({ page }) => {
  await openAt(page, "3.5c");
  await expect(page.locator(".pg-chart .curve.latency")).toHaveCount(0);
  await expect(page.locator(".pg-chart .legend .latency")).toHaveCount(0);
  await expect(page.locator('.fault-card[data-on="3.5c"]')).toContainText("up to 11×");
});

test("3.6–3.8 build one screen under one heading, Key Takeaways: reliability, then failure cost, then the paper", async ({ page }) => {
  const scene = page.locator('.scene[data-scene="3"]');
  const parts = [".pg-rel", ".pg-cost", ".pg-cards"];
  for (const [i, beat] of ["3.6", "3.7", "3.8"].entries()) {
    await openAt(page, beat);
    await expect(scene.locator("h2:visible")).toHaveText(["Key Takeaways"]);
    for (const [j, part] of parts.entries()) {
      if (j <= i) await expect(scene.locator(part)).toBeVisible();
      else await expect(scene.locator(part)).toBeHidden();
    }
  }
  // On the last beat the three parts share the screen without overlapping.
  const boxes = await Promise.all(parts.map(async (part) => (await scene.locator(part).boundingBox())!));
  const meets = (a: (typeof boxes)[0], b: (typeof boxes)[0]) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
  for (let a = 0; a < boxes.length; a++) for (let b = a + 1; b < boxes.length; b++) expect(meets(boxes[a], boxes[b]), `${parts[a]} and ${parts[b]}`).toBe(false);
});

for (const [width, height] of [[1280, 720], [1024, 768], [1920, 1080]]) {
  test(`3.8: the repo name DSPF-BM stays on one line at ${width}×${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await openAt(page, "3.8");
    const card = page.locator(".pg-cards > *").filter({ hasText: "DSPF-BM" });
    const lines = await card.evaluate((el) => {
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const at = node.textContent!.indexOf("DSPF-BM");
        if (at < 0) continue;
        const range = document.createRange();
        range.setStart(node, at);
        range.setEnd(node, at + "DSPF-BM".length);
        return new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size;
      }
      return -1;
    });
    expect(lines).toBe(1);
    expect(await card.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  });
}

test("3.8: the halving shows in red, and every card opens its page in a new tab", async ({ page }) => {
  await openAt(page, "3.8");
  const scene = page.locator('.scene[data-scene="3"]');
  const line = scene.locator(".pg-rel li").filter({ hasText: "2× producers" });
  const drop = line.locator(".pg-drop");
  await expect(drop).toHaveText("−50 %");
  await expect(drop).toHaveCSS("color", "rgb(255, 123, 114)");
  expect(await line.evaluate((el) => getComputedStyle(el).color)).not.toBe("rgb(255, 123, 114)");
  const cards = scene.locator(".pg-cards > a");
  await expect(cards).toHaveCount(3);
  await expect(scene.locator(".pg-cards > *")).toHaveCount(3);
  const pages = [
    ["STORM-4000", "https://issues.apache.org/jira/browse/STORM-4000"],
    ["VLDB vol. 18", "https://www.vldb.org/pvldb/vol18/p585-tahir.pdf"],
    ["github.com/jawadtahir/DSPF-BM", "https://github.com/jawadtahir/DSPF-BM"],
  ];
  for (const [i, [text, href]] of pages.entries()) {
    const card = cards.nth(i);
    await expect(card).toContainText(text);
    await expect(card).toHaveAttribute("href", href);
    await expect(card).toHaveAttribute("target", "_blank");
    await expect(card).toHaveAttribute("rel", "noopener");
    // All three look like links.
    await expect(card).toHaveCSS("color", "rgb(88, 166, 255)");
  }
});

test("3.4 is a run without faults: no failure phase until the first fault on 3.5a", async ({ page }) => {
  const scene = page.locator('.scene[data-scene="3"]');
  await openAt(page, "3.4");
  await expect(scene.locator("h2:visible")).toHaveText(["First, a run without faults"]);
  await expect(scene.locator(".failure-band")).toBeHidden();
  await expect(scene.locator(".phase:visible")).toHaveCount(0);
  await expect(scene.locator(".mark:visible")).toHaveCount(3);
  await expect(scene.locator(".pg-note:visible")).toHaveText(["schematic"]);
  for (const beat of ["3.5a", "3.5b", "3.5c"]) {
    await openAt(page, beat);
    await expect(scene.locator(".failure-band")).toBeVisible();
    await expect(scene.locator(".phase:visible")).toHaveText(["control", "failure", "recovery"]);
    await expect(scene.locator(".mark:visible")).toHaveCount(5);
    await expect(scene.locator(".pg-note:visible")).toHaveText(["curves follow the paper's Figures 8–9"]);
  }
});

test("2.3–2.7: old and new are named on their curves, and the names ride on the peaks", async ({ page }) => {
  const scene = page.locator('.scene[data-scene="2"]');
  /** The gap between each name's baseline and its curve's peak, in the drawing's units. */
  const gaps = `["old", "new"].map((name) => {
    const ys = document.querySelector(".noise .dist." + name).getAttribute("d").match(/ -?[\\d.]+(?= L| Z)/g).map(Number);
    return Math.min(...ys) - Number(document.querySelector(".noise .label-" + name).getAttribute("y"));
  })`;
  const read = () => page.evaluate((code) => new Function(`return ${code}`)() as number[], gaps);
  for (const beat of ["2.3", "2.4", "2.5", "2.6", "2.7"]) {
    await openAt(page, beat);
    await expect(scene.locator(".label-old")).toHaveText("old");
    await expect(scene.locator(".label-new")).toHaveText("new");
    await expect(scene.locator(".label-new")).toBeVisible();
    for (const gap of await read()) expect(Math.abs(gap - 16), beat).toBeLessThan(1);
  }
  await openAt(page, "2.3");
  await expect(scene.getByText("Which is better? Can't tell.")).toBeVisible();
  // While a toggle narrows the curves, the names stay on the peaks.
  await page.keyboard.press("ArrowRight");
  const moving = await sample(page, 1000, `Math.max(...${gaps}.map((gap) => Math.abs(gap - 16)))`);
  // The wide curves' tails are cropped, so a peak dips up to 4.4 below its straight path (of 32).
  expect(Math.max(...moving)).toBeLessThan(6);
});

test("the PGVal failure-cost bars scale with the seconds", async ({ page }) => {
  await openAt(page, "3.7");
  const width = async (system: string) => (await page.locator(`.cost-bar[data-system="${system}"]`).boundingBox())!.width;
  expect(await width("Storm")).toBeGreaterThan(5 * (await width("Kafka Streams")));
  expect(await width("Flink")).toBeGreaterThan(await width("Kafka Streams"));
  await expect(page.locator('.scene[data-scene="3"]').getByText("440 s")).toBeVisible();
});

/** Scene 4: one map of the configuration space carries all five beats. */
const config = (page: Page) => page.locator('.scene[data-scene="4"]');

test("4.1–4.5 share one map, beside the text and marked as an illustration", async ({ page }) => {
  for (const beat of ["4.1", "4.2", "4.3", "4.4", "4.5"]) {
    await openAt(page, beat);
    await expect(config(page).locator(".cfg-map"), beat).toBeVisible();
    await expect(config(page).getByText("illustration, not measured data"), beat).toBeVisible();
    const map = (await config(page).locator(".cfg-map").boundingBox())!;
    for (const text of await config(page).locator('.cfg-text > [data-state="on"]').all()) {
      const box = (await text.boundingBox())!;
      expect(box.x + box.width, beat).toBeLessThanOrEqual(map.x);
    }
  }
});

test("4.2 has five sliders and the peak moves with the workload; 4.3 brings the first samples", async ({ page }) => {
  await openAt(page, "4.1");
  await expect(config(page).locator(".sample:visible")).toHaveCount(0);
  await page.keyboard.press("ArrowRight");
  await expect(config(page).locator(".knobs li")).toHaveCount(5);
  await expect(config(page).locator(".cfg-map")).toHaveAttribute("data-workload", "a");
  await expect(config(page).locator(".cfg-map")).toHaveAttribute("data-workload", "b", { timeout: 8000 });
  await page.keyboard.press("ArrowRight");
  await expect(config(page).getByText("You told me your students were already working on it.")).toBeVisible();
  await expect(config(page).locator(".sample:visible")).toHaveCount(5);
});

test("4.4 plays the lab's search: 30 samples, 18 stopped, annealing reaches the best", async ({ page }) => {
  const scene = config(page);
  await openAt(page, "4.4");
  await expect(scene.locator(".cfg-paper")).toBeVisible();
  await expect(scene.getByText("Chen, Henning, Matteussi, Rabiser")).toBeVisible();
  await expect(scene.locator(".sample:visible")).toHaveCount(30);
  await expect(scene.locator(".sample.stopped")).toHaveCount(18);
  await expect(scene.locator(".anneal")).toHaveCount(6);
  await expect(scene.locator(".best")).toBeVisible();
  await expect(scene.locator(".cfg-gain")).toContainText("+23 %");
  await openAt(page, "4.5");
  await expect(scene.locator(".sample:visible")).toHaveCount(0);
  await expect(scene.locator(".cfg-paper")).toBeHidden();
});

test("4.5 adds failure cost and an agent that weighs both", async ({ page }) => {
  const scene = config(page);
  await openAt(page, "4.5");
  for (const label of ["observe", "configure", "reward"]) await expect(scene.locator(".cfg-loop").getByText(label)).toBeVisible();
  for (const end of ["short recovery", "fewer writes"]) await expect(scene.getByText(end)).toBeVisible();
  await expect(scene.locator(".cfg-map")).toHaveAttribute("data-failure", "on");
  await expect(page.locator(".strip")).toHaveAttribute("data-lit", "ds ai");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  await expect(scene.locator(".cfg-map")).toHaveAttribute("data-failure", "off");
  await expect(scene.locator(".sample:visible")).toHaveCount(5);
});

test("scene 4 played fast ends as a jump does", async ({ page }) => {
  const dots = () => config(page).locator(".cfg-map .cell").evaluateAll((cells) => cells.map((c) => `${c.getAttribute("r")} ${c.getAttribute("fill")} ${c.getAttribute("opacity")}`));
  await openAt(page, "4.5");
  const jumped = await dots();
  expect(jumped).toHaveLength(736);
  await openAt(page, "4.1");
  for (let i = 0; i < 4; i++) await page.keyboard.press("ArrowRight");
  await expect(page).toHaveURL(beatInUrl("4.5"));
  await expect.poll(dots, { timeout: 10_000 }).toEqual(jumped);
});

test("scene 4 fits its stage at both screen sizes", async ({ page }) => {
  for (const [width, height] of [[1280, 720], [1920, 1080]]) {
    await page.setViewportSize({ width, height });
    for (const beat of ["4.1", "4.2", "4.3", "4.4", "4.5"]) {
      await openAt(page, beat);
      await expect(config(page).locator(".cfg-figure")).toBeVisible();
      for (const el of await config(page).locator('.cfg-text > [data-state="on"], .cfg-figure').all()) {
        const box = (await el.boundingBox())!;
        expect(box.y + box.height, `${beat} at ${height}`).toBeLessThanOrEqual(height * 0.955);
        expect(box.x + box.width, `${beat} at ${width}`).toBeLessThanOrEqual(width * 0.945);
      }
    }
  }
});

/** Scene 5's old platform and its successor share one figure (5.2a–5.4). */
const challenger = (page: Page) => page.locator('.scene[data-scene="5"]');
type Box = { x: number; y: number; width: number; height: number };
const within = (inner: Box, outer: Box) =>
  inner.x >= outer.x - 1 && inner.y >= outer.y - 1 && inner.x + inner.width <= outer.x + outer.width + 1 && inner.y + inner.height <= outer.y + outer.height + 1;
const meet = (a: Box, b: Box) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

for (const [width, height] of [[1280, 720], [1920, 1080]]) {
  test(`5.1: teams around the world send to Challenger in Munich, at ${width}×${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await openAt(page, "5.1");
    const map = challenger(page).locator(".world-map");
    const frame = (await map.boundingBox())!;
    expect(within(frame, { x: 0, y: 0, width, height }), "the map fits the screen").toBe(true);
    await expect(map.locator(".hub-label")).toHaveText("Challenger");
    // Where the dots sit on the map's equirectangular frame, read back as degrees.
    const [west, north, scale] = (await map.getAttribute("data-frame"))!.split(" ").map(Number);
    const place = (el: Element) => [Number(el.getAttribute("cx")), Number(el.getAttribute("cy"))];
    const degrees = ([x, y]: number[]) => ({ lat: north - y / scale, lon: west + x / scale });
    const hub = degrees(await map.locator(".hub").evaluate(place));
    expect(hub.lat).toBeCloseTo(48.1, 0);
    expect(hub.lon).toBeCloseTo(11.6, 0);
    const teams = (await Promise.all((await map.locator(".world-team").all()).map((team) => team.evaluate(place)))).map(degrees);
    expect(teams).toHaveLength(12);
    const parts: Record<string, (t: { lat: number; lon: number }) => boolean> = {
      "North America": (t) => t.lon < -50 && t.lat > 15,
      "South America": (t) => t.lon < -30 && t.lat < 12,
      Africa: (t) => t.lon > -20 && t.lon < 52 && t.lat < 35,
      Asia: (t) => t.lon > 60 && t.lat > 0,
      Australia: (t) => t.lon > 110 && t.lat < -10,
    };
    for (const [part, holds] of Object.entries(parts)) expect(teams.some(holds), part).toBe(true);
    // Every team's arc ends at Challenger; no team is named.
    await expect(map.locator(".world-arc")).toHaveCount(12);
    const [hx, hy] = await map.locator(".hub").evaluate(place);
    for (const arc of await map.locator(".world-arc").all()) {
      const end = await arc.evaluate((path: SVGPathElement) => {
        const { x, y } = path.getPointAtLength(path.getTotalLength());
        return { x, y };
      });
      expect(Math.hypot(end.x - hx, end.y - hy)).toBeLessThan(1);
    }
    await expect(map.locator("text")).toHaveCount(1);
    const label = (await map.locator(".hub-label").boundingBox())!;
    for (const team of await map.locator(".world-team").all()) expect(meet((await team.boundingBox())!, label), "a team under the label").toBe(false);
  });
}

test("5.2a: Challenger is the frame around its API, storage and our infrastructure, where we create the VMs", async ({ page }) => {
  await openAt(page, "5.2a");
  const scene = challenger(page);
  await expect(scene.locator("h2:visible")).toHaveText(["Challenger"]);
  await expect(scene.locator(".ch-arch .core")).toHaveCount(0);
  const frame = (await scene.locator(".ch-frame").boundingBox())!;
  for (const part of ["api", "store", "runtime"]) {
    expect(within((await scene.locator(`.ch-part[data-part="${part}"] .part-box`).boundingBox())!, frame), part).toBe(true);
  }
  await expect(scene.getByText("our infrastructure: one VM per team")).toBeVisible();
  await expect(scene.getByText(/own VMs/)).toHaveCount(0);
  // One VM per team, inside our infrastructure, with the team's solution in it.
  const runtime = (await scene.locator('.ch-part[data-part="runtime"] .part-box').boundingBox())!;
  await expect(scene.locator(".vm-block")).toHaveCount(5);
  await expect(scene.locator(".vm-team")).toHaveCount(5);
  // Each VM is set up: ssh, install, deploy, all done. Nothing has reached the storage yet.
  for (const step of ["ssh", "install", "deploy"]) await expect(scene.locator(".step:visible").filter({ hasText: step })).toHaveCount(5);
  await expect(scene.locator(".step .tick")).toHaveCount(15);
  for (const tick of await scene.locator(".step .tick").all()) await expect(tick).toHaveCSS("fill", "rgb(63, 185, 80)");
  await expect(scene.locator(".db-row:visible")).toHaveCount(0);
  for (const vm of await scene.locator(".ch-arch .vm").all()) expect(within((await vm.boundingBox())!, runtime)).toBe(true);
});

test("5.2b: one benchmark run plays its calls between a VM and the API, and each result lands in storage", async ({ page }) => {
  test.setTimeout(40_000);
  await openAt(page, "5.2a");
  await page.waitForTimeout(500);
  await page.keyboard.press("ArrowRight");
  await expect(page.locator(".stage")).toHaveAttribute("data-beat", "5.2b");
  type Frame = { ys: number[]; rows: number; call: string; overLabel: number };
  const frames = await page.evaluate(
    () =>
      new Promise<Frame[]>((resolve) => {
        const out: Frame[] = [];
        const until = performance.now() + 14000;
        const shown = (el: Element) => getComputedStyle(el).visibility !== "hidden" && Number(getComputedStyle(el).opacity) > 0.5;
        const tick = () => {
          const arch = document.querySelector(".ch-arch")!;
          const dots = [...arch.querySelectorAll(".call")].filter(shown).map((d) => d.getBoundingClientRect());
          const labels = [...arch.querySelectorAll(".part, .slot-name, .frame-label, .call-name")].filter(shown).map((t) => t.getBoundingClientRect());
          out.push({
            ys: dots.map((r) => r.y + r.height / 2),
            rows: [...arch.querySelectorAll(".db-row")].filter(shown).length,
            call: [...arch.querySelectorAll(".call-name")].filter(shown).map((t) => t.textContent).join(","),
            overLabel: dots.filter((r) => labels.some((l) => r.left < l.right && l.left < r.right && r.top < l.bottom && l.top < r.bottom)).length,
          });
          // Done once the last call has ridden, or after the limit.
          const ended = out.some((f) => f.call === "end") && dots.length === 0;
          if (!ended && performance.now() < until) requestAnimationFrame(tick);
          else resolve(out);
        };
        requestAnimationFrame(tick);
      }),
  );
  const moving = frames.filter((f) => f.ys.length > 0);
  expect(moving.length, "call dots ride").toBeGreaterThan(20);
  expect(Math.max(...frames.map((f) => f.overLabel)), "dots over a label").toBe(0);
  const steps = moving.slice(1).map((f, i) => f.ys[0] - moving[i].ys[0]);
  expect(steps.some((d) => d < -1), "up to the API").toBe(true);
  expect(steps.some((d) => d > 1), "back down to the VM").toBe(true);
  const names = [...new Set(frames.map((f) => f.call).filter(Boolean))];
  for (const name of ["create", "start", "next-batch", "batch", "result", "end"]) expect(names, name).toContain(name);
  expect(frames[0].rows).toBe(0);
  expect(frames.at(-1)!.rows).toBe(3);
});

const PAINS = [
  { beat: "5.2c", part: "api", tags: ["> 50 % don't know gRPC"] },
  { beat: "5.2d", part: "store", tags: ["schema changes yearly"] },
  { beat: "5.2e", part: "runtime", tags: ["VMs cap the number of participants", "manual setup"] },
  { beat: "5.2f", part: "runtime", tags: [] },
];

test("5.2c–5.2f: each press breaks one part; its red tag lands in that part and stays, the other parts dim", async ({ page }) => {
  const scene = challenger(page);
  for (const [i, { beat, part }] of PAINS.entries()) {
    await openAt(page, beat);
    await expect(scene.locator("h2:visible")).toHaveText(["Challenger"]);
    await expect(scene.locator(".pain:visible")).toHaveText(PAINS.slice(0, i + 1).flatMap((p) => p.tags));
    for (const { part: tagged, tags } of PAINS.slice(0, i + 1)) {
      const box = (await scene.locator(`.ch-part[data-part="${tagged}"] .part-box`).boundingBox())!;
      for (const text of tags) expect(within((await scene.locator(".pain").filter({ hasText: text }).boundingBox())!, box), text).toBe(true);
    }
    for (const other of ["api", "store", "runtime"]) {
      const opacity = await scene.locator(`.ch-part[data-part="${other}"]`).evaluate((el) => Number(getComputedStyle(el).opacity));
      if (other === part) expect(opacity, `${beat}: ${other}`).toBe(1);
      else expect(opacity, `${beat}: ${other}`).toBeLessThan(0.6);
    }
    if (beat === "5.2f") await expect(scene.locator(".untested")).toContainText("never tested");
    else await expect(scene.locator(".untested")).toBeHidden();
  }
});

test("5.2c: six of ten developers stay outside the API", async ({ page }) => {
  await openAt(page, "5.2c");
  const scene = challenger(page);
  const api = (await scene.locator('.ch-part[data-part="api"] .part-box').boundingBox())!;
  const frame = (await scene.locator(".ch-frame").boundingBox())!;
  const devs = await Promise.all((await scene.locator(".dev").all()).map(async (dev) => (await dev.boundingBox())!));
  expect(devs).toHaveLength(10);
  expect(devs.filter((dev) => within(dev, api))).toHaveLength(4);
  expect(devs.filter((dev) => dev.x + dev.width < frame.x)).toHaveLength(6);
});

test("5.2d–5.2e: the new field sticks out of the table; the VMs are full, one setup stalls, two teams wait outside", async ({ page }) => {
  const scene = challenger(page);
  await openAt(page, "5.2d");
  const table = (await scene.locator(".db-table").boundingBox())!;
  const field = (await scene.locator(".record .new-field").boundingBox())!;
  expect(field.x).toBeGreaterThanOrEqual(table.x + table.width - 1);
  await expect(scene.locator(".script")).toHaveCount(3);
  await openAt(page, "5.2e");
  await expect(scene.getByText("fixed resources", { exact: true })).toBeVisible();
  await expect(scene.getByText(/50 GB/)).toHaveCount(0);
  await expect(scene.locator(".tick.stalled")).toHaveCount(1);
  await expect(scene.locator(".tick.stalled")).toHaveCSS("fill", "rgb(255, 123, 114)");
  const frame = (await scene.locator(".ch-frame").boundingBox())!;
  await expect(scene.locator(".waiting")).toHaveCount(2);
  for (const team of await scene.locator(".waiting").all()) {
    const t = (await team.boundingBox())!;
    expect(t.x + t.width).toBeLessThan(frame.x);
  }
});

test("5.3c: a solution that finished its benchmark leaves the cluster, and a waiting participant takes its place", async ({ page }) => {
  test.setTimeout(30_000);
  await openAt(page, "5.3b");
  await page.keyboard.press("ArrowRight");
  // Sampled while it plays: the finished solution's container and the newcomer's, in the same slot.
  const seen = await page.evaluate(
    () =>
      new Promise<string[]>((resolve) => {
        const out: string[] = [];
        const until = performance.now() + 12000;
        const opacity = (sel: string) => Number(getComputedStyle(document.querySelector(sel)!).opacity);
        const tick = () => {
          const state = `${opacity(".finishing") > 0.9 ? "old" : opacity(".finishing") < 0.1 ? "-" : "~"}${opacity(".container.newcomer") > 0.9 ? "new" : opacity(".container.newcomer") < 0.1 ? "-" : "~"}`;
          if (out.at(-1) !== state) out.push(state);
          if (state !== "-new" && performance.now() < until) requestAnimationFrame(tick);
          else resolve(out);
        };
        requestAnimationFrame(tick);
      }),
  );
  const steps = seen.filter((state) => !state.includes("~"));
  expect(steps).toEqual(["--", "old-", "--", "-new"]);
});

test("5.2a–5.4: no label of the figure is left in SVG's default black, and the parts' names are the largest", async ({ page }) => {
  for (const beat of ["5.2a", "5.2f", "5.3a", "5.3b", "5.3c", "5.4"]) {
    await openAt(page, beat);
    const labels = await challenger(page).locator(".ch-arch text").evaluateAll((els) => els.map((el) => ({ text: el.textContent, part: el.classList.contains("part"), fill: getComputedStyle(el).fill, size: parseFloat(getComputedStyle(el).fontSize) })));
    expect(labels.filter((label) => label.fill === "rgb(0, 0, 0)").map((label) => label.text), beat).toEqual([]);
    const parts = labels.filter((label) => label.part).map((label) => label.size);
    expect(Math.min(...parts)).toBeGreaterThan(Math.max(...labels.filter((label) => !label.part).map((label) => label.size)));
  }
});

const FIXES = ["any HTTP client works", "no migrations", "more participants fit", "deployed from a YAML"];

test("5.3a–5.3c: one solution per press; what is not fixed yet stays old and red", async ({ page }) => {
  const scene = challenger(page);
  const [oldParts, newParts] = [["gRPC", "PostgreSQL", "our infrastructure: one VM per team"], ["REST", "MongoDB", "our infrastructure: containers on Kubernetes"]];
  const pains = ["> 50 % don't know gRPC", "schema changes yearly", "VMs cap the number of participants", "manual setup"];
  for (const [i, beat] of ["5.3a", "5.3b", "5.3c"].entries()) {
    await openAt(page, beat);
    const fixed = i === 2 ? 4 : i + 1;
    await expect(scene.locator("h2:visible")).toHaveText(["Challenger 2.0"]);
    await expect(scene.locator(".part:visible")).toHaveText([...newParts.slice(0, i + 1), ...oldParts.slice(i + 1)]);
    await expect(scene.locator(".part-new:visible")).toHaveCount(i + 1);
    await expect(scene.locator(".fixed:visible")).toHaveText(FIXES.slice(0, fixed));
    await expect(scene.locator(".pain:visible")).toHaveText(pains.slice(fixed));
    await expect(scene.locator(".db-table")).toBeVisible({ visible: i < 1 });
    await expect(scene.locator(".vms")).toBeVisible({ visible: i < 2 });
    await expect(scene.locator(".waiting").first()).toBeVisible({ visible: i < 2 });
    await expect(scene.locator(".done")).toBeVisible({ visible: i === 2 });
    await expect(scene.locator(".untested")).toBeVisible();
  }
});

test("5.3c: every part is fixed in place and its tag is green; fault testing is fixed on 5.4", async ({ page }) => {
  const scene = challenger(page);
  await openAt(page, "5.3c");
  await expect(scene.locator("h2:visible")).toHaveText(["Challenger 2.0"]);
  for (const text of ["REST", "MongoDB", "our infrastructure: containers on Kubernetes"]) await expect(scene.getByText(text, { exact: true })).toBeVisible();
  await expect(scene.locator(".pain:visible")).toHaveCount(0);
  await expect(scene.locator(".fixed:visible")).toHaveText(FIXES);
  await expect(scene.locator(".untested")).toBeVisible();
  // All ten developers are in; the cluster is full, and the finished solution has left it.
  const api = (await scene.locator('.ch-part[data-part="api"] .part-box').boundingBox())!;
  const devs = await Promise.all((await scene.locator(".dev-in").all()).map(async (dev) => (await dev.boundingBox())!));
  expect(devs.filter((dev) => within(dev, api))).toHaveLength(10);
  await expect(scene.locator(".container-team")).toHaveCount(8);
  await expect(scene.locator(".done-label")).toHaveText("finished");
  const gone = (await scene.locator(".done circle").boundingBox())!;
  expect(gone.x + gone.width).toBeLessThan((await scene.locator(".ch-frame").boundingBox())!.x);
  await expect(scene.locator(".waiting").first()).toBeHidden();

  await openAt(page, "5.4");
  await expect(scene.locator(".untested")).toBeHidden();
  await expect(scene.locator(".fixed:visible")).toHaveText([...FIXES, "fault tolerance, tested"]);
  const fault = scene.locator(".ch-fault");
  await expect(fault).toContainText("fault injection");
  await expect(fault.locator(".fault-tool")).toHaveText("Chaos Mesh");
});

test("5.2–5.4: pressing on mid-animation, and going back, land on the beat's own state", async ({ page }) => {
  test.setTimeout(40_000);
  const scene = challenger(page);
  await openAt(page, "5.2a");
  await page.waitForTimeout(300);
  for (const beat of ["5.2b", "5.2c", "5.2d", "5.2e", "5.2f", "5.3a", "5.3b", "5.3c"]) {
    await page.keyboard.press("ArrowRight");
    await expect(page.locator(".stage")).toHaveAttribute("data-beat", beat);
    await page.waitForTimeout(250);
  }
  // 5.3c plays out: the reds go, the greens come.
  await expect(scene.locator(".fixed:visible")).toHaveText(FIXES);
  await expect(scene.locator(".pain:visible")).toHaveCount(0, { timeout: 15_000 });
  await page.waitForTimeout(3000);
  const left = await scene.locator(".ch-arch svg *").evaluateAll((els) => els.filter((el) => /opacity|visibility|transform:|stroke/.test(el.getAttribute("style") ?? "")).length);
  expect(left, "inline styles left over").toBe(0);
  await page.keyboard.press("ArrowLeft");
  await expect(page.locator(".stage")).toHaveAttribute("data-beat", "5.3b");
  await expect(scene.locator(".fixed:visible")).toHaveText(FIXES.slice(0, 2));
  await expect(scene.locator(".pain:visible")).toHaveCount(2);
});

for (const [width, height] of [[1280, 720], [1920, 1080], [1024, 768]]) {
  test(`5.2a–5.4 fit at ${width}×${height}, and no two labels overlap`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    for (const beat of ["5.2a", "5.2b", "5.2c", "5.2d", "5.2e", "5.2f", "5.3a", "5.3b", "5.3c", "5.4"]) {
      await openAt(page, beat);
      const frame = (await challenger(page).locator(".ch-frame").boundingBox())!;
      expect(within(frame, { x: 0, y: 0, width, height }), beat).toBe(true);
      const labels = await challenger(page).locator(".ch-arch text:visible").all();
      const boxes = await Promise.all(labels.map(async (label) => ({ text: await label.textContent(), box: (await label.boundingBox())!, seen: await label.evaluate((el) => Number(getComputedStyle(el).opacity) > 0) })));
      const seen = boxes.filter((b) => b.seen);
      for (let a = 0; a < seen.length; a++) for (let b = a + 1; b < seen.length; b++) expect(meet(seen[a].box, seen[b].box), `${beat}: "${seen[a].text}" and "${seen[b].text}"`).toBe(false);
    }
  });
}

test("5.5 follows with the finish times, the 1-core VM slowest", async ({ page }) => {
  await openAt(page, "5.5");
  const bars = challenger(page).locator(".finish-bar");
  await expect(bars).toHaveCount(8);
  const heights = await bars.evaluateAll((els) => els.map((el) => ({ id: `${el.getAttribute("data-kind")}-${el.getAttribute("data-cores")}`, h: el.getBoundingClientRect().height })));
  const tallest = heights.reduce((a, b) => (b.h > a.h ? b : a));
  expect(tallest.id).toBe("vm-1");
});

for (const [width, height] of [[1280, 720], [1024, 768], [1920, 1080], [2560, 1080]]) {
  test(`5.5–5.6 build one screen under one heading at ${width}x${height}: the finish times, then the outcomes below`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const scene = page.locator('.scene[data-scene="5"]');
    const chart = scene.locator(".ch-finish svg");
    const outcomes = scene.locator(".ch-outcomes");
    for (const beat of ["5.5", "5.6"]) {
      await openAt(page, beat);
      await expect(scene.locator("h2:visible")).toHaveText(["Containers finish faster"]);
      await expect(chart).toBeVisible();
      if (beat === "5.5") await expect(outcomes).toBeHidden();
      else await expect(outcomes).toBeVisible();
    }
    // On 5.6: the outcomes sit in one row under the chart, and all of it fits on the screen.
    // The chart as drawn (its box can be taller than its drawing): down to the core counts.
    const drawn = await scene.locator(".ch-finish .cores").evaluateAll((els) => Math.max(...els.map((el) => el.getBoundingClientRect().bottom)));
    const c = { ...(await chart.boundingBox())!, height: 0 };
    c.y = drawn;
    // The slide's text margins: as wide as the thread strip.
    const area = (await page.locator(".strip").boundingBox())!;
    const items = await Promise.all((await outcomes.locator("li").all()).map(async (li) => (await li.boundingBox())!));
    expect(items).toHaveLength(2);
    await expect(scene.getByText("challenge2025.debs.org")).toHaveCount(0);
    for (const item of items) {
      expect(item.y, "under the chart").toBeGreaterThanOrEqual(c.y + c.height - 1);
      expect(Math.abs(item.y - items[0].y), "in one row").toBeLessThan(2);
      expect(item.y + item.height, "on the screen").toBeLessThanOrEqual(height);
      expect(item.x + item.width, "inside the slide's margins").toBeLessThanOrEqual(area.x + area.width + 1);
    }
    // Right under the chart, not pushed to the bottom of the screen.
    expect(items[0].y - (c.y + c.height), "close under the chart").toBeLessThan(height * 0.08);
  });
}

/** Scene 6 is one figure (6.1–6.4), then the zoom into its GPU (6.5). */
const airel = (page: Page) => page.locator('.scene[data-scene="6"]');

test("6.1–6.2: the profile is built from uploads first; then a posting arrives and is matched", async ({ page }) => {
  const scene = airel(page);
  await openAt(page, "6.1");
  await expect(scene.locator("h2:visible")).toHaveText(["A job-hunting agent"]);
  await expect(scene.locator(".ai-story .ai-label")).toHaveText("AIRel · on my own Kubernetes cluster");
  await expect(scene.locator(".ai-store .ai-title")).toHaveText("profile");
  await expect(scene.locator(".doc-in text")).toHaveText(["CV", "papers", /code\s*repos/]);
  // Every source is broken into its share of the chunks.
  const flights = await scene.locator(".chunk").evaluateAll((els) => els.map((el) => el.getAttribute("data-from-y")));
  expect(new Set(flights).size).toBe(3);
  await expect(scene.locator(".q-piece").first()).toBeHidden();
  await expect(scene.locator(".ai-posting")).toBeHidden();
  await expect(scene.locator(".ai-match")).toBeHidden();
  const frame = (await scene.locator(".ai-frame").boundingBox())!;
  const large = (await scene.locator(".ai-store > .ai-box").boundingBox())!;
  expect(within(large, frame), "profile, 6.1").toBe(true);
  await openAt(page, "6.2");
  await expect(scene.locator(".ai-posting")).toBeVisible();
  for (const box of [".ai-store", ".ai-match"]) expect(within((await scene.locator(`${box} > .ai-box`).boundingBox())!, frame), box).toBe(true);
  // The profile makes room for the match.
  expect((await scene.locator(".ai-store > .ai-box").boundingBox())!.width).toBeLessThan(large.width);
  // The requirements it judges are the posting's.
  expect(await scene.locator(".req-name").allTextContents()).toEqual(await scene.locator(".posting-line").allTextContents());
  await expect(scene.locator(".verdict")).toHaveText(["met", "met", "partial", "not met"]);
  // A requirement that is not met has no evidence.
  expect(await scene.locator(".req").evaluateAll((rows) => rows.map((row) => row.querySelectorAll(".evidence").length > 0))).toEqual([true, true, true, false]);
});

test("6.1: the question is asked and folds into the profile without another press", async ({ page }) => {
  await openAt(page, "5.6");
  await page.keyboard.press("ArrowRight");
  const frames = await sample(page, 7000, `[".q-key", ".ai-frame", ".chunk"].reduce((bits, name, i) => {
    const style = getComputedStyle(document.querySelector(name));
    const drawn = name !== ".ai-frame" || parseFloat(style.strokeDashoffset || "0") === 0;
    return bits + (style.visibility !== "hidden" && Number(style.opacity) > 0.9 && drawn ? 1 << i : 0);
  }, 0)`);
  expect(frames.some((bits) => bits === 1), `the question alone: ${frames.join(" ")}`).toBe(true);
  expect(frames.at(-1), "then the frame and the chunks, without the question").toBe(6);
  await expect(page).toHaveURL(beatInUrl("6.1"));
});

/** Where a wire of scene 6 starts and ends, in the figure's units. */
const wireEnds = (page: Page, selector: string) =>
  airel(page).locator(selector).evaluate((el) => {
    const path = el as SVGPathElement;
    return [0, path.getTotalLength()].map((at) => { const { x, y } = path.getPointAtLength(at); return { x, y }; });
  });

test("6.3: the cloud LLM writes, each line cites its source, and the one without is struck; nothing fails yet", async ({ page }) => {
  const scene = airel(page);
  await openAt(page, "6.3");
  await expect(scene.locator(".cv-line:visible")).toHaveCount(2);
  await expect(scene.locator(".cv-line:visible").first()).toContainText("[E2]");
  await expect(scene.locator(".cv-line.struck:visible")).toContainText("no source");
  await expect(scene.locator(".tier.down text:visible")).toHaveText(["cloud LLM", "writing"]);
  await expect(scene.locator(".tier.up text:visible")).toHaveText(["my own GPU", "standby"]);
  await expect(scene.locator(".tier.down rect")).toHaveCSS("stroke", "rgb(210, 168, 255)");
  await expect(scene.locator(".dead-wire")).toBeHidden();
  await expect(scene.getByRole("link")).toHaveCount(0);
  // The cloud LLM is outside the owner's cluster, the GPU inside it; the live wire runs level to the cloud.
  const frame = (await scene.locator(".ai-frame").boundingBox())!;
  expect(within((await scene.locator(".tier.up rect").boundingBox())!, frame), "the own GPU is in the cluster").toBe(true);
  expect(meet((await scene.locator(".tier.down rect").boundingBox())!, frame), "the cloud LLM is not").toBe(false);
  const [start, end] = await wireEnds(page, ".live-wire");
  expect(Math.abs(start.y - end.y)).toBeLessThan(0.1);
  // It writes both documents: two sheets, one behind the other.
  await expect(scene.locator(".ai-cv > .ai-title")).toHaveText("CV + cover letter");
  await expect(scene.locator(".ai-cv > .ai-box")).toHaveCount(2);
});

test("6.4: the cloud LLM is out, the own GPU has taken over and finishes; then the match page's button", async ({ page }) => {
  const scene = airel(page);
  await openAt(page, "6.4");
  await expect(scene.locator("h2:visible")).toHaveText(["Failover: my own GPU takes over"]);
  await expect(scene.locator(".tier.down text:visible")).toHaveText(["cloud LLM", "outage"]);
  await expect(scene.locator(".tier.up text:visible")).toHaveText(["my own GPU", "Ollama takes over"]);
  await expect(scene.locator(".tier.down rect")).toHaveCSS("stroke", "rgb(255, 123, 114)");
  await expect(scene.locator(".cv-line:visible")).toHaveCount(3);
  await expect(scene.locator(".cv-line:visible").last()).toContainText("[P4]");
  // Both wires meet the CV at the same point; the live one now ends at the GPU.
  const [dead, live] = [await wireEnds(page, ".dead-wire"), await wireEnds(page, ".live-wire")];
  expect(live[0]).toEqual(dead[0]);
  expect(live[1].y).toBeGreaterThan(dead[1].y);
  const gpu = (await scene.locator(".tier.up rect").boundingBox())!;
  const frame = (await scene.locator(".ai-frame").boundingBox())!;
  const match = scene.getByRole("link", { name: "Try my match page" });
  await expect(match).toBeVisible();
  await expect(match).toHaveAttribute("href", "https://airel.jawadtahir.de/p/jawad/match");
  await expect(match).toHaveAttribute("target", "_blank");
  await expect(match).toHaveAttribute("rel", "noopener");
  // The button stands to the left of AIRel's frame, on one line, level with the GPU.
  const button = (await match.locator("rect").boundingBox())!;
  expect(button.x + button.width).toBeLessThan(frame.x);
  expect(Math.abs(button.y + button.height / 2 - (gpu.y + gpu.height / 2))).toBeLessThan(1);
  await expect(match.locator("tspan")).toHaveCount(1);
});

test("6.4: the failover has its own press, and the wire swings from the cloud to the GPU; back undoes it", async ({ page }) => {
  await openAt(page, "6.3");
  const end = `Math.round((() => { const w = document.querySelector(".live-wire"); return w.getPointAtLength(w.getTotalLength()).y; })())`;
  const cloud = await page.evaluate(end);
  await page.waitForTimeout(1500);
  expect(await page.evaluate(end), "it waits for the press").toBe(cloud);
  await page.keyboard.press("ArrowRight");
  const swing = await sample(page, 2500, end);
  expect(swing[3], "starts at the cloud").toBe(cloud);
  expect(swing.at(-1), "ends at the GPU").toBeGreaterThan(Number(cloud) + 50);
  await page.keyboard.press("ArrowLeft");
  await expect.poll(() => page.evaluate(end)).toBe(cloud);
  await expect(airel(page).locator(".tier.down rect")).toHaveCSS("stroke", "rgb(210, 168, 255)");
});

test("6.5: the race. Each bar is as long as its run took; more at once finishes sooner but every file waits longer", async ({ page }) => {
  const scene = airel(page);
  await openAt(page, "6.5");
  await expect(page.locator(".strip")).toHaveAttribute("data-lit", "ds bench cloud ai");
  await expect(scene.locator(".ai-story")).toBeHidden();
  const widths = async (kind: string) => scene.locator(`.lane-bar.${kind}`).evaluateAll((els) => els.map((el) => Number(el.getAttribute("width"))));
  const total = await widths("total");
  const wait = await widths("wait");
  for (const [i, minutes] of [17.6, 15.4, 14.9, 14.0].entries()) expect(total[i] / total[0]).toBeCloseTo(minutes / 17.6, 2);
  for (const [i, seconds] of [11, 18, 25, 31].entries()) expect(wait[i] / wait[3]).toBeCloseTo(seconds / 31, 2);
  expect(await scene.locator(".race-lane").evaluateAll((lanes) => lanes.map((lane) => lane.querySelectorAll(".slot-at-once").length))).toEqual([1, 2, 3, 4]);
  await expect(scene.locator(".lane-value.total")).toHaveText(["17.6 min", "15.4 min", "14.9 min", "14.0 min"]);
  await expect(scene.locator(".lane-value.wait")).toHaveText(["11 s", "18 s", "25 s", "31 s"]);
  await expect(scene.getByText("run order 1-2-3-4-4-3-2-1", { exact: false })).toBeVisible();
  const post = scene.getByRole("link");
  await expect(post).toHaveCount(1);
  await expect(post).toHaveText("Read more on the blog →");
  await expect(post).toHaveAttribute("href", "https://blog.jawadtahir.de/small-card-smart-settings/");
  await expect(post).toHaveAttribute("target", "_blank");
  await expect(post).toHaveAttribute("rel", "noopener");
  // A button like the match page's.
  await expect(post.locator("rect")).toHaveCSS("stroke", "rgb(88, 166, 255)");
});

test("6.5: the four lanes start together and finish in the order of their real times", async ({ page }) => {
  await openAt(page, "6.4");
  await page.keyboard.press("ArrowRight");
  const finished = await page.evaluate(
    () =>
      new Promise<number[]>((resolve) => {
        const order: number[] = [];
        const bars = [...document.querySelectorAll<SVGRectElement>(".lane-bar.total")];
        const full = bars.map((bar) => bar.getBoundingClientRect().width);
        const seen = bars.map(() => false);
        const until = performance.now() + 9000;
        const tick = () => {
          bars.forEach((bar, i) => {
            const share = bar.getBoundingClientRect().width / Number(bar.dataset.full ?? full[i]);
            if (share < 0.5) seen[i] = true;
            if (seen[i] && share > 0.999 && !order.includes(i + 1)) order.push(i + 1);
          });
          if (order.length < 4 && performance.now() < until) requestAnimationFrame(tick);
          else resolve(order);
        };
        // The bars' full widths, read from the attribute in screen pixels.
        if (Number(getComputedStyle(document.querySelector(".clock")!).opacity) > 0) order.push(-1); // no clock before the race
        const scale = bars[0].ownerSVGElement!.getScreenCTM()!.a;
        bars.forEach((bar) => (bar.dataset.full = String(Number(bar.getAttribute("width")) * scale)));
        requestAnimationFrame(tick);
      }),
  );
  expect(finished).toEqual([4, 3, 2, 1]);
});

for (const [width, height] of [[1280, 720], [1920, 1080], [1024, 768]]) {
  test(`scene 6 fits at ${width}×${height}: readable labels that never overlap`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    for (const beat of ["6.1", "6.2", "6.3", "6.4", "6.5"]) {
      await openAt(page, beat);
      const labels = await airel(page).locator("svg text").evaluateAll((els) =>
        els
          .filter((el) => getComputedStyle(el).visibility !== "hidden" && !el.classList.contains("q-piece"))
          .map((el) => {
            const { x, y, width, height } = el.getBoundingClientRect();
            return { text: el.textContent, fill: getComputedStyle(el).fill, box: { x, y, width, height } };
          }),
      );
      expect(labels.filter((label) => label.fill === "rgb(0, 0, 0)").map((label) => label.text), beat).toEqual([]);
      for (const label of labels) expect(within(label.box, { x: 0, y: 0, width, height }), `${beat}: ${label.text}`).toBe(true);
      // A button holds its own text and keeps clear of every other label.
      for (const link of await airel(page).locator(".ai-link:visible").all()) {
        const button = (await link.locator("rect").boundingBox())!;
        expect(within(button, { x: 0, y: 0, width, height }), `${beat}: the button is on the page`).toBe(true);
        const own = await link.locator("text").textContent();
        for (const label of labels) expect(label.text === own ? within(label.box, button) : !meet(label.box, button), `${beat}: the button and "${label.text}"`).toBe(true);
      }
      for (let a = 0; a < labels.length; a++) for (let b = a + 1; b < labels.length; b++) expect(meet(labels[a].box, labels[b].box), `${beat}: "${labels[a].text}" and "${labels[b].text}"`).toBe(false);
    }
  });
}

test("the close joins the threads and shows three QR codes, and the page names no e-mail", async ({ page }) => {
  const scene = page.locator('.scene[data-scene="7"]');
  await openAt(page, "7.1");
  await expect(scene.getByText("distributed systems · performance benchmarking · cloud-native systems · GenAI / ML")).toBeVisible();
  await expect(scene.getByText("Thank you.")).toBeVisible();
  await expect(scene.locator("svg.qr")).toHaveCount(3);
  expect(await scene.locator("svg.qr").evaluateAll((els) => els.map((el) => el.getAttribute("aria-label")))).toEqual([
    "QR code: https://jawadtahir.de",
    "QR code: https://scholar.google.com/citations?user=7bbJS58AAAAJ",
    "QR code: https://github.com/jawadtahir",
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

test("the summary's lines are equal bullets", async ({ page }) => {
  await openAt(page, "1.7");
  const items = page.locator(".journey-summary li");
  await expect(items).toHaveCount(2);
  const looks = await items.evaluateAll((els) => els.map((el) => { const c = getComputedStyle(el); return `${c.fontSize} ${c.fontWeight} ${c.color}`; }));
  expect(looks[1]).toBe(looks[0]);
});

test("the summary recolours the route in place, without redrawing it", async ({ page }) => {
  await openAt(page, "1.6");
  await page.waitForTimeout(2500);
  await page.keyboard.press("ArrowRight");
  const leg = `document.querySelector('.leg[data-on="1.3"] .leg-out')`;
  const offsets = await sample(page, 900, `parseFloat(getComputedStyle(${leg}).strokeDashoffset) || 0`);
  expect(Math.max(...offsets), `offsets: ${offsets.join(" ")}`).toBeLessThan(0.01);
  // The colour changes gradually, from white to green.
  const greens = await sample(page, 700, `Number(getComputedStyle(${leg}).stroke.match(/\\d+/g)[0])`);
  await expect.poll(() => page.evaluate(`getComputedStyle(${leg}).stroke`)).toBe("rgb(63, 185, 80)");
  expect(greens.length).toBeGreaterThan(0);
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
  await openAt(page, "6.2");
  await page.keyboard.press("ArrowRight");
  const offsets = await sample(page, 7500, `parseFloat(getComputedStyle(document.querySelector(".strike")).strokeDashoffset) || 0`);
  const full = Math.max(...offsets);
  expect(full, "undrawn at first").toBeGreaterThan(0);
  expect(offsets.some((o) => o > 0.05 * full && o < 0.95 * full), "it draws").toBe(true);
  expect(offsets.at(-1), "drawn at rest").toBe(0);
});

test("the threads draw in at the close", async ({ page }) => {
  await openAt(page, "6.5");
  await page.keyboard.press("ArrowRight");
  // The first line starts drawing once its bar has flown down onto it (about 1.2 s in).
  const offsets = await sample(page, 2600, `parseFloat(getComputedStyle(document.querySelector(".join-line")).strokeDashoffset)`);
  expect(offsets.some((o) => o > 0.05 * offsets[0] && o < 0.95 * offsets[0] && offsets[0] > 0), `offsets: ${offsets.join(" ")}`).toBe(true);
});

test("on 6→7 the strip's threads fly down into the join lines, which draw on from where they land", async ({ page }) => {
  await openAt(page, "6.5");
  await page.waitForTimeout(3000);
  await page.keyboard.press("ArrowRight");
  // Per frame and per thread: the bar's centre y, whether it is in flight, the strip's opacity,
  // the join line's drawn share (0..1), and the screen y of the line's start.
  type Frame = { strip: number; stripBottom: number; bars: { y: number; flying: boolean; shown: number; right: number }[]; lines: { drawn: number; y: number; visible: boolean; end: number }[] };
  const frames = await page.evaluate(
    () =>
      new Promise<Frame[]>((resolve) => {
        const out: Frame[] = [];
        const until = performance.now() + 4200;
        const tick = () => {
          const strip = document.querySelector(".strip")!;
          const bars = [...strip.querySelectorAll<HTMLElement>(".thread i")].map((b) => {
            const r = b.getBoundingClientRect();
            // How visible the bar is: its own opacity times its thread's and the strip's.
            const shown = [b, b.parentElement!, strip].reduce((o, el) => o * Number(getComputedStyle(el).opacity), 1);
            return { y: r.top + r.height / 2, flying: getComputedStyle(b).transform !== "none", shown, right: r.right };
          });
          const lines = [...document.querySelectorAll<SVGPathElement>(".join-line")].map((p) => {
            const length = p.getTotalLength();
            const offset = parseFloat(getComputedStyle(p).strokeDashoffset) || 0;
            const start = new DOMPoint(0, p.getPointAtLength(0).y).matrixTransform(p.getScreenCTM()!);
            const drawn = 1 - offset / length;
            // The screen x the drawn part reaches.
            const tip = p.getPointAtLength(Math.max(0, Math.min(1, drawn)) * length);
            const end = new DOMPoint(tip.x, tip.y).matrixTransform(p.getScreenCTM()!).x;
            const visible = Number(getComputedStyle(p).opacity) > 0.05 && drawn > 0.001;
            return { drawn, y: start.y, visible, end };
          });
          out.push({ strip: Number(getComputedStyle(strip).opacity), stripBottom: strip.getBoundingClientRect().top + 12, bars, lines });
          if (performance.now() < until) requestAnimationFrame(tick);
          else resolve(out);
        };
        requestAnimationFrame(tick);
      }),
  );
  // The bars fly down, visibly: the strip is still shown while a bar is well below it.
  const down = frames.filter((f) => f.strip > 0.9 && f.bars.some((b) => b.flying && b.y > f.stripBottom + 40));
  expect(down.length, "the bars fly down while the strip shows").toBeGreaterThan(5);
  // Each line takes over from its bar where the bar landed, then extends from there: when it first
  // shows, it is already drawn as far as the bar reached (it does not redraw from the left), and
  // no frame shows both the bar and its line.
  for (let i = 0; i < 4; i++) {
    const at = frames.findIndex((f) => f.lines[i].visible);
    expect(at, `line ${i} shows`).toBeGreaterThan(0);
    const before = frames[at - 1];
    expect(Math.abs(before.bars[i].y - frames[at].lines[i].y), `bar ${i} sits on its line when it hands off`).toBeLessThan(8);
    expect(frames[at].lines[i].end, `line ${i} starts as long as its bar`).toBeGreaterThan(before.bars[i].right - 6);
    const both = frames.filter((f) => f.lines[i].visible && f.bars[i].shown > 0.05);
    expect(both.length, `frames with bar ${i} and its line both shown`).toBe(0);
  }
  // Once every bar has taken off (they start 0.1 s apart), none shows back in the strip at the top.
  const started = frames.findIndex((f) => f.bars.every((b) => b.flying));
  expect(started, "all bars take off").toBeGreaterThan(-1);
  const backOnTop = frames.slice(started).filter((f) => f.bars.some((b) => !b.flying && b.shown > 0.02));
  expect(backOnTop.length, "frames with a bar back in the strip").toBe(0);
  // At rest: the strip is hidden, nothing is left inline, and the lines are drawn.
  await expect.poll(() => page.evaluate(() => Number(getComputedStyle(document.querySelector(".strip")!).opacity))).toBe(0);
  expect(await page.evaluate(() => [...document.querySelectorAll(".strip, .strip *")].map((el) => el.getAttribute("style") ?? "").join(""))).toBe("");
  expect(frames.at(-1)!.lines.every((l) => l.drawn > 0.99)).toBe(true);
});

for (const [width, height] of SCREENS) {
  test(`the close's joined line stays on one line and fits at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await openAt(page, "7.1");
    const text = page.locator(".close-joined");
    await expect(text).toBeVisible();
    const [lines, fits] = await text.evaluate((el) => {
      const line = parseFloat(getComputedStyle(el).lineHeight) || parseFloat(getComputedStyle(el).fontSize) * 1.2;
      const box = el.getBoundingClientRect();
      const scene = el.closest(".scene")!.getBoundingClientRect();
      const range = document.createRange();
      range.selectNodeContents(el);
      const words = range.getBoundingClientRect();
      return [Math.round(box.height / line), words.left >= scene.left - 1 && words.right <= scene.right + 1];
    });
    expect(lines).toBe(1);
    expect(fits).toBe(true);
  });
}

test("7.1 is the last beat: the thank-you and its QR codes fade in after the joined line", async ({ page }) => {
  await openAt(page, "6.5");
  expect((await page.locator(".stage").getAttribute("data-ids"))!.split(" ").at(-1)).toBe("7.1");
  await page.waitForTimeout(3000);
  await page.keyboard.press("ArrowRight");
  // Per frame: how visible the joined line's text and the thank-you block are.
  const frames = await page.evaluate(
    () =>
      new Promise<[number, number][]>((resolve) => {
        const out: [number, number][] = [];
        const until = performance.now() + 5500;
        const tick = () => {
          const shown = (el: Element) => (getComputedStyle(el).visibility === "hidden" ? 0 : Number(getComputedStyle(el).opacity));
          out.push([shown(document.querySelector(".close-joined")!), shown(document.querySelector(".close-thanks")!)]);
          if (performance.now() < until) requestAnimationFrame(tick);
          else resolve(out);
        };
        requestAnimationFrame(tick);
      }),
  );
  const joined = frames.findIndex(([text]) => text > 0.95);
  const thanks = frames.findIndex(([, block]) => block > 0.05);
  expect(joined, "the joined line shows").toBeGreaterThan(-1);
  expect(thanks, "then the thank-you starts to show").toBeGreaterThan(joined);
  expect(frames.some(([, block]) => block > 0.1 && block < 0.9), "and it fades in").toBe(true);
  expect(frames.at(-1)![1]).toBeGreaterThan(0.99);
});

test("walking the whole talk quickly leaves every element at rest on the stylesheet", async ({ page }) => {
  test.setTimeout(60_000);
  await openAt(page, "0.1");
  const ids = (await page.locator(".stage").getAttribute("data-ids"))!.split(" ");
  for (let i = 1; i < ids.length; i++) {
    await page.keyboard.press("ArrowRight");
    await page.waitForTimeout(250);
  }
  // The longest beat is the last: 7.1 ends with the thank-you's fade, about 4.5 s in.
  await page.waitForTimeout(6000);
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

test("1.4: the workload cut's 75 % shows in green, the rest of its line does not", async ({ page }) => {
  await openAt(page, "1.4");
  const line = page.locator('.scene[data-scene="1"] li:visible').filter({ hasText: "staff workload" });
  await expect(line).toHaveText("Deployed pTA, a Kubernetes-based autograder: staff workload cut by at least 75 %");
  await expect(line.locator(".gain")).toHaveText("75 %");
  await expect(line.locator(".gain")).toHaveCSS("color", "rgb(63, 185, 80)");
  expect(await line.evaluate((el) => getComputedStyle(el).color)).not.toBe("rgb(63, 185, 80)");
});

test("1.5: the transpiler and the award are sub-bullets of Intel's PMIC line, set in and inside the page", async ({ page }) => {
  await openAt(page, "1.5");
  const card = page.locator('.journey-card[data-on="1.5"]');
  await expect(card.locator("> ul > li")).toHaveCount(2);
  const intel = card.locator("> ul > li").last();
  await expect(intel).toContainText("Intel: PMIC of 5G modems");
  await expect(intel.locator("ul > li")).toHaveText(["Developed a Python-to-hex transpiler", "Intel Invention Discovery Award"]);
  const left = async (line: typeof intel) => (await line.boundingBox())!;
  const outer = await left(intel);
  for (const line of await intel.locator("ul > li").all()) {
    const box = await left(line);
    expect(box.x).toBeGreaterThan(outer.x + 10);
    expect(box.y + box.height).toBeLessThan(720);
  }
});

test("5.2e–5.3b: the fixed-resources label keeps clear of the tags; 5.5 says that lower is better", async ({ page }) => {
  const scene = challenger(page);
  for (const beat of ["5.2e", "5.2f", "5.3a", "5.3b"]) {
    await openAt(page, beat);
    const label = (await scene.locator(".storage-label").boundingBox())!;
    const tag = (await scene.locator('.pain[data-slot="runtime"]').last().locator("rect").boundingBox())!;
    expect(label.x - (tag.x + tag.width), beat).toBeGreaterThan(15);
  }
  await openAt(page, "5.5");
  const hint = scene.getByText("finish time, lower is better");
  await expect(hint).toBeVisible();
  const box = (await hint.boundingBox())!;
  for (const bar of await scene.locator(".finish-bar, .bar-value").all()) expect(meet(box, (await bar.boundingBox())!)).toBe(false);
});
