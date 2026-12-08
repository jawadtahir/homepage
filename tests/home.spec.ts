// The homepage's sections, top to bottom. Content is read from the same YAML the site is built from.
import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { parse } from "yaml";
import type { Site } from "../src/lib/data";

const site = parse(readFileSync("src/data/site.yaml", "utf8")) as Site;

// --- hero -------------------------------------------------------------------------------

test("the hero introduces Jawad before any work", async ({ page }) => {
  await page.goto("/");
  const hero = page.getByTestId("hero");
  await expect(hero.getByTestId("greeting")).toHaveText("Hi, I'm Jawad.");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("I study failure in distributed systems, and build AI stacks that survive it.");
  await expect(hero.locator("h1 .mark")).toHaveText("survive it");
  // The underlined phrase never breaks across lines, at any width (once typed: while it is typed
  // each character is its own box).
  await expect(hero.locator("h1")).toHaveAttribute("data-typed", "true", { timeout: 8000 });
  for (const width of [1280, 1024, 375, 320]) {
    await page.setViewportSize({ width, height: 800 });
    expect(await hero.locator("h1 .mark").evaluate((el) => el.getClientRects().length), `${width}px`).toBe(1);
  }
  await expect(hero.getByTestId("fact")).toHaveText([
    /^13\s*years building software$/,
    /^PhD\s*TU Munich$/,
    /^2\s*research exchanges · Toronto, New York$/,
    /^4\s*countries$/,
    /^8\+\s*papers in top-tier venues$/,
    /^1\s*Intel invention award$/,
    /^Taught\s*at TU Munich & U of Toronto$/,
  ]);
  // The grey line on each stack tile says what the layer is about.
  await expect(hero.locator(".layer-short")).toHaveText([
    "building and shipping AI apps",
    "LLM apps that cite their sources",
    "distributed stream and batch processing",
    "multi-tenant Kubernetes platforms",
    "apps that survive network partitions",
    "the cluster all of this runs on",
  ]);
  await expect(hero.getByRole("link", { name: "Scroll down the stack" })).toHaveAttribute("href", "#stack");
  await expect(hero.locator("a.btn")).toHaveCount(1);
  const fit = hero.getByRole("link", { name: "Check my fit for a job" });
  await expect(fit).toHaveAttribute("href", site.links.match);
  await expect(fit).toHaveAttribute("target", "_blank");
  // No work (figures, diagrams) before the introduction.
  const figureBeforeH1 = await page.evaluate(() => {
    const h1 = document.querySelector("h1")!;
    return [...document.querySelectorAll("figure")].some(
      (figure) => figure.compareDocumentPosition(h1) & Node.DOCUMENT_POSITION_FOLLOWING,
    );
  });
  expect(figureBeforeH1).toBe(false);
});

test("the hero stack lists the six layers as links", async ({ page }) => {
  await page.goto("/");
  const stack = page.getByTestId("hero-stack");
  await expect(stack.getByRole("list", { name: "The stack, top to bottom" })).toBeVisible();
  const rows = stack.locator("a.hero-row");
  await expect(rows).toHaveCount(6);
  for (const [i, layer] of site.stack.entries()) {
    await expect(rows.nth(i)).toHaveAttribute("href", `#layer-${layer.id}`);
    await expect(rows.nth(i)).toHaveAccessibleName(new RegExp(`^${layer.name}\\W+${layer.short}$`));
  }
  await expect(stack.getByRole("img")).toHaveCount(0);
  await rows.nth(2).click();
  await expect.poll(() => page.locator("#layer-data").evaluate((el) => el.getBoundingClientRect().top)).toBeGreaterThanOrEqual(-1);
  await expect.poll(() => page.locator("#layer-data").evaluate((el) => el.getBoundingClientRect().top)).toBeLessThanOrEqual(120);
});

