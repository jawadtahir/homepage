# Homepage redesign ("Field report", AI-first) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild the homepage as a light/dark "Field report". It opens with a personal hook, tells an AI-first
story, and includes a newest-first journey that mixes work and education.

**Architecture:** Same static Astro site. Content moves to new fields in `src/data/site.yaml`. Each page
section is its own component in `src/components/`. Diagrams are inline SVG whose colours come from CSS classes.
Fonts come from `@fontsource` packages, bundled and served from this site. Motion is CSS only. The page is
replaced section by section, and each step updates its Playwright tests first.

**Tech Stack:** Astro 7, TypeScript, YAML, Playwright with axe, sharp, `@fontsource-variable/source-serif-4`,
`@fontsource/ibm-plex-mono`.

**Spec:** `docs/superpowers/specs/2026-11-29-homepage-redesign-design.md` (all § references below point there).
The mockups listed at the top of the spec show the intended look.

## Global Constraints

- Work on branch `redesign-field-report`. **Never push to `main` until the user has reviewed the work** (a push
  to `main` deploys publicly). Commits carry no Claude attribution lines.
- Node 26: `source ~/.nvm/nvm.sh && nvm use` in `homepage/` before any npm command. Tests run with
  `PW_CHANNEL=chrome npx playwright test <file> -g "<name>"`.
- CSP: no `style=""` attributes, no `<style>` elements in the built HTML, no inline `<script>` (except JSON-LD).
  This includes SVG: colours go on classes, never on style attributes.
- Nothing is loaded from another origin (the privacy policy §4 promises this).
- Every text colour reaches WCAG AA in **both** colour schemes, and axe passes in both.
- Facts come only from the CV v3.2.1 (spec §3) and the AIRel and self-hosting repos. Never invent a number or a
  result. Example diagrams are captioned "(illustration)".
- Light palette: `--paper #f4f1ea`, `--sheet #fbf9f4`, `--ink #16181d`, `--ink-soft #33373e`, `--muted #6a6a6a`,
  `--pencil #d8432b`. Dark values are the builder's choice, within spec §5.
- The hero copy is fixed exactly:
  - eyebrow `Hi, I'm Jawad.`
  - h1 `Engineer, researcher, and the person who asks "but does it actually work?"`
  - facts `13 years building software`, `4 countries`, `PhD, TU Munich`, `1 Intel invention award`
  - line `Today I work on AI and LLM infrastructure, in the cloud and on hardware I can touch.`
- The section ids, in this order: `now`, `platform`, `roots`, `journey`, `research`, `toolbox`, `writing`
  (only when the feed has posts), `contact`.

## Review Focus

1. **A 320 px phone** (an older iPhone SE or a zoomed-in browser) must show no sideways scrolling, including the
   four journey columns and the figures. Test: Task 12.
2. **Browsers without scroll-driven animations** (Firefox at the time of writing), and **reduced motion**: every
   section's content must be fully visible (opacity 1), never stuck hidden. Test: Task 10.
3. **Dark mode figures:** the SVG lines and labels must switch with the theme. They must not stay ink-on-dark
   and become invisible. Test: Task 4.
4. **Field notes without a URL** (unpublished drafts) must never be rendered as dead links. Test: Task 5.
5. **The hook above the fold:** on a 1280×800 laptop, the h1, the facts and both hero actions must be visible
   without scrolling, because that is the hero's whole job. Test: Task 3.

---

### Task 1: Theme, fonts, light and dark

**Files:**
- Modify: `package.json` (add the two `@fontsource` dependencies), `src/styles/global.css` (rewrite: tokens,
  base type, nav, footer, legal pages), `src/layouts/Base.astro` (font imports, a preload for the serif,
  `theme-color` for both schemes)
- Create: `src/styles/tokens.css` (custom properties for both schemes)
- Test: `tests/site.spec.ts` (extend the per-page loop)

**Interfaces:**
- Produces: the CSS custom properties `--paper --sheet --ink --ink-soft --muted --pencil --serif --mono --ui`,
  which every later component uses. The helper classes `.wrap` and `.mono` are kept.

