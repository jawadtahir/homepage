# Homepage v3.1 "two stories per layer" Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace v3's side-by-side layer scenes with two visual stories per layer. Each story's
figure stays in view while its beats scroll past, and each beat triggers exactly one figure
transition. Fix the hero ticker so it describes the lit layer, and make the hero rows links.

**Architecture:** Content lives in `site.yaml` (`stack[].stories[]`). Each layer `Scene` renders
two `Story` components. A story is an intro, a CSS-sticky figure and an `<ol>` of beats.
Figures are drawn in their final frame and marked up with `data-beat`, `transient`,
`interrupted`, `data-focus`, `token` and `flow`. `src/scripts/motion.ts` builds one GSAP
timeline per story, with a label per beat, and plays to the current beat's label when a beat
crosses the middle of the screen. There is no pinning.

**Tech Stack:** Astro 7, TypeScript, `gsap` 3.15 (ScrollTrigger, MotionPathPlugin), Playwright
(Chrome).

**Spec:** `docs/superpowers/specs/2026-11-30-homepage-v3-1-stories-design.md`. It holds the
twelve stories' beats and facts, so read it first. Mockups:
`/home/foobar/blog/.superpowers/brainstorm/1118415-1796063615/content/`
(`product-story-v3.html`, `ai-data-v2.html`, `v3-1-layout.html`).

## Global Constraints