test("the hook fits above the fold on a laptop", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  const hero = page.getByTestId("hero");
  const layers = hero.getByTestId("hero-stack").locator("a.hero-row");
  const boxes = [
    await page.getByRole("heading", { level: 1 }).boundingBox(),
    ...(await Promise.all((await hero.getByTestId("fact").all()).map((fact) => fact.boundingBox()))),
    await hero.getByRole("link", { name: "Scroll down the stack" }).boundingBox(),
    await hero.getByRole("link", { name: "Check my fit for a job" }).boundingBox(),
    await layers.nth(0).boundingBox(),
    await layers.nth(1).boundingBox(),
    await layers.nth(2).boundingBox(),
  ];
  for (const box of boxes) expect(box!.y + box!.height).toBeLessThanOrEqual(800);
});

test("the portrait is a 240px photo shown as a command's output, 160px on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/");
  const portrait = page.getByTestId("portrait");
  await expect(portrait).toHaveJSProperty("tagName", "IMG");
  // Width and height up front, so the page does not jump when the image arrives.
  await expect(portrait).toHaveAttribute("width", "240");
  await expect(portrait).toHaveAttribute("height", "240");
  await expect.poll(() => portrait.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth)).toBeGreaterThan(0);
  const size = () => portrait.evaluate((img: HTMLImageElement) => ({ width: img.offsetWidth, height: img.offsetHeight }));
  expect(await size()).toEqual({ width: 240, height: 240 });
  // A terminal session with no window frame: the command that "opens" the photo, the photo as its
  // output, and the caption as a comment at the prompt. Upright, and no tape.
  const win = page.getByTestId("hero").getByTestId("term-session");
  await expect(win.locator(".term-bar")).toHaveCount(0);
  expect(await win.evaluate((el) => getComputedStyle(el).borderTopStyle)).toBe("none");
  await expect(win.locator(".term-cmd").first()).toHaveText("$ open portrait.jpg");
  await expect(win.locator(".term-out img")).toHaveCount(1);
  expect(await win.evaluate((el) => getComputedStyle(el).transform)).toBe("none");
  // A caption about the person in the photo, not a numbered figure.
  await expect(win.locator("figcaption")).toHaveText("$ # On a rare day away from the terminal");
  // Only the headline has a cursor; the caption has none (2026-12-08).
  expect(await win.locator("figcaption").evaluate((el) => [...el.querySelectorAll("*")].some((c) => getComputedStyle(c, "::after").content.includes("█")))).toBe(false);

  const alt = (await portrait.getAttribute("alt")) ?? "";
  const h1 = await page.getByRole("heading", { level: 1 }).textContent();
  expect(alt).toContain("Jawad Tahir");
  // More than "Portrait of <name>".
  expect(alt).not.toMatch(/^(portrait|photo|picture|image)?( of)? ?(Dr\. )?Jawad Tahir\.?$/i);
  expect(alt).not.toBe(h1);

  await page.setViewportSize({ width: 375, height: 800 });
  expect(await size()).toEqual({ width: 160, height: 160 });
  const small = await portrait.boundingBox();
  const heading = await page.getByRole("heading", { level: 1 }).boundingBox();
  expect(small!.y + small!.height).toBeLessThanOrEqual(heading!.y);
});

// --- the stack ---------------------------------------------------------------------------

test("no case study anywhere", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("body")).not.toContainText(/case study/i);
});

test("figures switch colours in dark mode", async ({ page }) => {
  const stroke = () => page.locator(".fig-line").first().evaluate((el) => getComputedStyle(el).stroke);
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  const light = await stroke();
  await page.emulateMedia({ colorScheme: "dark" });
  const dark = await stroke();
  expect(dark).not.toBe(light);
  expect(dark).toBe(await page.evaluate(() => getComputedStyle(document.body).color));
});

// --- journey ---------------------------------------------------------------------------