- [ ] **Step 1: Create branch.** `git switch -c redesign-field-report`.
- [ ] **Step 2: Write failing tests** in the `for (const path of PAGES)` loop of `tests/site.spec.ts`:
  - `${path} has no accessibility violations in dark mode`: `page.emulateMedia({ colorScheme: "dark" })`, then
    the same axe call as the light test, and expect `[]`.
  - `${path} fits a ${width}px screen in dark mode`: the same as the existing width test under dark mode, saving
    a screenshot to `dark-${width}.png`.
  - `${path} uses the self-hosted serif and mono fonts`: once `document.fonts.ready` resolves, `getComputedStyle(body).fontFamily`
    contains `Source Serif 4`. Every request whose URL ends in `.woff2` has the base URL's origin. The summed
    byte size of those responses is `< 150_000`.
  - `${path} switches its colours with the system setting`: the computed `background-color` of `body` is
    `rgb(244, 241, 234)` in light mode and something different in dark mode.
- [ ] **Step 3: Run them and see them fail.** `PW_CHANNEL=chrome npx playwright test tests/site.spec.ts -g "dark mode|self-hosted|switches"`
  fails: there's no serif font, and the background colour is wrong.
- [ ] **Step 4: Implement.**
  - `npm i @fontsource-variable/source-serif-4 @fontsource/ibm-plex-mono`.
  - In `Base.astro`, import only the Latin CSS files: the serif's variable `latin` file, and the mono's `latin-400`
    and `latin-600`.
  - `tokens.css` holds the light values in `:root` and the dark ones in `@media (prefers-color-scheme: dark)`, with
    `color-scheme: light dark`.
  - Rewrite `global.css` in the Field report style (spec §5): 2px ink rules, the mono uppercase label style
    `.label`, square-ish `.btn` (ink) and `.btn-link` (underlined).
  - Keep the legal-page rules working.
- [ ] **Step 5: Run the whole suite.** `PW_CHANNEL=chrome npm test` passes. The old homepage content tests still
  pass because no content has changed yet. Look at `dark-1280.png` for `/impressum/`.
- [ ] **Step 6: Commit** with the message `Field report theme: paper and ink tokens, light and dark, self-hosted fonts`.

### Task 2: Content model and journey ordering

**Files:**
- Modify: `src/data/site.yaml` (add the new fields; keep the old ones until Task 12), `src/data/publications.yaml`
  (add `featured: true` to the VLDB, Challenger 2.0 and pTA entries), `src/lib/data.ts` (types)
