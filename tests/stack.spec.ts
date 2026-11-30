// The stack: six layer scenes, top to bottom, each showing what was built and what was
// researched there, with a gauge that links to every layer.
import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { parse } from "yaml";
import type { Site } from "../src/lib/data";

const site = parse(readFileSync("src/data/site.yaml", "utf8")) as Site;
const IDS = ["product", "ai", "data", "platform", "network", "hardware"];

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
});

test("the stack goes down six layers", async ({ page }) => {
  await page.goto("/");
  const scenes = page.locator("#stack [data-testid=scene]");
  expect(await scenes.evaluateAll((els) => els.map((el) => el.id))).toEqual(IDS.map((id) => `layer-${id}`));
  await expect(scenes.locator(".scene-label")).toHaveText([
    /^Layer 6 · Product/, /^Layer 5 · AI/, /^Layer 4 · Data/, /^Layer 3 · Platform/, /^Layer 2 · Network/, /^Layer 1 · Hardware/,
  ]);
  const gauge = page.getByTestId("gauge").getByRole("link");
  expect(await gauge.evaluateAll((links) => links.map((a) => a.getAttribute("href")))).toEqual(IDS.map((id) => `#layer-${id}`));
});

test("every layer shows what was built and what was researched", async ({ page }) => {
  await page.goto("/");
  for (const layer of site.stack) {
    const scene = page.locator(`#layer-${layer.id}`);
    await expect(scene.getByRole("heading", { level: 3 })).toHaveText(layer.title);
    for (const half of [".built", ".researched"]) {
      await expect(scene.locator(half)).toHaveCount(1);
      const figure = scene.locator(`${half} figure.fig`);
      await expect(figure).toHaveCount(1);
      await expect(figure.locator("svg[role=img]")).toHaveAccessibleName(/.{12,}/);
      await expect(figure.locator("figcaption")).not.toBeEmpty();
    }
    const researched = scene.locator(".researched");
    await expect(researched).toContainText(layer.researched.venue);
    await expect(researched).toContainText(layer.researched.voice);
    if (layer.researched.url) {
      const link = researched.getByRole("link", { name: layer.researched.link_label });
      await expect(link).toHaveAttribute("href", layer.researched.url);
      await expect(link).toHaveAttribute("target", "_blank");
    }
  }
});

test("built and researched carry equal weight", async ({ page }) => {
  await page.goto("/");
  for (const id of IDS) {
    const built = (await page.locator(`#layer-${id} .built`).boundingBox())!;
    const researched = (await page.locator(`#layer-${id} .researched`).boundingBox())!;
    expect(Math.abs(built.width - researched.width) / built.width, id).toBeLessThan(0.02);
    expect(Math.abs(built.y - researched.y), id).toBeLessThan(4);
    const size = (half: string) => page.locator(`#layer-${id} ${half} h4`).evaluate((el) => getComputedStyle(el).fontSize);
    expect(await size(".built"), id).toBe(await size(".researched"));
  }
});

test("on a phone the halves stack, built first", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto("/");
  for (const id of IDS) {
    const built = (await page.locator(`#layer-${id} .built`).boundingBox())!;
    const researched = (await page.locator(`#layer-${id} .researched`).boundingBox())!;
    expect(researched.y, id).toBeGreaterThan(built.y + built.height - 1);
  }
});

test("the final frame needs no script", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("/");
  const steps = await page.locator("#stack .step").evaluateAll((els) => els.map((el) => Number(getComputedStyle(el).opacity)));
  expect(steps.length).toBeGreaterThan(30);
  expect(steps.every((o) => o === 1)).toBe(true);
  const transients = await page.locator("#stack .transient").evaluateAll((els) => els.map((el) => Number(getComputedStyle(el).opacity)));
  expect(transients.length).toBeGreaterThan(5);
  expect(transients.every((o) => o === 0)).toBe(true);
  await context.close();
});

test("AIRel is live and one click away", async ({ page }) => {
  await page.goto("/");
  const product = page.locator("#layer-product");
  await expect(product.getByTestId("live")).toHaveText("Live");
  const tryIt = product.getByRole("link", { name: "Try it" });
  await expect(tryIt).toHaveAttribute("href", "https://airel.jawadtahir.de/");
  await expect(tryIt).toHaveAttribute("target", "_blank");
});

test("the platform figure keeps every control-plane node on the secure network", async ({ page }) => {
  await page.goto("/");
  const svg = page.locator("[data-fig=platform-built] svg");
  const boxes = await svg.locator(".cp rect").evaluateAll((rects) =>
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
  for (const text of ["cloud A", "cloud B", "cloud C", "secure network", "one Kubernetes cluster"]) await expect(svg).toContainText(text);
});

test("the AI figure tells the failover and the grounding check", async ({ page }) => {
  await page.goto("/");
  const svg = page.locator("[data-fig=ai-built] svg");
  for (const text of ["Qwen", "Ollama · GPU", "grounding check", "led 12 people", "every line sourced"]) await expect(svg).toContainText(text);
});
