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
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("I build complete AI stacks, with a PhD in making them resilient.");
  await expect(hero.locator("h1 .mark")).toHaveText("PhD");
  await expect(hero.getByTestId("fact")).toHaveText([
    /^13\s*years building software$/,
    /^4\s*countries$/,
    /^PhD\s*TU Munich$/,
    /^8\+\s*papers in top-tier venues$/,
    /^1\s*Intel invention award$/,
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
  await expect(stack.locator(".hero-ticker li")).toHaveText([...site.stack.map((layer) => layer.ticker), site.intro.return_step]);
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

test("the portrait is a 240px polaroid with a caption, 160px on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/");
  const portrait = page.getByTestId("portrait");
  await expect(portrait).toHaveJSProperty("tagName", "IMG");
  // Width and height up front, so the page does not jump when the image arrives.
  await expect(portrait).toHaveAttribute("width", "240");
  await expect(portrait).toHaveAttribute("height", "240");
  await expect.poll(() => portrait.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth)).toBeGreaterThan(0);
  // The layout size: the polaroid's 2° tilt makes the bounding box a little larger.
  const size = () => portrait.evaluate((img: HTMLImageElement) => ({ width: img.offsetWidth, height: img.offsetHeight }));
  expect(await size()).toEqual({ width: 240, height: 240 });
  // A caption about the person in the photo, not a numbered figure.
  const caption = page.locator(".polaroid figcaption");
  await expect(caption).toHaveText("On a rare day away from the terminal");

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
    "Python in place of hex",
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
  await expect(featured.first().getByRole("link")).toHaveAttribute("href", "https://www.vldb.org/pvldb/vol18/p585-tahir.pdf");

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
});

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