- Create: `src/lib/journey.ts`
- Test: `tests/journey.spec.ts` (pure functions, imported directly into Playwright's runner)

**Interfaces:**
- Produces, in `data.ts`:
  - `Site` gains:
    - `description: string`
    - `intro: { greeting; headline; headline_mark; facts: { value; label }[]; line }`
    - `now: { intro: string; recent: string; case: { name; url; title; notes: { label; text }[] } }`
    - `platform: { title; intro: string }`
    - `field_notes: { title; topic; url?: string }[]`
    - `roots: { name; venue; url; text }[]`
    - `chapters: Chapter[]`
    - `teaching: { title; org; when }[]`
    - `toolbox: { group; items: string[] }[]`
    - `contact_line: string`
    - `contents: { id; title }[]`
  - `Publication` gains `featured?: boolean`.
- Produces, in `journey.ts`:
  - `type EntryKind = "work" | "study" | "visit"`
  - `interface Entry { kind: EntryKind; title: string; org: string; when: string; end: string; note?: string }`.
    `end` is `"YYYY-MM"` or `"present"`.
  - `interface Chapter { place: string; years: string; title: string; entries: Entry[] }`
  - `newestFirst(chapters: Chapter[]): Chapter[]`. It sorts the entries in each chapter by `end`, newest first
    (`present` first), then sorts the chapters by their newest entry. Ties keep their YAML order. It does not
    mutate its input.

- [ ] **Step 1: Write failing tests** in `tests/journey.spec.ts`:
  - `newestFirst puts ongoing entries first`: `present` comes before `2026-11`, which comes before `2025-11`.
  - `newestFirst orders chapters by their newest entry`: given chapters with newest ends 2017-03, 2026-present
    and 2020-02, the result is in the order present, 2020-02, 2017-03.
  - `newestFirst keeps YAML order on ties and leaves its input alone`.
  - `the real journey data is newest first and has every degree`: parse `src/data/site.yaml` with `yaml`, run
    `newestFirst`, and expect:
    - the first entry title to be `Independent engineer` and the second `Distributed Systems Engineer`;
    - the study entries to include `Ph.D. Computer Science`, `M.S. Computer Science` (×2) and `B.Sc. Computer
      Engineering`;
    - the last chapter's place to be `Lahore`.
- [ ] **Step 2: Run them and see them fail.** `npx playwright test tests/journey.spec.ts` fails because
  `journey.ts` doesn't exist.
- [ ] **Step 3: Implement** `journey.ts`, the types in `data.ts`, and the YAML content.
  - The YAML copies its facts exactly from spec §6: hero, Now, Platform, Roots, Journey, Teaching, Toolbox and
    Contact. Use the CV's `end` dates: independent `present`; Daisytuner `2026-11`; TUM researcher `2026-03`;
    PhD `2025-11`; IBM `2024-06`; Toronto `2023-04`; TUM M.S. `2020-02`; Intel `2019-12`; NETSOL `2017-03`;
    LUMS `2016-06`; UET `2013-08`.
  - `field_notes` lists the three drafts ("Every Megabyte Counts" with topic `local LLM`, "The Model That Didn't
    Need Eyes" with topic `LLM accuracy`, "The Snapshot That Never Arrived" with topic `Kubernetes`), **without
    `url`**.
  - `contents` lists `now` "What I'm building now", `platform` "The cluster under my desk", `roots` "Why I break
    things on purpose", and `journey` "The road from Lahore".
- [ ] **Step 4: Run the tests and `npm run check`.** Both pass.
- [ ] **Step 5: Commit** with the message `Content model for the redesign; journey sorted newest first`.

### Task 3: Hero: introduction, hook and polaroid

**Files:**
- Create: `src/components/Hero.astro`, `src/components/Polaroid.astro`
- Modify: `src/pages/index.astro` (replace the old hero, stats and About with `<Hero />`), `src/styles/global.css`
- Test: create `tests/home.spec.ts`. In `tests/site.spec.ts`, delete the hero, stats and portrait-size tests
  (they move to the new file) and keep the portrait format and metadata tests.

**Interfaces:**
- Consumes: `site.intro`, `site.contents`, `site.links.match`, `portrait`.
- Produces: `<Polaroid caption="Fig. 0: the author, Munich" />`. It renders the existing `<Picture>` at
  `width={240} height={240} densities={[1, 2]}` with `data-testid="portrait"`.

- [ ] **Step 1: Write failing tests** in `tests/home.spec.ts`:
  - `the hero introduces Jawad before any work`:
    - the eyebrow has the text `Hi, I'm Jawad.`;
    - the h1 text equals the fixed h1;
    - `getByTestId("fact")` has the four fixed values in order;
    - the line is visible;
    - the `Start reading` link has `href` `#now`;
    - the `Check my fit for your job` link has `href` `links.match`;
    - no `figure` element comes before the h1 in document order.
  - `the hook fits above the fold on a laptop` (Review Focus 5): at 1280×800, the bounding boxes of the h1, all
    four facts and both actions end above `y = 800`.
  - `the contents list links to the first four sections`: the links named after `site.contents` have hrefs
    `#now`, `#platform`, `#roots` and `#journey`.
  - `the portrait is a 240px polaroid with a caption, 160px on a phone`:
    - the width and height attributes are `240`, and the bounding box is 240×240 at 1280;
    - at 375 it is 160×160 and above the h1;
    - the caption `Fig. 0: the author, Munich` is visible;
    - keep the old alt-text assertions.
- [ ] **Step 2: Run them and see them fail.** `PW_CHANNEL=chrome npx playwright test tests/home.spec.ts` fails.
- [ ] **Step 3: Implement** the hero layout from `hero-hook-v3.html`, option 3, plus the contents list. The h1
  wraps `intro.headline_mark` in a `<u>`-styled `<span class="mark">`. The tape and rotation are CSS
  pseudo-elements and transforms on `.polaroid`.
- [ ] **Step 4: Run** `tests/home.spec.ts` and the whole suite. Both pass.
- [ ] **Step 5: Commit** with the message `Hero: personal introduction, fact row and polaroid portrait`.

### Task 4: §1 Now, with the AIRel figure

**Files:**
- Create: `src/components/SectionHead.astro` (`§n · LABEL · when` above an `h2`), `src/components/Now.astro`,
  `src/components/figures/AirelFigure.astro`
- Modify: `src/pages/index.astro` (remove the old projects cards), `global.css`
- Test: `tests/home.spec.ts`. Delete the `projects are cards` test from `site.spec.ts`.

**Interfaces:**
- Produces: `<SectionHead n="1" label="Now" when="2026–" id="now" title={...} />`. It renders a
  `<section id aria-labelledby>` wrapper with a slot, and is reused by Tasks 5–9.
- Produces: the `.fig` and `.fig-caption` classes and the SVG classes `.fig-line`, `.fig-text`,
  `.fig-note` (pencil) and `.fig-box`. These are the only way figures get colour, and Task 5 reuses them.

- [ ] **Step 1: Write failing tests:**
  - `§1 shows AIRel with its three notes and actions`:
    - `#now h2` contains `AIRel`;
    - the notes are `Grounded`, `Hybrid` and `Shipped`;
    - one sentence contains `Daisytuner` and `vLLM`;
    - `Check my fit for your job` and `View my CV` link to `links.match` and `links.cv`.
  - `figure 1 has an accessible name and a caption marked as illustration`:
    `getByRole("img", { name: /AIRel/ })` is visible, and the `figcaption` matches
    `/^Fig\. 1: .*\(illustration\)/`.
  - `figures switch colours in dark mode` (Review Focus 3): the computed `stroke` of the first `.fig-line`
    differs between light and dark, and the dark value equals the computed `color` of `body`.
- [ ] **Step 2: Run them and see them fail.**
- [ ] **Step 3: Implement** the figure from `story-v2.html` (hero figure).
  - Use `role="img"` and `aria-labelledby` pointing at a `<title>` inside the SVG.
  - Colours: `stroke: currentColor` and `fill: currentColor` through the classes, with `.fig` setting `color:
    var(--ink)` and `.fig-note` setting `color: var(--pencil)`.
- [ ] **Step 4: Run** the tests and the whole suite. Both pass.
- [ ] **Step 5: Commit** with the message `§1 Now: AIRel case with annotated pipeline figure`.

### Task 5: §2 Platform, with the cluster figure and field notes

**Files:** create `src/components/Platform.astro` and `src/components/figures/ClusterFigure.astro`; modify
`index.astro`; test in `tests/home.spec.ts`.

**Interfaces:** consumes `SectionHead` and the figure classes from Task 4, and `site.platform` and
`site.field_notes`.

- [ ] **Step 1: Write failing tests:**
  - `§2 shows the cluster figure`: `getByRole("img", { name: /cluster/i })` is visible, with the caption
    `/^Fig\. 2:/`; the figure's text includes `WireGuard`, `Envoy` and `Ollama`.
  - `field notes only show entries that have a URL` (Review Focus 4): read `site.field_notes` from the YAML. The
    count of `getByTestId("field-note")` equals the number of entries with a `url`. When that count is 0, the
    `Field notes` heading is absent. Every rendered note's link `href` equals its `url`.
- [ ] **Step 2: Run them and see them fail.**
- [ ] **Step 3: Implement** the figure from `story-v2.html` §2, using only the facts in spec §6 §2.
- [ ] **Step 4: Run** the tests and the whole suite. Both pass.
- [ ] **Step 5: Commit** with the message `§2 Platform: cluster figure and field notes`.

### Task 6: §3 Roots

**Files:** create `src/components/Roots.astro`; modify `index.astro` (remove the old Experience timeline) and
`site.spec.ts` (delete `experience is a timeline`); test in `tests/home.spec.ts`.

- [ ] **Step 1: Write a failing test**, `§3 has the three roots in order`:
  - `getByTestId("root")` has the texts containing `PGVal`, `Challenger 2.0` and `IBM T.J. Watson`, in that
    order;
  - the first one contains `VLDB '25`, and its link `href` is `https://github.com/jawadtahir/DSPF-BM`;
  - the second one contains `2021–2026` and `50%`.
- [ ] **Step 2: Run it and see it fail.** **Step 3: Implement.** **Step 4: Run it and the whole suite; both pass.**
- [ ] **Step 5: Commit** with the message `§3 Roots: streaming research as the origin story`.

### Task 7: §4 Journey, newest first

**Files:** create `src/components/Journey.astro`; test in `tests/home.spec.ts`.

**Interfaces:** consumes `newestFirst()` and `Chapter` from Task 2.

- [ ] **Step 1: Write a failing test**, `§4 shows four chapters, newest first, work and study together`:
  - `#journey > ol > li` has count 4;
  - the first chapter contains `Now`, and the last contains `Lahore`;
  - in the first chapter, the first `getByTestId("entry")` contains `Independent engineer`;
  - entries tagged `STUDY` include `UET Lahore`, `LUMS`, `TU Munich` (×2);
  - every entry has exactly one of the tags `WORK`, `STUDY` or `VISIT`;
  - at 375 px the chapters are stacked: each chapter's `y` is greater than the previous one's.
- [ ] **Step 2: Run it and see it fail.**
- [ ] **Step 3: Implement** the four columns from `hero-hook-v3.html`, bottom, in newest-first order. Use an
  ordered list of chapters, each holding a list of entries.
- [ ] **Step 4: Run it and the whole suite; both pass.**
- [ ] **Step 5: Commit** with the message `§4 Journey: work and education as chapters, newest first`.

### Task 8: §5 Research and teaching

**Files:** create `src/components/Research.astro`; modify `index.astro` (remove the old publications list) and
`site.spec.ts` (replace `publications are listed newest first`); test in `tests/home.spec.ts`.

- [ ] **Step 1: Write a failing test**, `§5 features three papers and folds the rest`:
  - `getByTestId("featured")` has count 3, and the first one's link is the VLDB PDF;
  - `#research details` is closed by default and holds `getByTestId("publication")` with count 7, newest first;
  - after clicking its `summary`, all 7 are visible;
  - teaching includes `Cloud Databases` and `Distributed Systems`;
  - the `All publications on Google Scholar` link is still named without its arrow.
- [ ] **Step 2: Run it and see it fail.** **Step 3: Implement.** **Step 4: Run it and the whole suite; both pass.**
- [ ] **Step 5: Commit** with the message `§5 Research and teaching: featured papers, the rest folded`.

### Task 9: Toolbox, Writing and Contact

**Files:** create `src/components/Toolbox.astro`, `src/components/Writing.astro` (move the feed section into it)
and `src/components/Contact.astro`; modify `index.astro`; test in `tests/home.spec.ts`.

- [ ] **Step 1: Write failing tests:**
  - `the toolbox has four groups from the CV`: `getByTestId("tool-group")` headings are `AI & LLMs`,
    `Infrastructure`, `Data & streaming` and `Languages & web`, and the first one includes `vLLM` and `RAG`.
  - `contact leads with the fit check`: `#contact` contains `site.contact_line`, then the `Check my fit for your
    job` link, the `Email me`, `GitHub`, `LinkedIn` and `Google Scholar` links, and `site.availability`.
  - The existing tests for the feed posts and the email assembly still pass. Keep them.
- [ ] **Step 2: Run them and see them fail.** **Step 3: Implement.** **Step 4: Run them and the whole suite; all pass.**
- [ ] **Step 5: Commit** with the message `Toolbox, writing and contact in the Field report style`.

### Task 10: Scroll reveal, safe by default

**Files:** modify `global.css` (a `.reveal` class on section heads and figures); test in `tests/home.spec.ts`.

- [ ] **Step 1: Write failing tests** (Review Focus 2):
  - `revealed content is fully visible with reduced motion`: with `reducedMotion: "reduce"`, every `.reveal` has
    computed `animation-name` `none` and opacity `1`.
  - `revealed content ends fully visible when scrolled to`: with default motion, scroll each `.reveal` into view,
    and `expect.poll` its opacity to reach `1`.
  - `there is something to reveal`: `.reveal` has a count of at least 6.
- [ ] **Step 2: Run them and see them fail** (no `.reveal` elements yet).
- [ ] **Step 3: Implement.** The base `.reveal` has no opacity rule. The animation (`opacity 0→1`,
  `translateY 12px→0`, `animation-timeline: view()`, `animation-range: entry 0% cover 30%`) applies only inside
  `@supports (animation-timeline: view())` **and** `@media (prefers-reduced-motion: no-preference)`. Add the
  `.reveal` class in the components.
- [ ] **Step 4: Run them and the whole suite; all pass.**
- [ ] **Step 5: Commit** with the message `Subtle scroll reveal, off for reduced motion and unsupported browsers`.

### Task 11: Link-preview card

**Files:** create `scripts/make-og.mjs` and `public/og.png` (generated, committed); modify `Base.astro` (the og/twitter
image tags, and the description defaults to `site.description`) and
`site.spec.ts` (rewrite the `canonical URL and a link preview` test).

- [ ] **Step 1: Rewrite the test first:**
  - `og:image` is `${SITE}/og.png` and is served with status 200 and `content-type` `image/png`;
  - `og:image:width` is `1200` and `og:image:height` is `630`;
  - `twitter:card` is `summary_large_image`;
  - `og:image:alt` matches `/Jawad Tahir/`;
  - the PNG's IHDR (bytes 16–23) reads 1200×630;
  - `og:description` equals `site.description`.
- [ ] **Step 2: Run it and see it fail.**
- [ ] **Step 3: Implement** `make-og.mjs` in the style of `make-icons.mjs` (with a header comment: what it
  renders, and when to run it).
  - An SVG template: paper background, name, the hook h1 and `Engineer · AI & LLM infrastructure · Munich`.
  - The portrait comes from `src/assets/portrait.jpg` at 360 px, composited on the right.
  - Render it with sharp to `public/og.png` and check the output by eye.
- [ ] **Step 4: Run it and the whole suite; both pass.**
- [ ] **Step 5: Commit** with the message `Link-preview card 1200×630 in the Field report style`.

### Task 12: Navigation, cleanup, docs and review

**Files:**
- `Base.astro`:
  - the nav becomes Now · Platform · Roots · Journey · Research · Contact;
  - the JSON-LD gets `jobTitle` `AI and distributed-systems engineer`, `alumniOf` with TU Munich, LUMS and UET
    Lahore as `EducationalOrganization`, and `knowsAbout`.
- `site.yaml` and `data.ts`: remove `headline`, `headline_emphasis`, `lead`, `about`, `stats`, `experience` and
  `projects`.
- `README.md`: update "Editing content" for the new fields, the fonts and `make-og.mjs`.
- `site.spec.ts`: add 320 to `WIDTHS`, and update the phone-nav test.

- [ ] **Step 1: Write failing tests:**
  - `on a 375px phone the header still links to every section`: the names are `Now`, `Platform`, `Roots`,
    `Journey`, `Research` and `Contact`.
  - `sections appear in the agreed order`: the ids of `main section[id]` equal the Global Constraints list
    (`writing` is present with the fixture feed).
  - `structured data names the schools`: parse the JSON-LD; `alumniOf` names include `Technical University of
    Munich`.
  - Adding `WIDTHS = [320, 375, 768, 1280]` covers Review Focus 1.
- [ ] **Step 2: Run them and see them fail.** **Step 3: Implement.**
- [ ] **Step 4: Run the full verification:**
  - `npm run check` and `PW_CHANNEL=chrome npm test` both pass, with no skipped tests;
  - `grep -rn "headline_emphasis\|stats\b" src` finds nothing;
  - re-read `datenschutz.astro` §4: it still says no fonts come from other servers, which is still true, so no
    edit is needed.
- [ ] **Step 5: Commit** with the message `Navigation, structured data and docs for the redesign`.
- [ ] **Step 6: User review.**
  - Run `npm run preview` (or `npm run dev`), and give the user the URL plus the paths to the
    `test-results/**/{1280,dark-1280,375,dark-375}.png` screenshots.
  - **Stop and wait** for the user's approval before any push or merge to `main`.

### Task 13: Merge in the LinkedIn facts (blocked until the user supplies the export)

**Files:** `src/data/site.yaml` only. The export stays outside the repo, e.g. `homepage/source/` (git-ignored).

- [ ] **Step 1:** Read the export and list the facts that are missing from or differ from the site. The CV wins
  on conflicts.
- [ ] **Step 2:** Show that list to the user and get their choice of facts to add.
- [ ] **Step 3:** Update the affected tests first (for example, a new journey entry), and see them fail.
- [ ] **Step 4:** Edit `site.yaml`, then run the whole suite and confirm it passes.
- [ ] **Step 5:** Commit with the message `Content: add facts from the LinkedIn export`.
