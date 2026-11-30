# Homepage v3 "complete stacks" Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild jawadtahir.de's story as "I build complete AI stacks, and I did a PhD on how
they fail". The hero shows one request travelling down the stack. The page then goes down six
layers, each showing what Jawad built and what he researched there, driven by GSAP.

**Architecture:** Astro static site. Content lives in `src/data/site.yaml` (a new `stack` list).
Each layer is a `Scene` with two inline-SVG figures. The figures are drawn in their final
state, and one bundled module (`src/scripts/motion.ts`, GSAP + ScrollTrigger) turns each
figure's `data-step` markup into a scroll-scrubbed timeline, pins scenes, drives the depth
gauge, and loops the hero.

**Tech Stack:** Astro 7, TypeScript, `gsap` 3.15 (+ `gsap/ScrollTrigger`), Playwright (Chrome),
`astro check`.

**Spec:** `docs/superpowers/specs/2026-11-30-homepage-v3-stack-story-design.md`. Read it first.
Its layer table holds the facts every scene may use.

## Global Constraints

- Work on branch `v3-stack-story`. Never push `main` (a push deploys to production); merging is
  decided at the end with Jawad. No `Co-Authored-By` or "Generated with" lines in commits.
- Run commands from `/home/foobar/blog/homepage` with Node 26 (`nvm use`).
  Tests: `PW_CHANNEL=chrome npx playwright test [file] [-g name]`, then `npm run check`.
- CSP (`nginx.conf`): `script-src 'self'; style-src 'self'`. No inline `<script>` (JSON-LD
  excepted), no `<style>` in served HTML, no `style=""` in markup. GSAP's CSSOM writes are
  allowed. `astro.config` already sets `assetsInlineLimit: 0` and `inlineStylesheets: "never"`.
- **Final frame first:** markup and CSS draw every figure finished. Only the script sets start
  states. `.transient` elements are hidden by CSS and appear only while the script plays.
- Figures move for every visitor, reduced motion included. `.reveal` fades still respect
  reduced motion.
- Copy: facts only from the spec's layer table, `site.yaml` and the CV.
  - Not allowed: sizes (counts of nodes, cores, memory, GPUs), plural GPUs, vendor names for
    clouds ("cloud A/B/C"), "WireGuard", "case study".
  - The hero's model step says "in the cloud or on my GPU".
  - Ask Jawad before any new oversell claim.
- External links: spread `linkAttrs(href)` (`src/lib/links.ts`). In-page links get no target.
- Exact copy fixed by the spec:
  - Greeting: "Hi, I'm Jawad."
  - H1: "I build complete AI stacks, and I did a PhD on how they fail." with `headline_mark`
    "PhD".
  - Hero buttons: "Scroll down the stack ↓" (`#stack`) and "Check my fit for a job"
    (`links.match`).
  - Nav: Stack `#stack`, Journey `#journey`, Publications `#publications`, Blog `#writing`,
    Contact `#contact`.
- Section numbers (§) are dropped. The layers carry the numbering ("Layer 6 · Product" …
  "Layer 1 · Hardware"). Part I/II headings go.
- Each figure's SVG text is 11.5px in viewBox units (the existing `.fig-text`) and must render
  ≥ 9px at 320px and ≤ 18px at 1280px. Use viewBox widths ≤ 420 so text stays legible when
  halves sit side by side.

## Review Focus

1. **JavaScript blocked or failing.** The visitor must see every figure complete and every
   hero layer and ticker line. Covered in Task 4: `without JavaScript every figure shows its
   final frame`.
2. **Short screens** (1280×600 laptop, 740×360 phone held sideways). A scene taller than the
   viewport must not pin, and its text must never be cut off or covered. Task 4:
   `a scene taller than the screen is not pinned and stays readable`.
3. **Opening mid-page** (`/#layer-platform`, a reload with restored scroll). The scene there
   must show a sensible state and the gauge must mark it. Task 4: `opening the page at a layer
   marks it and shows its figures`.
4. **Resizing or rotating** after load (desktop → phone width). Triggers must recompute, with
   no sideways scroll and finished frames at the end of each scene. Task 4: `after a resize to
   a phone the scenes still end on their final frame`.
