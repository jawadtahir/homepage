// The stack's content, checked in site.yaml itself: six layers, each built and researched,
// with only claims the CV backs. No page is needed.
import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { parse } from "yaml";
import type { Site } from "../src/lib/data";

const site = parse(readFileSync("src/data/site.yaml", "utf8")) as Site;
const layer = (id: string) => site.stack.find((l) => l.id === id)!;

test("the stack has six layers, product to hardware", () => {
  expect(site.stack.map((l) => l.id)).toEqual(["product", "ai", "data", "platform", "network", "hardware"]);
  for (const l of site.stack) {
    const required = [l.name, l.short, l.title, l.built.where, l.built.text, l.researched.where,
      l.researched.voice, l.researched.text, l.researched.venue, l.researched.link_label];
    for (const value of required) expect(value?.trim(), `${l.id}: every field filled`).toBeTruthy();
  }
});

test("every research half names a venue and links somewhere", () => {
  for (const l of site.stack.filter((l) => l.id !== "hardware")) {
    expect(l.researched.url, l.id).toMatch(/^https:\/\//);
  }
});

test("research venues match the spec", () => {
  const venues = { product: "DataEd", ai: "Middleware", data: "VLDB", platform: "DEBS", network: "Middleware", hardware: "IBM" };
  for (const [id, venue] of Object.entries(venues)) expect(layer(id).researched.venue).toContain(venue);
});

test("the stack keeps the platform claims sized-free", () => {
  const text = JSON.stringify(site.stack);
  expect(text).not.toMatch(/\b\d+\s*(GB|CPU|cores?|nodes?|workers?|machines?|networks?|GPUs)\b/i);
  expect(text).not.toMatch(/wireguard|case study|under my desk/i);
  expect(text).not.toMatch(/\bGPUs\b/);
  expect(text).not.toMatch(/GPU (workers|machines|nodes)/i); // one GPU worker, not a fleet
});

test("the AI layer names the real failover order", () => {
  expect(layer("ai").built.text).toMatch(/Qwen.*Gemini.*Ollama/s);
});

test("the hero's model step admits the cloud", () => {
  expect(site.hero_steps).toHaveLength(4);
  expect(site.hero_steps[0]).toMatch(/^→/);
  expect(site.hero_steps[3]).toMatch(/^←/);
  expect(site.hero_steps.some((step) => /cloud or on my GPU/.test(step))).toBe(true);
});

test("teaching lives in the journey", () => {
  const researcher = site.chapters.flatMap((c) => c.entries).find((e) => e.title === "Scientific Researcher");
  expect(researcher?.note).toContain("Cloud Databases");
});
