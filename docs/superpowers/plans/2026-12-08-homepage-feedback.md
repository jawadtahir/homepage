# Homepage feedback round Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Apply the 2026-12-08 feedback round: hero motion and chips, the contact route, terminal-window images, and the scene copy.

**Architecture:** An Astro static site. The content lives in `src/data/*.yaml` and is typed in `src/lib/data.ts`. Motion is in `src/scripts/*.ts`. The tests are Playwright specs in `tests/`. A new `TermWindow.astro` component replaces `Polaroid.astro` and also wraps the paper covers and blog banners.

**Tech Stack:** Astro, GSAP, Playwright (`PW_CHANNEL=chrome npm test`, Node 26).

**Spec:** `docs/superpowers/specs/2026-12-08-homepage-feedback-design.md`

## Global Constraints
- Stack titles and beats keep generic terms (`tests/helpers/terms.ts` BANNED). Product names (Flink, Kafka Streams) go in story intros only.
- No sizes and no new claims beyond the CV or the owner's own words. The Hardware figure is unchanged.
- Both themes stay legible (`tests/theme.spec.ts` contrast checks).

## Review Focus
- Phones at 320/375 px: the sticky nav must not cover a story's sticky figure or the gauge strip, and in-page anchor jumps must land below the nav.
- The headline typing under reduced motion must still keep the heading's height and its accessible name (the existing typing tests, now also run under `reduce`).
- No-JS: the hero stack is still a plain list of links, and nothing refers to the removed ticker.
- The blog feed down (`feed-down.spec.ts`): no empty windows when there are no posts.
- Dark theme: the title bar contrasts with `--sheet` and `--paper`.

---

### Task 1: Headline types for everyone, cursor blinks forever
**Files:** Modify `src/scripts/typewriter.ts`, `src/components/Hero.astro`. Test: `tests/theme.spec.ts`.
- [ ] Change the test "headline ends in a cursor": `animationIterationCount` is `"infinite"`. Replace "not typed for reduced motion" with "typed for reduced motion too": `data-typed="true"` within 8 s in a `reducedMotion: "reduce"` context.
- [ ] Run `PW_CHANNEL=chrome npx playwright test tests/theme.spec.ts`. Expect both to FAIL.
- [ ] Remove the reduced-motion early return in `typeHeadline`, and use `infinite` for the `h1::after` animation. Update both header comments.
- [ ] Rerun. Expect PASS. Commit.

### Task 2: Hero stack without ticker or pause
**Files:** Modify `HeroStack.astro`, `motion.ts` (`initHero`, `lightHero(layers, layer)`), `data.ts` (drop `ticker` and `return_step`), `site.yaml`, `README.md`. Tests: `hero.spec.ts`, `home.spec.ts`, `content.spec.ts`.
- [ ] Tests: no `.hero-ticker`, and no button named /animation/, with JS on or off. The dot still lights all six layers and keeps `data-playing` (on screen only). Delete the ticker and pause tests and the `ticker` assertions in `content.spec.ts`.
- [ ] Run. Expect FAIL (the ticker exists).
- [ ] Implement. Keep the hold timings.
- [ ] Rerun the hero, home and content specs. Expect PASS. Commit.

### Task 3: Chips and tile lines
**Files:** `site.yaml`. Test: `home.spec.ts` facts list, in the spec's order and text.
- [ ] Test, FAIL, then set the 7 facts and 6 `short` values from the spec. Check that "hook fits above the fold" still passes at 1280×800. PASS. Commit.

### Task 4: Contact always reachable
**Files:** `Base.astro` (nav item `Get in touch` → `#contact`, class `nav-cta`), `global.css` (sticky `.site-head`, `--nav-h`; sticky tops and scroll margins offset by it), `Hero.astro` (Email + LinkedIn links beside the fit link, sharing the `data-email-*` script from `Contact.astro`, moved to `Base.astro`). Test: `home.spec.ts`.
- [ ] Tests: after scrolling to `#journey`, the nav's "Get in touch" is in the viewport. The hero has links named "Email me" (`mailto:`) and "LinkedIn". At 375 px a jump to `#story-data-1` puts its h3 below the nav.
- [ ] FAIL, implement, PASS on desktop and phone. Commit.

### Task 5: Terminal-window images
**Files:** Create `src/components/TermWindow.astro` (props: `title: string`, `command: string`, `prompt?: string`, `full?: boolean`, with a slot for the image). Delete `Polaroid.astro`. Modify `Hero.astro`, `Publications.astro` (`jawad@munich: ~/papers`, `$ head <cover>.pdf`), `Writing.astro` (`jawad@munich: ~/blog`, `$ open <slug>.png`, slug from the post URL). Tests: `home.spec.ts`.
- [ ] Tests: the portrait is still 240 px (160 px on phones) inside `[data-testid=term-window]`, whose bar has text `jawad@munich: ~` and a prompt `# On a rare day away from the terminal`. Covers and banners sit in term windows, with no `transform` on them and no `::before` tape.
- [ ] FAIL, implement as in mockup D (the dark bar uses `--ink` on `--paper` text, the image on a 3px `--ok-mark` left rule, the blinking cursor only on the portrait), PASS. Commit.

### Task 6: Scene copy, figure labels, DOI
**Files:** `site.yaml` (the agreed copy; Flink and Kafka Streams in the Data intro), `DataPgval.astro` (one `data source` box, `data sink`), `PlatformChallenger.astro` (`Kubernetes cluster`), `publications.yaml` (DOI). Tests: `content.spec.ts`, `stack.spec.ts`.
- [ ] Tests: story titles updated (`Challenger: benchmarking distributed systems on a shared cluster`, `pTA: my programmable teaching assistant`). The network link is `https://doi.org/10.1145/3491086.3492470` and its label is "Read the paper". The Data figure text has `data source` and `data sink`. The Hardware intro says every app runs on the cluster.
- [ ] FAIL, implement, PASS. Commit.

### Task 7: Whole suite and screenshots
- [ ] `PW_CHANNEL=chrome npm test` passes in full, and `npm run build` succeeds.
- [ ] Screenshots at 1280 and 375 px, light and dark, for the owner. Then open the PR.