5. **Nav links across pin spacers.** Clicking "Journey" must land on Journey even though
   pinning added scroll length. Task 4: `nav links land on their section with scenes pinned`.

---

### Task 1: Stack content and types

**Files:**
- Modify: `src/data/site.yaml` (add `hero_steps`, `stack`; fold teaching into `chapters` notes)
- Modify: `src/lib/data.ts` (new types; old ones stay until Task 3)
- Create: `tests/content.spec.ts`

**Interfaces:**
- Produces (in `src/lib/data.ts`):
  ```ts
  export type LayerId = "product" | "ai" | "data" | "platform" | "network" | "hardware";
  export interface Layer {
    id: LayerId;
    name: string;            // "Product", "AI", "Data", "Platform", "Network", "Hardware"
    short: string;           // hero label, e.g. "AIRel, live"
    title: string;           // scene title, states the point
    built: { where: string; text: string; link?: { label: string; url: string } };
    researched: { where: string; voice: string; text: string; venue: string; url?: string; link_label: string };
    posts?: { title: string; url?: string }[];   // shown only with a url
  }
  // on Site:
  hero_steps: string[];
  stack: Layer[];          // top (product) to bottom (hardware)
  ```

- [ ] **Step 1: Create branch** `git switch -c v3-stack-story`. Commit the spec and this plan
  first: `git add docs/superpowers && git commit -m "Docs: v3 stack-story design and plan"`.

- [ ] **Step 2: Write the failing tests** in `tests/content.spec.ts`. These are node-only, so no
  page is needed. Parse `src/data/site.yaml` the way `tests/home.spec.ts` does.
  - `the stack has six layers, product to hardware`: `stack.map(l => l.id)` equals
    `["product","ai","data","platform","network","hardware"]`. Every layer has a non-empty
    `name, short, title, built.where, built.text, researched.where, researched.voice,
    researched.text, researched.venue, researched.link_label`.
  - `every research half names a venue and links somewhere`: each `researched.url` matches
    `/^https:\/\//`, except `hardware` (IBM visit, may have none).
  - `research venues match the spec`: product venue contains "DataEd", ai "Middleware",
    data "VLDB", platform "DEBS", network "Middleware", hardware "IBM".
  - `the stack keeps the platform claims sized-free`: the joined text of all layers fails
    `/\b\d+\s*(GB|CPU|cores?|nodes?|workers?|machines?|networks?|GPUs)\b/i`,
    `/wireguard|case study|under my desk/i`, and `/\bGPUs\b/`.
  - `the AI layer names the real failover order`: ai `built.text` matches
    `/Qwen.*Gemini.*Ollama/s`.
  - `the hero's model step admits the cloud`: some `hero_steps` entry matches
    `/cloud or on my GPU/`. `hero_steps` has 4 entries; the first starts with "→" and the last
    with "←".
  - `teaching lives in the journey`: the TU Munich "Scientific Researcher" note contains
    "Cloud Databases".

- [ ] **Step 3: Run** `PW_CHANNEL=chrome npx playwright test tests/content.spec.ts`. Expected:
  FAIL (`stack` undefined).

- [ ] **Step 4: Write the content.** Add `hero_steps` (spec: job ad pasted → evidence from
  Qdrant → an LLM answers, in the cloud or on my GPU ← a grounded CV comes back) and the six
  `stack` layers. Facts come from the spec's layer table. Built `link` for product is
  `{ label: "Try it", url: https://airel.jawadtahir.de/ }`. Research URLs come from
  `publications.yaml` (the pTA DOI, the VLDB paper, Challenger 2.0, the Config 2.0 and Kafka
  Middleware papers). Each `voice` is one first-person line in Jawad's register (e.g. data:
  "I spent my PhD breaking exactly this."). Append the teaching line to the TU Munich
  researcher note. Add the `Layer`/`LayerId` types and the two `Site` fields.

- [ ] **Step 5: Run** the same command. Expected: PASS. Then `npm run check` → 0 errors.