test("the journey reads newest first with consistent chapter headers", async ({ page }) => {
  await page.goto("/");
  const journey = page.locator("#journey");
  await expect(journey.getByRole("heading", { level: 2 })).toHaveText("Professional journey");
  for (const part of ["Journey", "2009–now"]) await expect(journey.locator(".section-label")).toContainText(part);
  const chapters = journey.getByTestId("chapter");
  await expect(chapters).toHaveCount(4);
  const places = await journey.getByTestId("place").allTextContents();
  for (const place of places) expect(place.trim()).toMatch(/^[^·]+( · [^·]+)* · \d{4}–(\d{2}|now)$/);
  expect(places[0].trim()).toBe("Munich · 2026–now");
  expect(places.at(-1)).toContain("Lahore");
  await expect(chapters.first().getByTestId("entry").first()).toContainText("Independent engineer");
  await expect(chapters.getByRole("heading", { level: 3 })).toHaveText([
    "Running AI in production",
    "Measuring how systems fail",
    "Moving to Germany",
    "Shipping enterprise software",
  ]);

  const entries = journey.getByTestId("entry");
  const kinds = await entries.evaluateAll((els) => els.map((el) => el.querySelector("[data-testid=kind]")?.textContent?.trim()));
  for (const kind of kinds) expect(["WORK", "STUDY", "VISIT"]).toContain(kind?.toUpperCase());
  const study = entries.filter({ has: page.getByTestId("kind").getByText("study", { exact: false }) });
  const orgs = (await study.allTextContents()).join(" | ");
  for (const org of ["UET Lahore", "LUMS"]) expect(orgs).toContain(org);
  expect(orgs.match(/TU Munich/g)).toHaveLength(2);

  for (const width of [1280, 375]) {
    await page.setViewportSize({ width, height: 800 });
    const ys = await chapters.evaluateAll((els) => els.map((el) => el.getBoundingClientRect().y));
    for (let i = 1; i < ys.length; i++) expect(ys[i]).toBeGreaterThan(ys[i - 1]);
  }
});

test("the journey ends with a link to the CV", async ({ page }) => {
  await page.goto("/");
  const cv = page.locator("#journey").getByRole("link", { name: "View my CV (PDF)" });
  await expect(cv).toHaveAttribute("href", "https://cv.jawadtahir.de/");
  await expect(cv).toHaveAttribute("target", "_blank");
  // After the last chapter, not inside it.
  const after = await cv.evaluate((el) => {
    const chapters = [...document.querySelectorAll("#journey [data-testid=chapter]")];
    return Boolean(chapters.at(-1)!.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING) && !chapters.at(-1)!.contains(el);
  });
  expect(after).toBe(true);
});

test("the CV is served as a PDF", async ({ request }) => {
  const response = await request.get("/cv.pdf");
  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toContain("application/pdf");
  expect((await response.body()).subarray(0, 5).toString()).toBe("%PDF-");
});

test("the full name sits top left", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".site-nav .brand")).toHaveText("Dr. Jawad Tahir");
});

test("journey tags and places do not share the accent colour", async ({ page }) => {
  await page.goto("/");
  const pencil = await page.locator(".scene-label b").first().evaluate((el) => getComputedStyle(el).color);
  const colours = await page.locator("#journey").locator("[data-testid=kind], [data-testid=place]").evaluateAll((els) =>
    els.map((el) => getComputedStyle(el).color),
  );
  expect(colours.length).toBeGreaterThan(10);
  for (const colour of colours) expect(colour).not.toBe(pencil);
});

test("degrees say what was studied", async ({ page }) => {
  await page.goto("/");
  const journey = page.locator("#journey");
  for (const note of [
    "Researched fault-tolerant, real-time data processing",
    "Major courses: AI, distributed systems, networks, software engineering",
    "Major courses: AI, networks, distributed systems, statistics",
  ]) {
    await expect(journey.getByTestId("entry").filter({ hasText: note })).toHaveCount(1);
  }
});

// --- publications ----------------------------------------------------------------------

