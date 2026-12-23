# JKU scene 4, tuning landscape: implementation plan

**Goal:** scene 4 (beats 4.1–4.5) becomes one throughput map that the story plays on.
**Spec:** `docs/superpowers/specs/2026-12-23-jku-config-landscape-design.md`
**Architecture:** `src/lib/config-map.ts` holds the pure geometry (fields, samples, annealing paths), used at
build time to draw the SVG and in the browser to repaint it. `SceneConfig.astro` draws and moves it.

## Global constraints
Beat ids stay 4.1–4.5; no quote marks; the map is labelled "illustration, not measured data"; a jump or
reload shows the same end state as a played beat; fits 1920×1080 and 1280×720.

## Tasks (each: failing test → code → test passes)
- [x] **1. Map, 4.1–4.3.** `throughput(p, workload)`, `failureCost(p)`, `samples()` in `config-map.ts`; two-column
  layout; five sliders; probe; the peak moves between workloads; first samples on 4.3.
  Tests: map and note visible on every beat; the map is on the right of the text; five sliders; workload B on 4.2.
- [x] **2. The lab's search, 4.4.** 30 samples, 18 `.stopped`, 6 `.anneal` paths, `.best`, "+23 %".
  Tests: those counts; the best mark is at the map's peak; the search is gone on 4.5.
- [x] **3. Failure cost and the agent, 4.5.** Red layer spreads from a crash; `.agent-walk`; loop; trade-off slider.
  Tests: loop labels; both trade-off ends; the agent's end point has high throughput and low failure cost.

## Review focus
- Fast presses through 4.1–4.5 end in the same state as a jump to 4.5 (test in task 3).
- Going back from 4.5 to 4.3 removes the failure layer and the search (test in task 3).
- Nothing overflows the scene at 1280×720 or 1920×1080 (test in task 3).