- [ ] **Step 6: Commit** `git commit -am "Content: the six-layer stack and hero steps"`
  (`git add tests/content.spec.ts` first).

---

### Task 2: The stack section: scenes, gauge and twelve figures (static)

**Files:**
- Create: `src/components/Stack.astro` (section `#stack`, gauge, scenes)
- Create: `src/components/Scene.astro` (one layer)
- Create: `src/components/figures/{Product,Ai,Data,Platform,Network,Hardware}{Built,Researched}.astro` (12)
- Create: `src/components/figures/index.ts`
- Modify: `src/pages/index.astro` (Stack replaces PartHead, Now, Platform, PartHead)
- Modify: `src/styles/global.css` (`.transient`, `.step` base rules)
- Delete: `Now.astro`, `Platform.astro`, `Story.astro`, `FeatureList.astro`, `PartHead.astro`, `figures/AirelFigure.astro`, `figures/ClusterFigure.astro` (adapt their SVG first: Fig. 1 becomes `AiBuilt`, Fig. 2 becomes `PlatformBuilt`)
- Create: `tests/stack.spec.ts`. Modify: `tests/home.spec.ts` (drop the `#now`, `#platform`, §-number, field-note and Fig. 1/2 tests; point figure size, overflow and dark-mode tests at `#stack .fig svg`). Delete: `tests/story.spec.ts` (Task 4 replaces it).

**Interfaces:**
- Consumes: `site.stack: Layer[]`, `LayerId` (Task 1).
- Produces the markup contract that Task 4's `motion.ts` reads:
  - Section `<section id="stack">`. Gauge `<ol class="gauge" data-testid="gauge">` with one
    `<li data-layer={id}><a href={`#layer-${id}`}>{name}</a></li>` per layer.
  - Scene `<article class="scene" id={`layer-${id}`} data-layer={id} data-testid="scene">`
    with label "Layer {6..1} · {name}", `<h3>` title, then `.half.built` and
    `.half.researched`, each holding exactly one `<figure class="fig" data-fig={`${id}-built|researched`}>`.
  - Inside a figure: `class="step" data-step="n"` (n = 1…N, plays in order),
    `data-draw` on a `step` path or line (drawn by stroke), and `class="transient" data-step="n"
    data-until="m"` (visible only from step n to m; hidden in the final frame).
  - `figures/index.ts`: `export const figures: Record<LayerId, { built: AstroComponentFactory; researched: AstroComponentFactory }>`.

- [ ] **Step 1: Write the failing tests** in `tests/stack.spec.ts` (page at 1280×800):
  - `the stack goes down six layers`: `#stack [data-testid=scene]` ids are
    `layer-product … layer-hardware`. Labels read `/^Layer 6 · Product/` … `/^Layer 1 · Hardware/`.
    The gauge has six links to those anchors.
  - `every layer shows what was built and what was researched`: each scene has one `.built` and
    one `.researched` half. Each has one `figure.fig` with an `svg[role=img]` with an accessible
    name and a `figcaption`. Each researched half has its `venue` text and a link named
    `link_label` (new tab when external).
  - `built and researched carry equal weight`: at 1280 the two halves' widths differ by < 2%,
    their tops are within 4px, and their `h4` font sizes are equal.
  - `on a phone the halves stack, built first`: at 375, the researched half's top > the built
    half's bottom.
  - `the final frame needs no script`: in a context with `javaScriptEnabled: false`, every
    `#stack .step` has computed opacity 1 and every `.transient` has 0.
  - `AIRel is live and one click away`: the product scene has a "Live" tag and a "Try it" link
    to `https://airel.jawadtahir.de/` in a new tab.
  - `the platform figure keeps every control-plane node on the secure network`: port the
    existing `every control-plane node in Fig. 2 …` test to `[data-fig=platform-built]`.
  - Keep `no case study anywhere`. Change `the platform says what runs locally…` to read
    `#layer-platform` and `#layer-hardware` (Hardware must contain "deploy and tune").

- [ ] **Step 2: Run** `PW_CHANNEL=chrome npx playwright test tests/stack.spec.ts tests/home.spec.ts`.
  Expected: stack tests FAIL (no `#stack`).

