// The journey's ordering, tested directly: newestFirst() is a pure function.
import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { parse } from "yaml";
import { type Chapter, type Entry, newestFirst } from "../src/lib/journey";

const entry = (title: string, end: string): Entry => ({ kind: "work", title, org: "Org", when: "", end });
const chapter = (place: string, entries: Entry[]): Chapter => ({ place, years: "", title: place, entries });

test("newestFirst puts ongoing entries first", () => {
  const [only] = newestFirst([chapter("A", [entry("old", "2025-11"), entry("now", "present"), entry("recent", "2026-11")])]);
  expect(only.entries.map((e) => e.title)).toEqual(["now", "recent", "old"]);
});

test("newestFirst orders chapters by their newest entry", () => {
  const sorted = newestFirst([
    chapter("Lahore", [entry("a", "2013-08"), entry("b", "2017-03")]),
    chapter("Now", [entry("c", "2026-11"), entry("d", "present")]),
    chapter("Munich", [entry("e", "2020-02")]),
  ]);
  expect(sorted.map((c) => c.place)).toEqual(["Now", "Munich", "Lahore"]);
});

test("newestFirst keeps YAML order on ties and leaves its input alone", () => {
  const input = [chapter("A", [entry("first", "2020-02"), entry("second", "2020-02"), entry("older", "2019-12")])];
  const snapshot = structuredClone(input);
  const [only] = newestFirst(input);
  expect(only.entries.map((e) => e.title)).toEqual(["first", "second", "older"]);
  expect(input).toEqual(snapshot);
});

test("the real journey data is newest first and has every degree", () => {
  const site = parse(readFileSync("src/data/site.yaml", "utf8")) as { chapters: Chapter[] };
  const chapters = newestFirst(site.chapters);
  const entries = chapters.flatMap((c) => c.entries);
  expect(entries[0].title).toBe("Independent engineer");
  expect(entries[1].title).toBe("Distributed Systems Engineer");
  const study = entries.filter((e) => e.kind === "study").map((e) => e.title);
  expect(study).toContain("Ph.D. Computer Science");
  expect(study.filter((t) => t === "M.S. Computer Science")).toHaveLength(2);
  expect(study).toContain("B.Sc. Computer Engineering");
  expect(chapters[0].place).toBe("Munich");
  expect(chapters[0].years).toBe("2026–now");
  expect(chapters.at(-1)!.place).toBe("Lahore");
});