test("publications feature three papers and fold the rest", async ({ page }) => {
  await page.goto("/");
  const publications = page.locator("#publications");
  const featured = publications.getByTestId("featured");
  await expect(featured).toHaveCount(3);
  await expect(featured.first().locator("a.title")).toHaveAttribute("href", "https://www.vldb.org/pvldb/vol18/p585-tahir.pdf");

  const details = publications.locator("details");
  await expect(details).not.toHaveAttribute("open", /.*/);
  const rest = details.getByTestId("publication");
  await expect(rest).toHaveCount(7);
  await expect(rest.first()).toContainText("Resilient Stream Processing");
  await expect(rest.last()).toContainText("2021");
  await expect(rest.first()).toBeHidden();
  await details.locator("summary").click();
  for (const pub of await rest.all()) await expect(pub).toBeVisible();
  await expect(publications.getByRole("link", { name: "All publications on Google Scholar", exact: true })).toBeVisible();
  await expect(rest.first().getByRole("link")).toHaveAttribute("href", "https://mediatum.ub.tum.de/?id=1776833");
});

test("each featured paper is a card that says what it shows and links to its story", async ({ page }) => {
  await page.goto("/");
  const cards = page.locator("#publications").getByTestId("featured");
  const expected = [
    { summary: "PGVal breaks the infrastructure under stream processors", story: "data-1" },
    { summary: "The platform behind the ACM DEBS Grand Challenge", story: "platform-1" },
    { summary: "grades students' code by whether it keeps working when things fail", story: "platform-2" },
  ];
  for (const [i, { summary, story }] of expected.entries()) {
    const card = cards.nth(i);
    await expect(card.getByTestId("summary")).toContainText(summary);
    await expect(card.getByRole("link", { name: /See it in the stack/ })).toHaveAttribute("href", `#story-${story}`);
    await expect(page.locator(`#story-${story}`)).toHaveCount(1);
    // The top of the paper's first page, as a command's output (upright, no tape) above the venue
    // line. Decorative: the title is right below it as text.
    const cover = card.getByTestId("paper-cover");
    await expect(cover).toHaveAttribute("alt", "");
    await cover.scrollIntoViewIfNeeded();
    await expect.poll(() => cover.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
    const win = card.getByTestId("term-session");
    await expect(win.locator(".term-cmd")).toHaveText(/^\$ head [a-z]+\.pdf$/);
    await expect(win.getByTestId("paper-cover")).toHaveCount(1);
    expect(await win.evaluate((el) => getComputedStyle(el).transform)).toBe("none");
    await expect(card.locator(".sheet")).toHaveCount(0);
    const [coverBox, label] = await Promise.all([cover.boundingBox(), card.locator(".label").first().boundingBox()]);
    expect(coverBox!.y + coverBox!.height).toBeLessThanOrEqual(label!.y);
    // A card like the figures: on the sheet colour, framed in ink.
    expect(await card.evaluate((el) => getComputedStyle(el).borderTopStyle)).toBe("solid");
    expect(await card.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(
      await page.locator(".fig").first().evaluate((el) => getComputedStyle(el).backgroundColor),
    );
  }
});

test("side by side, the featured cards' text starts at the same height", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/");
  const tops = await page.locator("#publications [data-testid=featured] .label").evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().top)));
  expect(new Set(tops).size).toBe(1);
});