- [ ] **Step 3: Build `Stack.astro`, `Scene.astro` and the twelve figures.**
  - Layout:
    - Desktop: the gauge is sticky in a ~80px left column. Scenes fill the rest, with the
      halves side by side (`grid-template-columns: 1fr 1fr`). Same type for both halves; the
      researched half's heading rule is pencil-coloured.
    - ≤ 720px: the halves stack, and the gauge becomes a sticky one-line strip at the top.
  - Each half opens with a mono `h4` ("Built · {where}" / "Researched · {where}").
    - Built half: the figure, then `text`, then `link`.
    - Researched half: the figure, then `voice` (italic serif), then `text`, then a venue chip
      and the paper link.
  - Under the halves, list the layer's `posts` that have a `url` (none today), as "From the
    blog: {title} ↗".
  - Each figure's story, as `data-step` order (adapt the drawings from the mockup
    `research-in-scenes.html` and the old figures):

  | Figure | Steps (→ = next step; *t* = transient) |
  |---|---|
  | ProductBuilt | job ad → AIRel → CV + cover letter → a source tag on each line |
  | ProductResearched | submission → pTA runs it → *t* fault injected → graded: survives faults? |
  | AiBuilt | (from Fig. 1) job ad → evidence lights in Qdrant → *t* "cloud down" on Qwen · Gemini → Ollama · GPU answers → grounding passes two lines, strikes "led 12 people" (`data-draw`) → "every line sourced" |
  | AiResearched | stream job with config knobs → *t* agent tries a setting → *t* tries another → keeps the best |
  | DataBuilt | queue with tasks → *t* task at worker A → *t* worker A ✕ crashed + "↺ re-queued" → task done at worker B → "MongoDB · Qdrant · MinIO, replicated" |
  | DataResearched | source → operator → sink → *t* ⚡ fault on operator → PGVal compares in and out → "guarantee kept?" verdict |
  | PlatformBuilt | (from Fig. 2) internet → cloud A/B/C control plane → secure network → on-prem and cloud workers → *t* cloud B dark, traffic via A and C → all three up |
  | PlatformResearched | teams submit solutions → Challenger runs each on shared Kubernetes → results → "resource efficiency +50%" |
  | NetworkBuilt | cloud nodes → on-prem nodes → encrypted network drawn between them (`data-draw`) → traffic to the edge proxy and out |
  | NetworkResearched | producers → Kafka brokers → consumers → *t* network fault between brokers → behaviour measured (unlabelled trace on a time axis) |
  | HardwareBuilt | on-prem GPU worker → open model loaded (Ollama · vLLM) → tokens stream out → benchmark pipeline (GitHub Actions) |
  | HardwareResearched | ML jobs → Kubernetes scheduler → jobs placed on nodes |

  - Colour only through `.fig-*` classes. Add to `global.css`: `.transient { opacity: 0; }`.
    Keep `.fig-flow` dots as they are.

- [ ] **Step 4: Run** the Step 2 command, then the whole suite
  (`PW_CHANNEL=chrome npm test`). Expected: PASS, except the `site.spec.ts` order, part, nav
  and title tests that Task 3 rewrites. Note which ones fail.

- [ ] **Step 5: Update README** "Editing content": the `stack` fields and the figure contract
  (`step`, `data-step`, `data-draw`, `transient`). **Commit**
  `git add -A && git commit -m "Stack: six layer scenes, built and researched, final frames"`.

---

### Task 3: Below the stack, nav, title and link card

**Files:**
- Create: `src/components/Publications.astro` (papers part of `Research.astro`: featured, folded rest, Scholar link)
- Modify: `src/components/Writing.astro` (slim strip, no intro; keeps `id="writing"`, title "From the blog")
- Modify: `src/components/Journey.astro`, `SectionHead.astro` callers (no § numbers; Journey label "Journey · 2009–now")
- Modify: `src/layouts/Base.astro` (nav, default title)
- Modify: `src/data/site.yaml`, `src/lib/data.ts` (remove `now`, `platform`, `field_notes`, `research`, `teaching`, `toolbox`, `writing_intro`; new `description`)
- Delete: `Research.astro`, `Toolbox.astro`
- Modify tests: `tests/site.spec.ts`, `tests/home.spec.ts`, `tests/feed-down.spec.ts`