- **Branch and pushes:**
  - Work on branch `v3-stack-story` (PR #1). Never push or merge `main`, because it deploys.
  - Don't push the branch until Jawad asks.
  - No Co-Authored-By or "Generated with" lines in commits.
- **Running things:**
  - From `/home/foobar/blog/homepage`, with Node 26 (`source ~/.nvm/nvm.sh && nvm use`).
  - Tests: `PW_CHANNEL=chrome npx playwright test [file] [-g name]`. Then `npm run check`, which
    must report 0 errors.
- **Carried over from v3:**
  - CSP `script-src 'self'; style-src 'self'`: no inline `<script>` (JSON-LD excepted), no
    `<style>` element or `style=""` in served HTML.
  - Final frame first: without JavaScript every figure is complete and every beat is readable.
  - Figures move for every visitor, reduced motion included. Only the hero loops, and it keeps
    its Pause button.
  - Claim guards: no sizes, no plural GPUs or "GPU workers", no cloud vendor names, no
    "WireGuard", no "case study". The hero's Hardware line keeps "in the cloud or on my GPU".
- **Generic terms in figures and beats** (spec): banned
  `/Qdrant|BM25|Redis|Kafka|Flink|Storm|Envoy|WireGuard|Ollama|vLLM|Gemini|Qwen/`. GitHub,
  Kubernetes, AIRel, PGVal, pTA, Challenger, TU Munich, Daisytuner, IBM and venue names are
  allowed. Link labels (paper titles) are exempt. Write intros generically too.
- **Figure text and layout:**
  - SVG text is 11.5px in a viewBox 420 wide (mono ≈ 6.9px per character). Measure every label
    against its box before drawing it.
  - Every token travels only along a drawn connector.
  - Copy and facts come from the spec's "The twelve stories". Jawad's confirmations are in that
    section: PGVal's throughput stays low until the worker restarts, pTA stops a node, and the
    platform is in the present tense.

## Review Focus

1. **Fast scrolling or a jump past several beats** (the scrollbar, the End key, a gauge click).
   The story must land on the state of the beat now in the middle, without replaying every
   transition and without two stories animating at once. Task 3:
   `a jump lands on the right beat without replaying`.
2. **Scrolling back up through a story.** Each beat reverses to the previous state, including
   tokens returning along their paths and transients reappearing. Task 3:
   `scrolling back reverses each beat`.
3. **Short and narrow screens** (740×360, 320×640). The sticky figure must never cover the
   current beat or a label; on a short screen it scrolls normally. Task 2: `on short screens the
   figure is not sticky and covers nothing`.
4. **A screen that is very tall relative to the story** (1920×1080, short stories such as
   Hardware 2). Several beats may sit inside the middle band at once, but exactly one is
   current. Task 3: `exactly one beat is current at 1920×1080`.
5. **Resizing or rotating after load.** Beat triggers recompute, the current beat stays
   consistent, and there is no sideways scroll. Task 3:
   `after a resize the current beat follows the middle of the screen`.

---

### Task 1: Story content and types

**Files:**
- Modify: `src/data/site.yaml`: each layer gets `ticker` and `stories` (two each), and
  `intro.return_step` is added. Remove `hero_steps`, each layer's `title`, `built`,
  `researched` and `posts`.
- Modify: `src/lib/data.ts`
- Modify: `tests/content.spec.ts` (rewrite)

**Interfaces:**
- Produces (`src/lib/data.ts`):
  ```ts
  export type StoryKind = "built" | "researched";
  /** One visual story: an intro, a figure, and beats (one figure transition each). */
  export interface Story {
    kind: StoryKind;
    title: string;
    intro: string;
    beats: string[];
    venue?: string;                          // researched stories: e.g. "VLDB '25"
    link?: { label: string; url: string };
  }
  export interface Layer { id: LayerId; name: string; short: string; ticker: string; stories: [Story, Story] }
  // Site: intro gains `return_step: string`; `hero_steps` is removed.
  ```
- Note: `Scene.astro`, `HeroStack.astro` and `Stack.astro` still read the old fields. This task
  updates them only enough to type-check, and Tasks 2 and 4 replace them. Allowed shims:
  `Scene` renders nothing per layer, and `HeroStack` reads `layer.ticker` plus
  `intro.return_step`.

- [ ] **Step 1: Write the failing tests** (`tests/content.spec.ts`, node-only, parsing the YAML as
  today):
  - `every layer tells two stories`: 6 layers in the order product, ai, data, platform,
    network, hardware. Each has exactly 2 stories, `kind` ∈ {built, researched}, and non-empty
    `title`, `intro`, and `beats` with 3–6 entries. Each has a non-empty `ticker`.
  - `the kinds follow the spec`: the kinds are
    `[[built,researched],[built,built],[researched,built],[built,researched],[researched,built],[built,researched]]`.
  - `researched stories name a venue and link to it`: every `researched` story has `venue` and
    `link.url` matching `/^https:\/\//`, except hardware's second (IBM), whose `venue` contains
    "IBM".
  - `figures and beats use generic terms`: the joined `beats` and `title` of every story fail
    the banned regex from Global Constraints.
  - `the stack keeps its claims sized-free`: keep v3's guards on `JSON.stringify(site.stack)`
    (sizes, `wireguard|case study|under my desk`, `\bGPUs\b`, `GPU (workers|machines|nodes)`).
  - `the hero's lines`: `stack.map(l => l.ticker)` all start with "→".
    `intro.return_step` starts with "←". The hardware ticker matches `/cloud or on my GPU/`.
  - `the AI pipeline is the real one`: ai story 1 beats, joined, match
    `/meaning.*keyword.*fused.*reranker.*gap.*LLM.*[Gg]rounding/s`.
  - `PGVal's throughput stays down until the worker restarts`: data story 1 beats contain
    `/crash/` and `/restarts/`.
  - Keep `teaching lives in the journey`.

- [ ] **Step 2: Run** `PW_CHANNEL=chrome npx playwright test tests/content.spec.ts`. Expected:
  FAIL (`stories` undefined).

- [ ] **Step 3: Write the content and types.** Use the twelve stories' titles, intros and beats
  from the spec. Each layer's `short`:

  | Layer | `short` |
  |---|---|
  | product | AIRel, shipped |
  | ai | the RAG pipeline |
  | data | stream processing |
  | platform | Kubernetes, highly available |
  | network | one encrypted network |
  | hardware | models on my GPU |

  The tickers and `return_step` come from the spec's hero table. Links reuse v3's URLs (AIRel,
  the pTA DOI, the VLDB PDF, Challenger's DOI, and the Scholar profile for the Kafka paper).
  Add the types, and apply the shims described above.

- [ ] **Step 4: Run** the tests, then `npm run check`. Expected: PASS and 0 errors.

- [ ] **Step 5: Commit** `git add -A && git commit -m "Content: two stories per layer, a ticker line per layer"`.

---

### Task 2: Story layout, figure contract, twelve figures (static final frames)

**Files:**
- Create: `src/components/Story.astro`
- Rewrite: `src/components/Scene.astro` (the layer label plus two `Story` components)
- Modify: `src/components/Stack.astro` (no change to the gauge markup)
- Rewrite: `src/components/figures/Figure.astro`, which gains a `beats` prop
- Replace the twelve v3 figure files with `figures/{ProductShip,ProductPta,AiRag,AiFailover,DataPgval,DataRequeue,PlatformHa,PlatformChallenger,NetworkFaults,NetworkMesh,HardwareGpu,HardwareScheduling}.astro`
- Modify: `figures/index.ts`, `src/styles/global.css` (the `.transient`, `.interrupted` and
  `.flow` base rules)
- Rewrite: `tests/stack.spec.ts`
- Modify: `tests/home.spec.ts` (point the figure size, overflow and dark-mode tests at
  `.story .fig svg`)

**Interfaces:**
- Consumes: `Layer`, `Story` (Task 1).
- Produces the markup contract that Task 3 reads:
  - `Scene`: `<article class="scene" id="layer-{id}" data-layer data-testid="scene">` with
    `<p class="label scene-label"><b>Layer {n}</b> · {name}</p>`, then two stories. The scene
    gets `scroll-margin-top: 4rem` at ≤ 720px.
  - `Story`: a `<div class="story" data-story="{id}-{1|2}" data-testid="story">` containing, in
    order:
    - `<p class="label story-kind">Story {1|2} · {kind}</p>`
    - `<h3>{title}</h3>`
    - `<p class="story-intro">`
    - `<div class="story-body">`, holding `<div class="story-fig">` (the sticky figure) and
      `<ol class="beats">`, whose items are `<li class="beat" data-beat="{n}">`
    - an optional `<p class="story-link">`, with the venue chip and the link
  - `figures/index.ts`: `export const figures: Record<LayerId, [Component, Component]>`.
  - `Figure.astro` props: `{ fig: string; beats: number; height: number; title: string; caption: string }`.
    It renders `<figure class="fig" data-fig={fig} data-beats={beats}>`. The SVG has a 420-wide
    viewBox and keeps v3's `role="img"`, `title` and `figcaption`.
  - Inside a figure:
    - `data-beat="n"`: appears at beat n.
    - `class="transient" data-beat="n" data-until="m"`: shown only for beats n to m−1.
    - `class="interrupted" data-beat="n" data-until="m"`: hidden only for beats n to m−1.
    - `data-focus="n"` on a node's rect: outlined in red while beat n is current.
    - `<g class="token" data-path="{id}" data-beat="n">`: travels along `<path id="{fig}-{name}">`
      during beat n. It is drawn at its path's end.
    - `<g class="flow" data-beat="n" data-until="m">`: dots on connectors with CSS
      `offset-path`, paused by default.
    - `<g class="node">`: its first `<rect>` is the bounds for every `<text>` inside it.

- [ ] **Step 1: Write the failing tests** (`tests/stack.spec.ts`, at 1280×800 unless stated):
  - `each layer tells two stories in order`: there are 6 scenes with the ids `layer-*` in order,
    each has 2 `.story` elements, and `.story-kind` reads `/^Story 1 · (built|researched)$/` and
    `/^Story 2 · …/`. Each story's h3, intro and beats equal `site.yaml`. Each researched story
    shows its venue and a new-tab link.
  - `every figure has as many beats as its story`: for each story, the figure's `data-beats`
    equals the number of `.beat` items and equals the highest `data-beat` in the figure.
  - `every token rides on a drawn path`: each `.token[data-path]` names a `<path>` that exists in
    the same SVG. The token's drawn centre is within 2px of the path's end point (use
    `getPointAtLength(getTotalLength())`).
  - `figure text stays inside its box` at 320, 375, 768 and 1280:
    - For every `.node`, each `<text>` getBBox lies within the node's first rect.
    - No `<text>` outside a node intersects any node rect.
    - Every text lies within the viewBox.
  - `figures use generic terms`: the text of every `.story svg` fails the banned regex.
  - `the final frame needs no script` (JavaScript off):
    - Every `[data-beat]` element inside figures has opacity 1.
    - Every `.transient` has opacity 0, and every `.interrupted` has opacity 1.
    - Every `.beat` is visible.
  - `the figure stays in view beside its beats` (1280×800; JS on, but the test reads layout
    only): scroll each beat of `product-1` to the middle, and check the figure's box stays
    within the viewport and does not overlap the beat.
  - `on a phone the figure sits above the beats`: at 375×800 the figure is sticky
    (`getComputedStyle(...).position === "sticky"`), at most 45% of the viewport tall. With a
    beat scrolled to the middle, the beat does not intersect the figure.
  - Review Focus 3, `on short screens the figure is not sticky and covers nothing`: at 740×360
    and 320×640 (landscape-style short screens where the figure exceeds 45vh), the figure's
    position is `static`. Scrolling each beat of `data-1` to the middle, the beat is fully
    visible and `elementFromPoint` at its centre is inside the beat.

- [ ] **Step 2: Run** `PW_CHANNEL=chrome npx playwright test tests/stack.spec.ts`. Expected:
  FAIL.

- [ ] **Step 3: Build `Story`, rewrite `Scene`, and draw the twelve figures.**
  - **Layout:**
    - Wide screens: `.story-body` is a grid, about 55% figure and 45% beats.
    - `.story-fig`: `position: sticky; top: calc(50vh - figure height / 2)`. Use
      `top: max(1.5rem, calc(50vh - 15rem))`, with the figure's height capped at about 30rem.
    - Beats get `margin-block` so that one sits in the middle at a time: about 35vh of space
      between beats, with the first starting at the figure's top.
    - `.beat` defaults to readable ink. `.beat.is-current` gets a red left rule. When the
      script runs, the other beats turn muted, via a `.story.is-live` class set by Task 3.
  - **Phones (≤ 720px):** `.story-fig` is sticky with `top: <gauge strip height>`, max height
    45vh, and a paper background. Beats follow, with about 30vh of space between them.
  - **Short screens** (`@media (max-height: 599px)`): `.story-fig` is static.
  - **Figures:**
    - Use the mockups for Product 1, AI 1, AI 2 and Data 1.
    - Draw the other eight from the spec's "places" and beats, in the same style.
    - Every component goes in a `.node`, and every connector is a `<path id>`.
    - Each beat's change carries `data-beat`. The place where it happens carries
      `data-focus`.
    - Data 1: worker 2's dots and lines are `.interrupted data-beat="3" data-until="4"`, its ✕
      is `.transient` (3→4), and the chart's trace is a `data-beat="4"` path with `data-draw`.
      The trace shows a drop and a low plateau, then a climb.
    - Platform 1's cloud B outage is `.transient` (4→6), and its packets are `.interrupted`
      (4→6).
  - **Clean-up:** delete the v3 figure files and the old `.half` styles.

- [ ] **Step 4: Run** the stack tests, then the whole suite. Expected: the stack tests PASS.
  Failing old tests in `motion.spec.ts` (Task 3) and the hero tests (Task 4) are expected; list
  them in the ledger.

- [ ] **Step 5: Show Jawad, without stopping.**
  - Screenshot each story's final frame at 1280 and put the twelve images on one page in the
    brainstorm companion (`…/content/v3-1-figures.html`).
  - Note it in the ledger, and gather his reactions at the final hand-off.

- [ ] **Step 6: Update README** ("Editing content": `stories`, the new figure contract, the
  `.node` rule). **Commit**
  `git add -A && git commit -m "Stack: two stories per layer, sticky figures, twelve story figures"`.

---

### Task 3: Motion: one beat, one transition

**Files:**
- Rewrite: the stack part of `src/scripts/motion.ts` (keep `initHero` as it is)
- Rewrite: `tests/motion.spec.ts`, keeping the CSP, bundle and hero tests

**Interfaces:**
- Consumes: the markup contract (Task 2).
- Produces:
  ```ts
  /** A paused timeline for a figure, with labels "beat-0" (start state) … "beat-N" (final frame). */
  export function storyTimeline(figure: Element): gsap.core.Timeline;
  /** Wires every story: beats trigger their transitions; the gauge follows the layers. */
  export function initStack(): void;
  ```
  - Hooks on each `.story`:
    - `data-beat-current` (0…N; 0 means before the first beat)
    - `data-animating` ("true" while a transition runs)
    - class `is-live`, once the script has set start states
  - Each `.beat.is-current`.
  - The gauge `li.is-active` with `aria-current="true"`, as in v3.

- [ ] **Step 1: Write the failing tests** (`tests/motion.spec.ts`; `reducedMotion: "reduce"`,
  1280×800).
  - **Helper:** `toBeat(page, story, n)` scrolls `.beat[data-beat=n]` of that story to the middle
    of the screen, then waits for `data-beat-current=n` and `data-animating` not "true".
  - `each beat makes its one change`:
    - For every story and every beat n, after `toBeat(n)`, the elements with
      `[data-beat="n"]` (excluding transients and interrupted) have opacity 1.
    - After `toBeat(n-1)`, they have opacity < 0.1. For n = 1, scroll above the story instead.
    - Exactly one `.beat.is-current` exists in that story.
  - `transients and interruptions follow their beats`:
    - In `data-1`, after `toBeat(3)` the ✕ transient has opacity 1 and the worker-2 flow
      (`.interrupted`) has opacity < 0.1.
    - After `toBeat(4)`, the ✕ is at 0 and the worker-2 flow is at 1.
    - In `platform-1`, check the same for beats 4 and 6.
  - `tokens travel along their paths`: in `product-1`, start `toBeat(2)` without waiting. Sample
    the commit token's centre every 50ms; each sample is within 2px of its path (closest point
    found by stepping `getPointAtLength`). It ends at the path's end.
  - Review Focus 2, `scrolling back reverses each beat`: in `product-1`, go to beat 6, then back
    to 5, 4 and 3 in turn. After each step the beat's elements match that state (the commit
    token at the end of beat 3's path, the image token back at the runner, the old app
    visible).
  - `one animation at a time`: scroll quickly from `ai-1` beat 6 to `data-1` beat 1, sampling
    every 30ms. At no sample do two `.story[data-animating="true"]` exist.
  - Review Focus 1, `a jump lands on the right beat without replaying`: from the top, call
    `window.scrollTo` to `data-1` beat 4's middle position. Then:
    - Within 400ms, `data-beat-current` is 4 and the figure shows beat 4's state.
    - No story before it has `data-animating="true"` at any sample.
  - Review Focus 4, `exactly one beat is current at 1920×1080`: at 1920×1080, for each story
    and each beat, after `toBeat(n)`, exactly one `.is-current` exists in the story and it is
    beat n.
  - Review Focus 5, `after a resize the current beat follows the middle of the screen`: at
    `toBeat(ai-1, 3)`, resize to 375×800, scroll beat 5 to the middle, and expect
    `data-beat-current` 5 and no horizontal overflow.
  - `the gauge marks the layer at the middle of the screen`: for each layer, scroll its scene's
    top to 40% of the viewport height, and expect only that gauge item to be active.
  - `opening the page at a layer shows the matching state`: at 1920×1080 and 375×800, after
    `goto("/#layer-platform")`, the gauge marks platform. Every story in view has a
    `data-beat-current` that matches the beat nearest the middle (computed in the test), and
    none has `data-animating="true"` 500ms after load.
  - `flows run only while their story is current`: the `.flow` dots in `data-1` have
    `animation-play-state` "running" at beat 1 and "paused" once the story is scrolled out of
    view.
  - Keep: `the site's CSP allows the motion` (scroll through every beat), `motion is bundled
    from this site and stays small` (< 150 000 bytes), the no-JS test, and the hero tests
    (Task 4 edits those).

