// The look: paper in the light theme, a terminal in the dark one, with two tones that mean
// something in both. Red pencil marks failure and emphasis; green marks what works, what is
// current and what can be clicked.
import { expect, type Page, test } from "@playwright/test";

/** WCAG contrast ratio of two CSS colours (rgb()/#hex as the browser resolves them). */
async function contrast(page: Page, fg: string, bg: string) {
  return page.evaluate(
    ([fg, bg]) => {
      const rgb = (c: string) => {
        const el = document.createElement("i");
        el.style.color = c;
        document.body.append(el);
        const m = getComputedStyle(el).color.match(/\d+(\.\d+)?/g)!.map(Number);
        el.remove();
        return m.slice(0, 3);
      };
      const lum = (c: string) =>
        rgb(c).map((v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
      const [a, b] = [lum(fg), lum(bg)].sort((x, y) => y - x);
      return (a + 0.05) / (b + 0.05);
    },
    [fg, bg],
  );
}
const token = (page: Page, name: string) => page.evaluate((n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim(), name);

for (const colorScheme of ["light", "dark"] as const) {
  test(`every colour reads on paper and sheet (${colorScheme})`, async ({ browser }) => {
    const context = await browser.newContext({ colorScheme });
    const page = await context.newPage();
    await page.goto("/");
    for (const bg of ["--paper", "--sheet"]) {
      for (const fg of ["--ink", "--ink-soft", "--muted", "--pencil", "--ok"]) {
        expect(await contrast(page, await token(page, fg), await token(page, bg)), `${fg} on ${bg}`).toBeGreaterThanOrEqual(4.5);
      }
      // Lines, borders and focus rings: 3:1.
      for (const fg of ["--pencil-mark", "--ok-mark"]) {
        expect(await contrast(page, await token(page, fg), await token(page, bg)), `${fg} on ${bg}`).toBeGreaterThanOrEqual(3);
      }
    }
    await context.close();
  });
}

test("the dark theme is a terminal: near-black, monospace headings with a prompt", async ({ browser }) => {
  const context = await browser.newContext({ colorScheme: "dark" });
  const page = await context.newPage();
  await page.goto("/");
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe("rgb(13, 17, 23)");
  expect(await page.locator("h2").first().evaluate((el) => getComputedStyle(el).fontFamily)).toContain("IBM Plex Mono");
  await context.close();
});

test("headings are monospace, sections open with a $ prompt, the headline ends in a cursor", async ({ page }) => {
  await page.goto("/");
  // Once the cursor has typed the headline (see "the cursor types the headline").
  await expect(page.locator("h1")).toHaveAttribute("data-typed", "true", { timeout: 8000 });
  for (const sel of ["h1", "h2", "h3"]) expect(await page.locator(sel).first().evaluate((el) => getComputedStyle(el).fontFamily), sel).toContain("IBM Plex Mono");
  const prompt = await page.locator("h2").first().evaluate((el) => getComputedStyle(el, "::before").content);
  expect(prompt).toContain("$");
  const cursor = await page.locator("h1").evaluate((el) => {
    const s = getComputedStyle(el, "::after");
    return { content: s.content, count: s.animationIterationCount, duration: parseFloat(s.animationDuration) };
  });
  expect(cursor.content).toContain("█");
  // It blinks for as long as the page is open, like a terminal's (the owner's call, past WCAG 2.2.2).
  expect(cursor.count).toBe("infinite");
  expect(cursor.duration).toBeGreaterThan(0);
});

test("in the figures, what works is green and what fails is red", async ({ page }) => {
  await page.goto("/");
  const [ok, pencil] = await page.evaluate(() => {
    const probe = (v: string) => {
      const el = document.createElement("i");
      el.style.color = `var(${v})`;
      document.body.append(el);
      const c = getComputedStyle(el).color;
      el.remove();
      return c;
    };
    return [probe("--ok"), probe("--pencil")];
  });
  const notes = await page.locator(".story svg text.fig-note").evaluateAll((els) => els.map((el) => ({ text: el.textContent!.trim(), fill: getComputedStyle(el).fill })));
  const works = /^✓|live|still serving|rejoined|promise kept|efficiency|highly available|secure network|airel\.jawadtahir/;
  for (const { text, fill } of notes) expect(fill, text).toBe(works.test(text) ? ok : pencil);
  expect(notes.filter((n) => works.test(n.text)).length).toBeGreaterThanOrEqual(12);
});

test("what can be clicked or is current is green", async ({ page }) => {
  await page.goto("/");
  const okMark = await page.evaluate(() => {
    const el = document.createElement("i");
    el.style.color = "var(--ok-mark)";
    document.body.append(el);
    const c = getComputedStyle(el).color;
    el.remove();
    return c;
  });
  const ok = await page.evaluate(() => {
    const el = document.createElement("i");
    el.style.color = "var(--ok)";
    document.body.append(el);
    const c = getComputedStyle(el).color;
    el.remove();
    return c;
  });
  expect(await page.locator("main p a").first().evaluate((el) => getComputedStyle(el).textDecorationColor)).toBe(okMark);
  expect(await page.locator("h1 .mark").evaluate((el) => getComputedStyle(el).textDecorationColor)).toBe(okMark);
  expect(await page.locator(".story-link a").first().evaluate((el) => getComputedStyle(el).color)).toBe(ok);
  expect(await page.locator(".chip").first().evaluate((el) => getComputedStyle(el).color)).toBe(ok);
  // Emphasis stays red pencil.
  expect(await page.locator(".greeting").evaluate((el) => getComputedStyle(el).color)).not.toBe(ok);
});

test("the cursor types the headline, which stays whole for screen readers", async ({ page }) => {
  const headline = "I study failure in distributed systems, and build AI stacks that survive it.";
  await page.goto("/");
  const h1 = page.locator("h1");
  await expect(h1).toHaveClass(/is-typing/);
  // While it is typed, the heading keeps its full name, and only part of it shows.
  await expect(page.getByRole("heading", { level: 1, name: headline })).toBeVisible();
  const shown = () => h1.evaluate((el) => [el.querySelectorAll(".tw.is-typed").length, el.querySelectorAll(".tw").length]);
  const [typed, total] = await shown();
  expect(total).toBe(headline.length);
  expect(typed).toBeLessThan(total);
  // The typing cursor sits on the line of the last character typed, not above it.
  await expect.poll(async () => (await shown())[0]).toBeGreaterThan(50);
  // (The block comes from a fallback font, whose box is a little taller than the text's, so
  // their middles are compared: half a line off would be about 0.55em; allowed is 0.2em.)
  const [last, cursor, size] = await h1.evaluate((el) => {
    const typed = el.querySelectorAll(".tw.is-typed");
    const glyph = document.createRange();
    glyph.selectNodeContents(el.querySelector(".tw-cursor")!);
    const middle = (r: DOMRect) => (r.top + r.bottom) / 2;
    return [middle(typed[typed.length - 1].getBoundingClientRect()), middle(glyph.getBoundingClientRect()), parseFloat(getComputedStyle(el).fontSize)];
  });
  expect(Math.abs(cursor - last)).toBeLessThan(size * 0.2);
  // The characters not typed yet keep their place: the heading does not change size.
  await page.evaluate(() => document.fonts.ready);
  const height = await h1.evaluate((el) => el.getBoundingClientRect().height);
  await expect(h1).toHaveAttribute("data-typed", "true", { timeout: 8000 });
  expect(await h1.evaluate((el) => el.getBoundingClientRect().height)).toBe(height);
  // Then the original text is back, with its underlined phrase on one line.
  await expect(h1).toHaveText(headline);
  await expect(h1.locator(".tw, .tw-cursor")).toHaveCount(0);
  await expect(h1).not.toHaveAttribute("aria-label");
  expect(await h1.locator(".mark").evaluate((el) => el.getClientRects().length)).toBe(1);
});

test("the headline is typed for visitors who ask for reduced motion too", async ({ browser }) => {
  // The owner's call: the typing is the page's signature, and it moves nothing but the cursor.
  const context = await browser.newContext({ reducedMotion: "reduce" });
  const page = await context.newPage();
  await page.goto("/");
  const h1 = page.locator("h1");
  await expect(h1).toHaveClass(/is-typing/);
  await expect(h1).toHaveAttribute("data-typed", "true", { timeout: 8000 });
  await context.close();
});