**Interfaces:**
- Consumes: `publications` and `site.links.scholar` from `src/lib/data.ts`; `Stack` (Task 2).
- Produces: section ids in order `stack, journey, publications, writing, contact`.

- [ ] **Step 1: Update the failing tests.**
  - `sections appear in the agreed order`: `main section[id]` ids equal
    `["stack","journey","publications","writing","contact"]`.
  - Delete `the page has two parts…`, `sections are numbered…`, `the toolbox has four
    groups…`, `research opens with the three tools…` and `the research introduction…`.
  - `on a 375px phone the header still links to every section`: the map becomes
    `{ Stack: "#stack", Journey: "#journey", Publications: "#publications", Blog: "#writing", Contact: "#contact" }`.
  - `the homepage title…`: `"Dr. Jawad Tahir — I build complete AI stacks, and I did a PhD on how they fail"`.
  - `the homepage describes itself…`: description equals the new `site.yaml` `description`,
    "Dr. Jawad Tahir in Munich: I build complete AI stacks, from the GPU to the answer, and I
    did a PhD on how they fail."
  - `§4 features three papers…` and `the folded publications…` move to `#publications`.
  - `writing says what the blog covers…` becomes `the blog strip shows the three newest posts
    and links to the blog` (no intro).
  - In `feed-down.spec.ts`, drop the intro assertion and keep the rest.
  - `the journey folds teaching in`: `#journey` contains "Cloud Databases" and "TA for
    Distributed Systems".

- [ ] **Step 2: Run** `PW_CHANNEL=chrome npx playwright test tests/site.spec.ts tests/home.spec.ts tests/feed-down.spec.ts`.
  Expected: the edited tests FAIL.

- [ ] **Step 3: Implement.**
  - Move the papers markup from `Research.astro` into `Publications.astro` (label
    "Publications", h2 "Papers and the thesis").
  - Slim `Writing.astro`.
  - Change the nav and the `Base.astro` default title.
  - Remove the old YAML fields and types.
  - Order `index.astro` as Hero, Stack, Journey, Publications, Writing, Contact.

- [ ] **Step 4: Run** `PW_CHANNEL=chrome npm test` and `npm run check`. Expected: all PASS
  except hero tests (Task 5).

- [ ] **Step 5: Update README** (page structure paragraph, removed fields). **Commit**
  `git commit -am "Page: journey, publications, blog strip and contact after the stack"`.

---

### Task 4: Motion: GSAP scenes, pinning and the gauge

**Files:**
- Modify: `package.json` / lockfile (`npm install gsap@^3.15.1`)
- Create: `src/scripts/motion.ts`
- Modify: `src/components/Stack.astro` (adds `<script>import { initStack } from "../scripts/motion";</script>`)
- Create: `tests/motion.spec.ts`, `tests/helpers/csp.ts`

**Interfaces:**
- Consumes: the markup contract from Task 2.
- Produces:
  ```ts
  /** Builds a paused timeline from a figure's data-step / data-until / data-draw markup; one unit per step. */
  export function stepTimeline(figure: Element): gsap.core.Timeline;
  /** Scrubs each scene's two figures with the scroll, pins scenes that fit the screen, marks the gauge. */
  export function initStack(): void;
  ```
  - Each scene gets `data-scroll-start` / `data-scroll-end` (its ScrollTrigger start and end
    in px, refreshed on every `refresh`). This is a documented test hook.
  - The gauge `li` for the current scene gets `class="is-active"` and its link
    `aria-current="true"`.

- [ ] **Step 1: Write `tests/helpers/csp.ts`.** `withSiteCsp(page)` routes every same-origin
  response through `route.fetch()` and adds the `Content-Security-Policy` header, copied from
  the first `add_header Content-Security-Policy "…"` in `nginx.conf`. It records
  `securitypolicyviolation` events via `page.addInitScript` into `window.__cspViolations`.