- [ ] **Step 2: Run** the motion tests. Expected: FAIL (no `data-beat-current`).

- [ ] **Step 3: Implement `motion.ts`.**
  - `gsap.registerPlugin(ScrollTrigger, MotionPathPlugin)`.
  - **`storyTimeline`:**
    - Label `beat-0` at 0. Then, for each n = 1…N, label `beat-n` followed by that beat's
      tweens, with a duration of about 0.8s.
    - A `[data-beat=n]` element fades from 0 to 1. With `data-draw`, its stroke draws as well.
    - A token moves along `motionPath: { path: "#id", align: "#id", alignOrigin: [0.5, 0.5] }`.
    - A transient fades in at n and out at `until`. An interrupted element fades out at n and
      in at `until`.
    - `data-focus=n` adds `is-focus` (a red stroke, from CSS) at n and removes it at n+1. Use
      `timeline.call` with toggles that run in both directions.
    - Seek the timeline to `beat-0` only once it is built, so the start state is set by script.
  - **`initStack`:**
    - For each story, build the timeline and add `is-live`. Create one ScrollTrigger per beat,
      `{ trigger: li, start: "top 55%", end: "bottom 55%" }`; `onToggle` makes that beat
      current when it becomes active.
    - The story's current beat is the highest active beat. If none is active, use N when the
      story's top is above the screen's middle, otherwise 0.
    - **`goTo(story, n, animate)`:**
      - If animate is false, or the jump is more than one beat, `timeline.seek` the label with
        no transition.
      - Otherwise `tweenTo` the label, setting `data-animating` while it runs.
      - Before animating, complete any other story's in-flight tween (`progress` to its
        target).
    - After every `ScrollTrigger.refresh` (load, resize, fonts), call `goTo(…, false)`.
    - **Flows:** toggle `.is-flowing` on `.flow` elements whose `data-beat ≤ current < data-until`
      while the story's figure is in view. CSS: `.flow circle { animation-play-state: paused }`,
      and running under `.is-flowing`.
    - **Gauge:** one ScrollTrigger per scene, `start: "top 50%"`, `end: "bottom 50%"`; the
      active one marks the gauge.
    - Remove the v3 pin code, `sceneTriggers`, `landingFor`, the click interception, the
      hash-landing code and the `data-scroll-*` hooks.

