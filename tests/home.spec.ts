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
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "An engineer and researcher building performant, fault-tolerant AI and data systems, in the cloud and on-prem.",
  );
  await expect(hero.locator("h1 .mark")).toHaveText("fault-tolerant");
  await expect(hero.getByTestId("fact")).toHaveText([
    /^13\s*years building software$/,
    /^4\s*countries$/,
    /^PhD\s*TU Munich$/,
    /^8\+\s*papers in top-tier venues$/,
    /^1\s*Intel invention award$/,
  ]);
  await expect(page.getByText("Today I work across")).toHaveCount(0);
  await expect(page.getByText("In this report")).toHaveCount(0);
  await expect(hero.getByRole("link", { name: "Scroll to see what I'm building" })).toHaveAttribute("href", "#building");
  await expect(hero.getByRole("link", { name: "What I've done" })).toHaveCount(0);
  await expect(hero.locator("a.btn")).toHaveCount(1);
  await expect(hero.getByRole("link", { name: "Check my fit for your job" })).toHaveAttribute("href", site.links.match);
  // No work (figures, diagrams) before the introduction.
  const figureBeforeH1 = await page.evaluate(() => {
    const h1 = document.querySelector("h1")!;
    return [...document.querySelectorAll("figure")].some(
      (figure) => figure.compareDocumentPosition(h1) & Node.DOCUMENT_POSITION_FOLLOWING,
    );
  });
  expect(figureBeforeH1).toBe(false);
});

test("the hook fits above the fold on a laptop", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  const hero = page.getByTestId("hero");
  const boxes = [
    await page.getByRole("heading", { level: 1 }).boundingBox(),
    ...(await Promise.all((await hero.getByTestId("fact").all()).map((fact) => fact.boundingBox()))),
    await hero.getByRole("link", { name: "Scroll to see what I'm building" }).boundingBox(),
    await hero.getByRole("link", { name: "Check my fit for your job" }).boundingBox(),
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

// --- §1 Now -----------------------------------------------------------------------------

test("§1 opens with what Jawad builds, not who employs him", async ({ page }) => {
  await page.goto("/");
  const now = page.locator("#now");
  await expect(now.getByRole("heading", { level: 2 })).toHaveText("AI and data systems that keep working when a piece fails");
  await expect(now.locator("p:not(.label)").first()).not.toHaveText(/independent|since december|employ/i);
  await expect(now).toContainText("Daisytuner");
  await expect(now).toContainText("vLLM");
});

test("AIRel is live and one click away", async ({ page }) => {
  await page.goto("/");
  const now = page.locator("#now");
  await expect(now.getByRole("heading", { level: 3 })).toHaveText("AIRel");
  await expect(now.getByTestId("live")).toHaveText("Live");
  const fit = now.getByRole("link", { name: "Check my fit for a job" });
  await expect(fit).toHaveAttribute("href", site.links.match);
  await expect(fit).toHaveAttribute("target", "_blank");
  await expect(now.getByRole("link", { name: "Try it now" })).toHaveCount(0);
  await expect(now.getByTestId("feature-label")).toHaveText([
    "Hybrid LLMs", "RAG", "Grounding", "Distributed processing", "Distributed data", "Shipping",
  ]);
  await expect(now.getByRole("link", { name: "View my CV" })).toHaveAttribute("href", site.links.cv);
});

test("AIRel promises grounded CVs and cover letters, on distributed workers and data", async ({ page }) => {
  await page.goto("/");
  const now = page.locator("#now");
  const feature = (label: string) => now.locator("li", { has: page.getByTestId("feature-label").getByText(label, { exact: true }) });
  await expect(now).toContainText("grounded CV and cover letter");
  await expect(feature("Grounding")).toContainText("CV or cover letter");
  await expect(feature("Distributed processing")).toContainText("distributed workers");
  await expect(feature("Distributed data")).toContainText("MongoDB, Qdrant and MinIO");
  await expect(feature("Distributed data")).toContainText("replicas");
  await expect(now.locator("svg")).toContainText("CV + cover letter");
});

test("no case study anywhere", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("body")).not.toContainText(/case study/i);
});