for (const [width, columns] of [[1280, 3], [375, 1]] as const) {
  test(`the featured papers sit ${columns} across at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    const tops = await page.locator("#publications").getByTestId("featured").evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().top)));
    expect(new Set(tops).size).toBe(3 / columns);
  });
}

test("the journey's route lives on the map alone: no row of stops", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#journey").getByTestId("stop")).toHaveCount(0);
  await expect(page.locator("#journey").getByRole("list", { name: "Places, in order" })).toHaveCount(0);
});

test("the journey's flight map draws the route: the legs, a plane and the cities", async ({ page }) => {
  await page.goto("/");
  const map = page.getByTestId("flight-map");
  await expect(map).toHaveAttribute("aria-hidden", "true"); // decorative: the chapters name the places
  await expect(map.locator(".leg")).toHaveCount(4);
  await expect(map.locator(".city-marker")).toHaveCount(5);
  await expect(map.locator(".plane")).toHaveCount(1);
  expect(await map.locator(".land").getAttribute("d")).toMatch(/^M/);
  // It plays when it comes into view and ends on the finished map.
  await expect(map).toHaveAttribute("data-state", "idle");
  await map.scrollIntoViewIfNeeded();
  await expect(map).toHaveAttribute("data-state", "playing");
  await expect(map).toHaveAttribute("data-state", "done", { timeout: 15_000 });
});

test("the flight map plays for visitors who ask for reduced motion too", async ({ browser }) => {
  const context = await browser.newContext({ reducedMotion: "reduce" });
  const page = await context.newPage();
  await page.goto("/");
  const map = page.getByTestId("flight-map");
  await map.scrollIntoViewIfNeeded();
  await expect(map).toHaveAttribute("data-state", "playing");
  await context.close();
});

test("without the script the flight map shows the whole route", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("/");
  const map = page.getByTestId("flight-map");
  for (const el of await map.locator(".city-marker, .leg").all()) expect(await el.evaluate((e) => getComputedStyle(e).opacity)).toBe("1");
  expect(await map.locator(".plane").evaluate((e) => getComputedStyle(e).opacity)).toBe("0");
  await context.close();
});

test("journey chapters: big start years, dots by kind, highlight chips", async ({ page }) => {
  await page.goto("/");
  const journey = page.locator("#journey");
  const years = journey.getByTestId("chapter").locator(".chapter-year");
  await expect(years).toHaveText(["2026", "2020", "2017", "2009"]);
  await expect(years.first()).toHaveAttribute("aria-hidden", "true");
  // The chapter's title leads its head; the year is a small accent.
  const size = (selector: string) => journey.getByTestId("chapter").first().locator(selector).evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  const [title, year] = [await size("h3"), await size(".chapter-year")];
  expect(title).toBeGreaterThanOrEqual(24);
  expect(year).toBeLessThan(title * 1.1);
  const dot = (kind: string) =>
    journey.locator(`[data-testid=entry][data-kind="${kind}"]`).first().evaluate((el) => {
      const s = getComputedStyle(el, "::before");
      return `${s.borderStyle} ${s.backgroundColor}`;
    });
  const [work, study, visit] = [await dot("work"), await dot("study"), await dot("visit")];
  expect(new Set([work, study, visit]).size).toBe(3);
  await expect(journey.getByTestId("highlight")).toHaveText([
    "ACM DEBS Grand Challenge co-chair since 2021",
    "IBM Research",
    "Intel Invention Discovery Award",
  ]);
});

test("journey chapters slide in, unless the visitor asks for reduced motion", async ({ browser }) => {
  for (const reducedMotion of ["no-preference", "reduce"] as const) {
    const context = await browser.newContext({ reducedMotion });
    const page = await context.newPage();
    await page.goto("/");
    const name = await page.getByTestId("chapter").first().evaluate((el) => getComputedStyle(el).animationName);
    expect(name, reducedMotion).toBe(reducedMotion === "reduce" ? "none" : "chapter-in");
    await context.close();
  }
});

/** The map's visible city names: text, on-screen size and box. */
async function mapLabels(page: import("@playwright/test").Page) {
  return page.getByTestId("flight-map").evaluate((svg) =>
    [...svg.querySelectorAll<SVGTextElement>(".city-label, .city-label-phone")]
      .filter((t) => getComputedStyle(t).display !== "none")
      .map((t) => {
        const r = t.getBoundingClientRect();
        // Each line (the city, then its year below) as its own word: "Toronto 2023".
        const text = [...t.childNodes].map((n) => n.textContent!.trim()).filter(Boolean).join(" ");
        return { text, px: parseFloat(getComputedStyle(t).fontSize) * t.getScreenCTM()!.a, box: { x: r.x, y: r.y, width: r.width, height: r.height } };
      }),
  );
}
const collide = (a: { x: number; y: number; width: number; height: number }, b: typeof a) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

for (const [width, height, expected] of [
  [1280, 900, ["Toronto 2023", "New York 2024", "Munich 2017", "Munich now", "Lahore 2009"]],
  [375, 700, ["Toronto · NYC 2023–24", "Munich 2017–now", "Lahore 2009"]],
  [320, 640, ["Toronto · NYC 2023–24", "Munich 2017–now", "Lahore 2009"]],
] as const) {
  test(`the flight map names its cities readably at ${width}px, none over another`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    const labels = await mapLabels(page);
    expect(labels.map((l) => l.text).sort()).toEqual([...expected].sort());
    for (const l of labels) expect(l.px, l.text).toBeGreaterThanOrEqual(11);
    for (const [i, a] of labels.entries()) for (const b of labels.slice(i + 1)) expect(collide(a.box, b.box), `${a.text} / ${b.text}`).toBe(false);
    const map = (await page.getByTestId("flight-map").boundingBox())!;
    for (const l of labels) {
      expect(l.box.x, l.text).toBeGreaterThanOrEqual(map.x - 1);
      expect(l.box.x + l.box.width, l.text).toBeLessThanOrEqual(map.x + map.width + 1);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  });
}

test("the journey folds teaching in", async ({ page }) => {
  await page.goto("/");
  const journey = page.locator("#journey");
  await expect(journey).toContainText("Cloud Databases");
  await expect(journey).toContainText("TA for Distributed Systems");
});

// --- blog, contact -----------------------------------------------------------------------

test("the copy reads cleanly: no comma splice, no tense mix", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#layer-hardware")).toContainText("one Kubernetes cluster whose control plane runs on three cloud providers");
  await expect(page.locator("main")).not.toContainText("Co-chaired");
});

test("the blog strip shows the three newest posts and links to the blog", async ({ page }) => {
  await page.goto("/");
  const writing = page.locator("#writing");
  await expect(writing.getByRole("heading", { level: 2 })).toHaveText("From the blog");
  await expect(writing.getByTestId("post")).toHaveCount(3);
  await expect(writing).not.toContainText("research and benchmark work"); // a strip: no intro
  await expect(writing.getByRole("link", { name: "All posts on the blog" })).toHaveAttribute("href", site.links.blog);
});

test("each post is a card with its banner, date, title and excerpt", async ({ page }) => {
  await page.goto("/");
  const posts = page.locator("#writing").getByTestId("post");
  // Card styling like the papers: on the sheet colour, framed in ink.
  for (const post of await posts.all()) {
    expect(await post.evaluate((el) => getComputedStyle(el).borderTopStyle)).toBe("solid");
    expect(await post.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(
      await page.locator(".fig").first().evaluate((el) => getComputedStyle(el).backgroundColor),
    );
  }
  // The newest post: its banner, made small at build time and inlined (no request to the blog).
  const third = posts.nth(0);
  await expect(third.getByRole("link", { name: "Third post" })).toHaveAttribute("href", "https://jawadtahir.de/third/");
  await expect(third.locator("time")).toHaveText("Nov 2026");
  await expect(third.getByTestId("excerpt")).toHaveText("What the third post is about, in one line.");
  const banner = third.getByTestId("post-banner");
  await expect(banner).toHaveAttribute("alt", "");
  await expect(banner).toHaveAttribute("src", /^data:image\/webp;base64,/);
  await banner.scrollIntoViewIfNeeded();
  await expect.poll(() => banner.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
  // A command's output like the papers', opened by the post's slug.
  const win = third.getByTestId("term-session");
  await expect(win.locator(".term-cmd")).toHaveText("$ open third.png");
  await expect(win.getByTestId("post-banner")).toHaveCount(1);
  // A banner that cannot be read leaves the card without one; a post without an excerpt has none.
  await expect(posts.nth(1).getByTestId("excerpt")).toHaveText("Its banner is missing: the card goes without.");
  await expect(posts.nth(1).getByTestId("post-banner")).toHaveCount(0);
  await expect(posts.nth(1).getByTestId("term-session")).toHaveCount(0);
  await expect(posts.nth(2).getByTestId("excerpt")).toHaveCount(0);
  await expect(posts.nth(2).getByTestId("post-banner")).toHaveCount(0);
});

test("contact leads with the fit check", async ({ page }) => {
  await page.goto("/");
  const contact = page.locator("#contact");
  await expect(contact).toContainText(site.contact_line);
  await expect(contact.getByRole("link", { name: "Check my fit for a job" })).toHaveAttribute("href", site.links.match);
  for (const name of ["Email me", "GitHub", "LinkedIn", "Google Scholar"]) {
    await expect(contact.getByRole("link", { name, exact: true })).toBeVisible();
  }
  await expect(contact).toContainText(site.availability);
});

// --- motion -----------------------------------------------------------------------------

test("there is something to reveal", async ({ page }) => {
  await page.goto("/");
  expect(await page.locator(".reveal").count()).toBeGreaterThanOrEqual(6);
});

test("revealed content is fully visible with reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const styles = await page.locator(".reveal").evaluateAll((els) =>
    els.map((el) => ({ animation: getComputedStyle(el).animationName, opacity: getComputedStyle(el).opacity })),
  );
  expect(styles.length).toBeGreaterThanOrEqual(6);
  for (const style of styles) expect(style).toEqual({ animation: "none", opacity: "1" });
});

test("revealed content ends fully visible when scrolled to", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  const reveals = page.locator(".reveal");
  // The animation must actually run on the scroll timeline, or this test proves nothing.
  expect(await reveals.first().evaluate((el) => getComputedStyle(el).animationTimeline)).toBe("view()");
  // Something below the fold starts faded…
  const last = reveals.last();
  expect(await last.evaluate((el) => Number(getComputedStyle(el).opacity))).toBeLessThan(1);
  // …and everything ends fully visible once scrolled to.
  for (const el of await reveals.all()) {
    await el.scrollIntoViewIfNeeded();
    await page.mouse.wheel(0, 300);
    await expect.poll(() => el.evaluate((node) => Number(getComputedStyle(node).opacity))).toBe(1);
  }
});

test("content on screen when the page loads is fully visible, not half-faded", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  for (const [width, height] of [[1280, 720], [1280, 800], [375, 700]]) {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    // Anything whose top sits 48px or more inside the screen is being read, so it is not faded.
    const faded = await page.locator(".reveal").evaluateAll((els) =>
      els
        .filter((el) => el.getBoundingClientRect().top <= window.innerHeight - 48)
        .filter((el) => Number(getComputedStyle(el).opacity) < 1)
        .map((el) => el.textContent?.trim().slice(0, 40)),
    );
    expect(faded, `${width}×${height}`).toEqual([]);
  }
});

test("a tall section is fully visible soon after it enters, not only once it fits on screen", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.setViewportSize({ width: 375, height: 700 });
  await page.goto("/");
  const heights = await page.locator(".reveal").evaluateAll((els) => els.map((el) => el.getBoundingClientRect().height));
  const chapter = page.locator(".reveal").nth(heights.indexOf(Math.max(...heights)));
  expect((await chapter.boundingBox())!.height).toBeGreaterThan(300);
  // Put the chapter's top 300px above the bottom of the screen: being read, so fully visible.
  await chapter.evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - (window.innerHeight - 300)));
  await expect.poll(() => chapter.evaluate((el) => Number(getComputedStyle(el).opacity))).toBe(1);
});

test("the platform says what runs locally without giving away its size", async ({ page }) => {
  await page.goto("/");
  const platform = page.locator("#layer-platform");
  const hardware = page.locator("#layer-hardware");
  await expect(platform).toContainText("Kubernetes");
  // The hardware layer is the cluster itself, the platform layer what runs on shared clusters.
  await expect(hardware).toContainText("one Kubernetes cluster");
  const text = `${await platform.textContent()} ${await hardware.textContent()}`;
  expect(text).not.toMatch(/wireguard/i);
  // No sizes: no counts of cores, memory, cards, nodes or machines, and no "under my desk".
  expect(text).not.toMatch(/\b\d+\s*(GB|CPU|cores?|nodes?|workers?|machines?|networks?)\b/i);
  expect(text).not.toMatch(/worker 2|two networks|under my desk|a second machine|small cluster/i);
});

for (const [width, min, max] of [[320, 9, 99], [375, 10, 99], [1280, 0, 18]] as const) {
  test(`figure text is ${min ? `at least ${min}px` : `at most ${max}px`} on screen at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    const sizes = await page.locator(".fig svg").evaluateAll((svgs) =>
      svgs.flatMap((svg) => {
        const scale = svg.getBoundingClientRect().width / (svg as SVGSVGElement).viewBox.baseVal.width;
        return [...svg.querySelectorAll("text")].map((text) => parseFloat(getComputedStyle(text).fontSize) * scale);
      }),
    );
    expect(sizes.length).toBeGreaterThan(10);
    for (const size of sizes) {
      expect(size).toBeGreaterThanOrEqual(min);
      expect(size).toBeLessThanOrEqual(max);
    }
  });
}