- [ ] **Step 4: Run** the motion tests, then the full suite and `npm run check`. Expected: all
  PASS except the hero tests that Task 4 rewrites.

- [ ] **Step 5: Update README** (the motion paragraph: sticky figure, beat triggers, hooks,
  flows). **Commit**
  `git add -A && git commit -m "Motion: each beat plays its one transition; no pinning"`.

---

### Task 4: Hero: a ticker line per layer; rows are links

**Files:**
- Modify: `src/components/HeroStack.astro`, `initHero` in `src/scripts/motion.ts`
- Modify: `tests/home.spec.ts`, `tests/motion.spec.ts` (hero tests)

**Interfaces:**
- Consumes: `layer.ticker`, `layer.short`, `site.intro.return_step` (Task 1).
- Produces the markup:
  - `<figure class="hero-stack" data-testid="hero-stack" data-playing>`
  - `<ol class="hero-layers" aria-label="The stack, top to bottom">`, whose items are
    `<li data-layer>`, each holding
    `<a class="hero-row" href="#layer-{id}"><span class="layer-name">{name}</span><span class="layer-short">{short}</span></a>`
  - `<span class="hero-dot" aria-hidden="true">`
  - `<ol class="hero-ticker" aria-hidden="true">` with 7 items: six tickers, then `return_step`
  - the Pause button, as now
  - There is no `role="img"`.