- [ ] **Step 2: Write the failing tests** in `tests/motion.spec.ts`. Use 1280×800 and
  `reducedMotion: "reduce"` unless stated, because the figures must move for everyone.
  Helper `scrollToScene(page, id, at: "start" | "end")` scrolls to `data-scroll-start + 1` or
  `data-scroll-end + 1`, then waits two animation frames.
  - `each scene starts faint and ends on its final frame`: for every layer, at "start" the last
    `.step` has opacity < 0.5. At "end" every `.step` has opacity 1 and every `.transient` has 0.
  - `transient states show mid-scene`: in `[data-fig=data-built]`, scrolled to the midpoint,
    at least one `.transient` has opacity > 0.5. Do the same for `platform-built`.
  - `the gauge marks the layer on screen`: after `scrollToScene(id, "start")`, only that
    layer's gauge item is `.is-active`.
  - `without JavaScript every figure shows its final frame`: in a no-JS context, all `.step`
    opacity is 1 and all `.transient` opacity is 0. This duplicates Task 2's test on purpose,
    as a guard against `motion.ts` setting start states in CSS.
  - `the site's CSP allows the motion`: with `withSiteCsp`, load the page, scroll through every
    scene, and expect `__cspViolations` to equal `[]`.
  - `motion is bundled from this site and stays small`: every script request is same-origin
    under `/_astro/`, and the sum of their response bytes is < 150_000.
  - Review Focus:
    - `a scene taller than the screen is not pinned and stays readable`: at 1280×600 and
      740×360, for every scene taller than the viewport, no ancestor `.pin-spacer` exists.
      Scrolling through it, each `.half p` is at some point fully inside the viewport.
    - `opening the page at a layer marks it and shows its figures`: `goto("/#layer-platform")`.
      The platform gauge item is active and the platform-built figure has ≥ 1 `.step` at
      opacity 1.
    - `after a resize to a phone the scenes still end on their final frame`: load at 1280,
      resize to 375×800, then `scrollToScene("data","end")`. All `.step` opacity is 1 and there
      is no horizontal overflow.
    - `nav links land on their section with scenes pinned`: click the nav "Journey" link and
      expect `#journey`'s top to be within 0 to 80px of the viewport top.

- [ ] **Step 3: Run** `PW_CHANNEL=chrome npx playwright test tests/motion.spec.ts`. Expected:
  FAIL (no `data-scroll-start`).

- [ ] **Step 4: Implement `motion.ts`.**
  - `gsap.registerPlugin(ScrollTrigger)`.
  - `stepTimeline`:
    - `.step`: `fromTo` opacity 0 → 1 at position `n-1`.
    - `data-draw`: `fromTo` strokeDashoffset from `getTotalLength()` to 0 at `n-1`.
    - `.transient`: to opacity 1 at `n-1`, then back to 0 at `until-1`.
    - The timeline's total duration equals the max step count.
  - `initStack` uses `gsap.matchMedia()` so resizes rebuild cleanly. Per scene:
    - Pin when `scene.offsetHeight <= innerHeight - 48`, with
      `start: "top 24px", end: "+=100%", pin: true, scrub: true`.
    - Otherwise use `start: "top 70%", end: "bottom 60%", scrub: true` with no pin.
    - Both figures' timelines go on one master timeline per scene.
  - Gauge: `onToggle` of a ScrollTrigger per scene (`start: "top center", end: "bottom center"`).
  - Writes the `data-scroll-*` hooks on `refresh`.
  - Never set colours or start states in CSS.

- [ ] **Step 5: Run** the motion tests, then `PW_CHANNEL=chrome npm test` and `npm run check`.
  Expected: all PASS.

- [ ] **Step 6: Update README** (the motion paragraph: GSAP, final frame first, the test hooks,
  and that figures move for every visitor). **Commit**
  `git add -A && git commit -m "Motion: GSAP scrubs each layer's figures, pins scenes, drives the gauge"`.

---

### Task 5: Hero: the new line and the request that travels the stack

