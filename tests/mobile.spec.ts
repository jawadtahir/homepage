// Legibility on phones: every piece of text is big enough to read without zooming, in portrait
// and in landscape. Sizes are what the reader sees (CSS px on screen), so figure labels count
// the scale of their SVG.
import { expect, test } from "@playwright/test";

const PORTRAIT = [[320, 568], [360, 740], [375, 667], [390, 844]] as const;
/** Short screens (≤ 500px tall, a phone held sideways): the figure stays in view beside its beats. */
const LANDSCAPE = [[667, 375], [740, 360], [844, 390]] as const;

/** Smallest on-screen size of figure labels, beats, and other text. Capitals read bigger, so
 *  uppercase labels and badges get a slightly lower floor. */
const MIN_FIGURE = 11;
const MIN_BEAT = 16.8;
const MIN_TEXT = 14;
const MIN_CAPS = 13;

for (const [width, height] of [...PORTRAIT, ...LANDSCAPE]) {
  test.describe(`${width}×${height}`, () => {
    test.beforeEach(async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.goto("/");
    });

    test("figure labels are readable", async ({ page }) => {
      const sizes = await page.locator(".story figure.fig").evaluateAll((figs) =>
        figs.map((fig) => {
          const text = fig.querySelector<SVGTextElement>("svg text")!;
          const scale = text.getScreenCTM()!.a;
          return { fig: (fig as HTMLElement).dataset.fig, px: parseFloat(getComputedStyle(text).fontSize) * scale };
        }),
      );
      for (const { fig, px } of sizes) expect(px, fig).toBeGreaterThanOrEqual(MIN_FIGURE);
    });

    test("beats keep their full size", async ({ page }) => {
      const sizes = await page.locator(".beat").evaluateAll((els) => els.map((el) => parseFloat(getComputedStyle(el).fontSize)));
      expect(Math.min(...sizes)).toBeGreaterThanOrEqual(MIN_BEAT);
    });

    test("no small text outside the figures", async ({ page }) => {
      const small = await page.evaluate(
        ({ minText, minCaps }) => {
          const out: string[] = [];
          for (const el of document.body.querySelectorAll<HTMLElement>("*")) {
            if (el.closest("svg, script, style")) continue;
            const own = [...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent!.trim());
            if (!own) continue;
            const box = el.getBoundingClientRect();
            if (box.width <= 1 || box.height <= 1) continue; // visually hidden (sr-only) text
            const style = getComputedStyle(el);
            const px = parseFloat(style.fontSize);
            const floor = style.textTransform === "uppercase" ? minCaps : minText;
            if (px < floor) out.push(`${el.tagName.toLowerCase()}.${el.className} ${px}px "${el.textContent!.trim().slice(0, 30)}"`);
          }
          return out;
        },
        { minText: MIN_TEXT, minCaps: MIN_CAPS },
      );
      expect(small).toEqual([]);
    });
  });
}

for (const [width, height] of LANDSCAPE) {
  test(`on a short screen each figure stays beside its beats and plays them (${width}×${height})`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    for (const story of ["product-1", "ai-1"]) {
      const el = page.locator(`[data-story="${story}"]`);
      const fig = el.locator(".story-fig");
      expect(await fig.evaluate((f) => getComputedStyle(f).position)).toBe("sticky");
      const beats = await el.locator(".beat").count();
      for (let n = 1; n <= beats; n++) {
        // The beat's top just past the trigger line (55% of the screen beside the figure).
        await el.locator(`.beat[data-beat="${n}"]`).evaluate((b) => {
          window.scrollTo({ top: b.getBoundingClientRect().top + window.scrollY - window.innerHeight * 0.55 + 4, behavior: "instant" });
        });
        await expect(el, `${story} beat ${n}`).toHaveAttribute("data-beat-current", String(n));
        const [figBox, beat] = await Promise.all([fig.boundingBox(), el.locator(`.beat[data-beat="${n}"]`).boundingBox()]);
        expect(figBox!.x + figBox!.width, `${story} beat ${n} beside the figure`).toBeLessThanOrEqual(beat!.x + 1);
        expect(figBox!.y, `${story} beat ${n}`).toBeGreaterThanOrEqual(0);
        expect(figBox!.y + figBox!.height, `${story} beat ${n}`).toBeLessThanOrEqual(height + 1);
      }
    }
  });
}

test("on a phone the layer strip stays one line and shows the active layer", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/");
  const gauge = page.getByTestId("gauge");
  const rows = await gauge.locator("li").evaluateAll((lis) => new Set(lis.map((li) => Math.round(li.getBoundingClientRect().top))).size);
  expect(rows).toBe(1);
  await page.locator("#layer-hardware").scrollIntoViewIfNeeded();
  await page.evaluate(() => window.scrollBy(0, 200));
  const active = gauge.locator("li.is-active");
  await expect(active).toHaveAttribute("data-layer", "hardware");
  await expect
    .poll(async () => {
      const [strip, item] = await Promise.all([gauge.boundingBox(), active.boundingBox()]);
      return item!.x >= strip!.x - 1 && item!.x + item!.width <= strip!.x + strip!.width + 1;
    })
    .toBe(true);
});