- [ ] **Step 1: Write the failing tests.**
  - `the hero stack lists the six layers as links` (home.spec):
    - Each `.hero-row` has `href` `#layer-{id}` and accessible name `${name} ${short}` (use a
      regex on the name).
    - The ticker items equal `[...stack.map(l => l.ticker), return_step]`.
    - Clicking the "Data" row scrolls so that `#layer-data`'s top lies within 0–120px of the
      viewport top (poll).
  - `the ticker describes the lit layer` (motion.spec): sample every 100ms for 8s. Whenever
    `li.is-lit` exists, the `.is-current` ticker item's text equals that layer's `ticker`, or
    `return_step` while the dot is on its way back up. Use the `data-direction` hook on the
    figure: "down" or "up".
  - Update `the request travels the stack`, `the hero pauses off screen`, `the hero animation can
    be paused and resumed`, and the no-JS hero test (7 ticker items, 6 rows).
  - Update `the hook fits above the fold on a laptop` to use `.hero-row` boxes.

- [ ] **Step 2: Run** the hero tests. Expected: FAIL.

- [ ] **Step 3: Implement.**
  - **Markup and CSS:** as in the contract. The rows get the hover and focus styles of a link,
    and the lit row keeps v3's red rule.
  - **`initHero`:**
    - On the way down, lighting layer i shows ticker i. On the way up, it shows ticker 6
      (`return_step`).
    - Set `figure.dataset.direction` to "down" or "up".
    - Everything else (loop, pause off screen, Pause button) stays as it is.

- [ ] **Step 4: Run** the hero tests, then the full suite twice and `npm run check`. Expected:
  all PASS, twice.

- [ ] **Step 5: Look at it.**
  - Build, preview, and take screenshots at 1280, 768 and 375 in light and dark: the hero and
    one story mid-beat.
  - Fix anything stuck, jumpy or unreadable.
  - Update README (hero ticker and rows).
  - **Commit** `git add -A && git commit -m "Hero: the ticker describes the lit layer; rows link to their layers"`.
  - Then: one fresh whole-branch review, followed by superpowers:finishing-a-development-branch.
    The branch is PR #1, so pushing updates the PR, and only merging deploys.