**Files:**
- Modify: `src/components/Hero.astro`
- Create: `src/components/HeroStack.astro`
- Modify: `src/scripts/motion.ts` (add `initHero`), `src/data/site.yaml` (`intro.headline`, `headline_mark`)
- Modify: `scripts/make-og.mjs` (hand-broken lines for the new headline), regenerate `public/og.png`
- Modify: `tests/home.spec.ts` (hero tests), `tests/motion.spec.ts`

**Interfaces:**
- Consumes: `site.stack` (`id`, `name`, `short`) and `site.hero_steps` (Task 1).
- Produces:
  ```ts
  /** Loops the request dot down the hero stack and back, lighting each layer and showing one ticker line at a time; pauses off screen. */
  export function initHero(): void;
  ```
  - Markup: `<figure class="hero-stack" data-testid="hero-stack">`, an `<ol>` with one
    `<li data-layer>` per layer (`name` + `short`), `<span class="hero-dot">`, and
    `<ol class="hero-ticker">` with one `<li>` per `hero_steps` entry.
  - JS state hooks: `is-lit` on the lit layer, `is-current` on the shown ticker line, and
    `data-playing="true|false"` on the figure.

- [ ] **Step 1: Write the failing tests.**
  - `the hero introduces Jawad before any work`: greeting, H1 and mark "PhD" (Global
    Constraints). The fact row is unchanged. Links "Scroll down the stack" → `#stack` and
    "Check my fit for a job" → `links.match`. The `figure`-before-h1 check stays.
  - `the hero stack lists the six layers in order`: `[data-testid=hero-stack] li[data-layer]`
    names are Product … Hardware, and the ticker equals `hero_steps`.
  - `the hook fits above the fold on a laptop`: at 1280×800 the h1, the facts, both buttons
    and the first three hero layers are fully within 800px.
  - In `motion.spec.ts`:
    - `the request travels the stack`: sample the dot's `getBoundingClientRect().top` twice,
      600ms apart, and expect them to differ. Within 4s, every layer has been `.is-lit` at
      least once (collect via polling), and exactly one ticker line is `.is-current` at a time.
    - `the hero pauses off screen`: after scrolling to `#journey`, `data-playing` is "false";
      after scrolling back to the top, "true".
    - `without JavaScript the hero shows every layer and every step`: in a no-JS context, all
      layers and all ticker lines are visible.

- [ ] **Step 2: Run** `PW_CHANNEL=chrome npx playwright test tests/home.spec.ts tests/motion.spec.ts -g "hero|hook|request"`.
  Expected: FAIL.

- [ ] **Step 3: Implement.**
  - Hero layout:
    - Desktop: text left, polaroid right, `HeroStack` under the text in the left column.
    - Phone: polaroid, then text, then stack.
  - Static CSS shows every ticker line as a list. When the script runs, it adds `.is-playing`
    to the figure, and only then does CSS show just `.is-current`.
  - `initHero`: a `gsap.timeline({ repeat: -1 })`. The dot moves `y` to each layer's centre in
    turn and back up, toggling `is-lit`; the ticker advances at the agreed points.
  - A ScrollTrigger on the hero toggles `play()`/`pause()` and `data-playing`.
  - Call it from a `<script>` in `HeroStack.astro`.
  - Update the `lines` in `scripts/make-og.mjs` to the new headline (its guards must pass),
    run `node scripts/make-og.mjs`, and look at `public/og.png`.

- [ ] **Step 4: Run** the hero tests, then `PW_CHANNEL=chrome npm test` and `npm run check`.
  Expected: all PASS.

- [ ] **Step 5: Look at it.** Run `npm run build && npm run preview`. Check 1280, 768 and 375
  in light and dark (the `site.spec` screenshots are in `test-results/`). Scroll the whole page
  once and note anything that feels stuck, jumpy or unreadable; fix it or raise it with Jawad.

- [ ] **Step 6: Update README** (hero fields, `hero_steps`). **Commit**
  `git commit -am "Hero: I build complete AI stacks, and a request travels every layer"`.
  Then hand over to superpowers:finishing-a-development-branch. Merging to `main` deploys to
  production, so Jawad decides.