test("the folded publications are counted as what they hold", async ({ page }) => {
  await page.goto("/");
  const details = page.locator("#publications details");
  const count = await details.getByTestId("publication").count();
  await expect(details.locator("summary")).toHaveText(`${count} more publications`);
});

test("figure text stays inside its figure", async ({ page }) => {
  await page.goto("/");
  const overflows = await page.locator(".fig svg").evaluateAll((svgs) =>
    svgs.flatMap((svg) => {
      const width = (svg as SVGSVGElement).viewBox.baseVal.width;
      return [...svg.querySelectorAll("text")]
        .map((text) => ({ text: text.textContent, right: text.getBBox().x + text.getBBox().width }))
        .filter(({ right }) => right > width);
    }),
  );
  expect(overflows).toEqual([]);
});

test("no id appears twice on the page", async ({ page }) => {
  await page.goto("/");
  const ids = await page.locator("[id]").evaluateAll((els) => els.map((el) => el.id));
  expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([]);
});

// --- contact, from anywhere ----------------------------------------------------------------

for (const [label, width, height] of [["laptop", 1280, 800], ["phone", 375, 700]] as const) {
  test(`"Get in touch" stays in view while scrolling (${label})`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    const cta = page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Get in touch" });
    await expect(cta).toHaveAttribute("href", "#contact");
    for (const id of ["#layer-data", "#journey", "#publications"]) {
      await page.locator(id).evaluate((el) => el.scrollIntoView({ behavior: "instant" }));
      await expect(cta, id).toBeInViewport();
    }
  });

  test(`the nav never covers a story's figure, the gauge or a linked heading (${label})`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/#story-data-1");
    const navBottom = () => page.locator(".site-head").evaluate((el) => el.getBoundingClientRect().bottom);
    const heading = page.locator("#story-data-1");
    await expect.poll(async () => (await heading.evaluate((el) => el.getBoundingClientRect().top)) >= (await navBottom()) - 0.5).toBe(true);
    // Scroll into the story, where its figure sticks.
    await page.locator("[data-story=data-1] .beat").nth(2).evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    await page.waitForTimeout(200);
    const fig = await page.locator("[data-story=data-1] .story-fig").evaluate((el) => el.getBoundingClientRect().top);
    expect(fig).toBeGreaterThanOrEqual((await navBottom()) - 0.5);
    const gauge = await page.locator(".gauge-wrap").evaluate((el) => el.getBoundingClientRect().top);
    expect(gauge).toBeGreaterThanOrEqual((await navBottom()) - 0.5);
  });
}

test("the hero offers email and LinkedIn next to the fit check", async ({ page }) => {
  await page.goto("/");
  const hero = page.getByTestId("hero");
  await expect(hero.getByRole("link", { name: "Email me" })).toHaveAttribute("href", `mailto:${site.email_user}@${site.email_domain}`);
  await expect(hero.getByRole("link", { name: "LinkedIn" })).toHaveAttribute("href", site.links.linkedin);
});

test("a session's command stays on one line, so the cards' images line up", async ({ page }) => {
  await page.goto("/");
  // Long post slugs are cut with an ellipsis rather than wrapped onto a second line.
  for (const cmd of await page.locator("p.term-cmd").all()) {
    const style = await cmd.evaluate((el) => ({ ws: getComputedStyle(el).whiteSpace, to: getComputedStyle(el).textOverflow }));
    expect(style).toEqual({ ws: "nowrap", to: "ellipsis" });
  }
});