test("figure 1 has an accessible name, a caption and the steps of the story", async ({ page }) => {
  await page.goto("/");
  const figure = page.locator("#now figure");
  await expect(figure.getByRole("img", { name: /AIRel/ })).toBeVisible();
  await expect(figure.locator("figcaption")).toHaveText(/^Fig\. 1: what AIRel does with a job ad$/);
  for (const text of ["Qwen", "Ollama · GPU", "grounding check", "every line sourced"]) await expect(figure.locator("svg")).toContainText(text);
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

// --- §2 Platform ------------------------------------------------------------------------

test("§2 is the platform Jawad builds and runs, on Kubernetes", async ({ page }) => {
  await page.goto("/");
  const platform = page.locator("#platform");
  await expect(platform.getByRole("heading", { level: 2 })).toHaveText("A highly available Kubernetes platform across cloud and on-prem");
  await expect(platform.getByTestId("feature-label")).toHaveText([
    "Kubernetes", "High availability", "Replication", "Secure network", "Worker pool", "Local LLMs", "Everything as code",
  ]);
  const figure = platform.locator("figure");
  await expect(figure.getByRole("img", { name: /platform/i })).toBeVisible();
  await expect(figure.locator("figcaption")).toHaveText("Fig. 2: the platform I build and run");
  for (const text of ["cloud A", "cloud B", "cloud C", "secure network", "on-prem workers", "cloud workers", "one Kubernetes cluster", "GPU: local LLMs"]) {
    await expect(figure.locator("svg")).toContainText(text);
  }
});

test("field notes only show entries that have a URL", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#platform")).toBeVisible();
  const published = site.field_notes.filter((note) => note.url);
  const notes = page.getByTestId("field-note");
  await expect(notes).toHaveCount(published.length);
  if (published.length === 0) await expect(page.locator("#platform").getByText("Field notes")).toHaveCount(0);
  for (const [i, note] of published.entries()) {
    await expect(notes.nth(i).getByRole("link", { name: note.title })).toHaveAttribute("href", note.url!);
  }
});

// --- §4 Research and teaching: the PhD tools --------------------------------------------

test("research opens with the three tools from the PhD", async ({ page }) => {
  await page.goto("/");
  const research = page.locator("#research");
  await expect(research.getByRole("heading", { level: 2 })).toHaveText("What I researched, and what I taught");
  const tools = research.getByTestId("tool");
  await expect(tools).toHaveCount(3);
  await expect(tools.nth(0)).toContainText("PGVal");
  await expect(tools.nth(1)).toContainText("Challenger 2.0");
  await expect(tools.nth(2)).toContainText("pTA");
  await expect(tools.nth(0)).toContainText("VLDB '25");
  await expect(tools.nth(0).getByRole("link", { name: "PGVal" })).toHaveAttribute("href", "https://github.com/jawadtahir/DSPF-BM");
  await expect(tools.nth(1)).toContainText("Co-chair of the ACM DEBS Grand Challenge since 2021. Built its benchmarking platform");
  await expect(tools.nth(1)).toContainText("50%");
  await expect(tools.nth(2).getByRole("link", { name: "pTA" })).toHaveAttribute("href", "https://doi.org/10.1145/3596673.3596975");
  await expect(tools.nth(2)).toContainText("fault tolerance");
  await expect(research).not.toContainText("IBM");
});

// --- §3 Journey -------------------------------------------------------------------------

test("the journey reads newest first with consistent chapter headers", async ({ page }) => {
  await page.goto("/");
  const journey = page.locator("#journey");
  await expect(journey.getByRole("heading", { level: 2 })).toHaveText("Professional journey");
  for (const part of ["§3", "Journey", "2009–now"]) await expect(journey.locator(".section-label")).toContainText(part);
  const chapters = journey.getByTestId("chapter");
  await expect(chapters).toHaveCount(4);
  const places = await journey.getByTestId("place").allTextContents();
  for (const place of places) expect(place.trim()).toMatch(/^[^·]+( · [^·]+)* · \d{4}–(\d{2}|now)$/);
  expect(places[0].trim()).toBe("Munich · 2026–now");
  expect(places.at(-1)).toContain("Lahore");
  await expect(chapters.first().getByTestId("entry").first()).toContainText("Independent engineer");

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

test("journey tags and places do not share the accent colour", async ({ page }) => {
  await page.goto("/");
  const pencil = await page.locator(".section-label b").first().evaluate((el) => getComputedStyle(el).color);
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

// --- §4 Research and teaching: papers and teaching ---------------------------------------

test("§4 features three papers and folds the rest", async ({ page }) => {
  await page.goto("/");
  const research = page.locator("#research");
  const featured = research.getByTestId("featured");
  await expect(featured).toHaveCount(3);
  await expect(featured.first().getByRole("link")).toHaveAttribute("href", "https://www.vldb.org/pvldb/vol18/p585-tahir.pdf");

  const details = research.locator("details");
  await expect(details).not.toHaveAttribute("open", /.*/);
  const rest = details.getByTestId("publication");
  await expect(rest).toHaveCount(7);
  await expect(rest.first()).toContainText("Resilient Stream Processing");
  await expect(rest.last()).toContainText("2021");
  await expect(rest.first()).toBeHidden();
  await details.locator("summary").click();
  for (const pub of await rest.all()) await expect(pub).toBeVisible();

  await expect(research.getByTestId("teaching")).toHaveText([
    /^Cloud Databases\s*TU Munich · 5 semesters$/,
    /^Distributed Systems, teaching assistant\s*TU Munich \(2 semesters\) and University of Toronto \(2023\)$/,
  ]);
  await expect(research.getByRole("link", { name: "All publications on Google Scholar", exact: true })).toBeVisible();
});

// --- toolbox, writing, contact ------------------------------------------------------------

test("the copy reads cleanly: no comma splice, no tense mix", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#platform")).toContainText("One cluster runs everything: the apps, their data stores and the models.");
  await expect(page.locator("#research")).not.toContainText("Co-chaired");
});

test("writing says what the blog covers and links to it", async ({ page }) => {
  await page.goto("/");
  const writing = page.locator("#writing");
  await expect(writing).toContainText(site.writing_intro);
  await expect(writing).toContainText("research and benchmark work");
  await expect(writing.getByRole("heading", { level: 2 })).toHaveText("From the blog");
  await expect(writing.getByRole("link", { name: "All posts on the blog" })).toHaveAttribute("href", site.links.blog);
});

test("the toolbox has four groups from the CV", async ({ page }) => {
  await page.goto("/");
  const groups = page.locator("#toolbox").getByTestId("tool-group");
  await expect(groups.getByRole("heading")).toHaveText(["AI & LLMs", "Infrastructure", "Data & streaming", "Languages & web"]);
  await expect(groups.first()).toContainText("vLLM");
  await expect(groups.first()).toContainText("RAG");
});

test("contact leads with the fit check", async ({ page }) => {
  await page.goto("/");
  const contact = page.locator("#contact");
  await expect(contact).toContainText(site.contact_line);
  await expect(contact.getByRole("link", { name: "Check my fit for your job" })).toHaveAttribute("href", site.links.match);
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

test("the hybrid feature matches production: Qwen, then Gemini, then Ollama on the GPU", async ({ page }) => {
  await page.goto("/");
  const hybrid = page.locator("#now li", { has: page.getByTestId("feature-label").getByText("Hybrid LLMs") });
  for (const word of ["Qwen", "Gemini", "Ollama", "GPU"]) await expect(hybrid).toContainText(word);
});

test("every control-plane node in Fig. 2 is connected to the secure network", async ({ page }) => {
  await page.goto("/");
  const svg = page.locator("#platform svg");
  const boxes = await svg.locator(".s-cpA rect, .s-cpB rect, .s-cpC rect").evaluateAll((rects) =>
    rects.map((r) => { const b = (r as SVGRectElement).getBBox(); return { left: b.x, right: b.x + b.width, bottom: b.y + b.height }; }),
  );
  const links = await svg.locator("line.fig-dashed").evaluateAll((lines) =>
    lines.map((l) => ({ x1: Number(l.getAttribute("x1")), x2: Number(l.getAttribute("x2")), y1: Number(l.getAttribute("y1")), y2: Number(l.getAttribute("y2")) })),
  );
  expect(boxes).toHaveLength(3);
  for (const box of boxes) {
    const linked = links.some((l) => l.x1 === l.x2 && l.x1 > box.left && l.x1 < box.right && Math.min(l.y1, l.y2) === box.bottom);
    expect(linked, JSON.stringify(box)).toBe(true);
  }
});

test("the platform says what runs locally without giving away its size", async ({ page }) => {
  await page.goto("/");
  const platform = page.locator("#platform");
  await expect(platform).toContainText("Kubernetes");
  // The local-model work stays: open models deployed and tuned on GPU.
  await expect(platform).toContainText("deploy and tune");
  const text = (await platform.textContent()) ?? "";
  expect(text).not.toMatch(/wireguard/i);
  // No sizes: no counts of cores, memory, cards, nodes or machines, and no "under my desk".
  expect(text).not.toMatch(/\b\d+\s*(GB|CPU|cores?|nodes?|workers?|machines?|networks?)\b/i);
  expect(text).not.toMatch(/worker 2|two networks|under my desk|a second machine|small cluster/i);
});

test("sections are numbered through both parts", async ({ page }) => {
  await page.goto("/");
  const labels = { now: "§1", platform: "§2", journey: "§3", research: "§4", writing: "§5", toolbox: "Appendix A" };
  for (const [id, label] of Object.entries(labels)) await expect(page.locator(`#${id} .section-label`)).toContainText(label);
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
  const details = page.locator("#research details");
  const count = await details.getByTestId("publication").count();
  await expect(details.locator("summary")).toHaveText(`${count} more publications`);
});

test("the research introduction speaks of the PhD and claims only the faults it covered", async ({ page }) => {
  await page.goto("/");
  const intro = page.locator("#research .intro");
  await expect(intro).toContainText("During my PhD");
  await expect(intro).toContainText("when the infrastructure under them fails");
  await expect(intro).not.toContainText("Before AI");
  await expect(intro).not.toContainText("disk");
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
