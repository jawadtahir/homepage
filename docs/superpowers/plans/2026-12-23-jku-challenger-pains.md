# Challenger as one platform, pains that break and get fixed: Implementation Plan

> **For agentic workers:** executed inline (superpowers:executing-plans). Steps use checkbox syntax.

**Goal:** Rebuild beats 5.2a–5.4 of `/jku` so Challenger frames its parts, each pain fails on its own press, and 5.3–5.4 fix each one in place.

**Architecture:** One SVG in `SceneChallenger.astro` holds the frame, three parts and an outside column for participants. Resting states are elements with `data-on`/`data-off`; the scene hook only animates between them. Dimming is CSS keyed on `.stage[data-beat]`.

**Tech Stack:** Astro 7, GSAP, Playwright, Node 26.

**Spec:** `docs/superpowers/specs/2026-12-23-jku-challenger-pains-design.md`

## Global Constraints

- All on-screen text lives in `src/data/jku.yaml`; no new numbers.
- Nothing says or implies that participants create the VMs.
- No moving token crosses a label. Fits 1920×1080 and 1280×720.
- Back, jumps and reloads show the beat's end state.

## Review Focus

- → pressed again mid-animation: the next beat shows its own end state, nothing left over.
- ← from 5.3 to 5.2e: the red tags return and the green ones go.
- Reload on `#5.2d`: earlier tags show, the later socket does not.
- Old hash `#5.2b`: still a valid beat.
- 1280×720: the frame stays inside the window.

## Task 1: content, scene, motion and styles

**Files:** `src/data/jku.yaml`, `src/lib/talk.ts`, `src/components/talk/SceneChallenger.astro`, `src/styles/talk.css`; tests `tests/jku.spec.ts`, `tests/talk.spec.ts`.

**Interfaces:** beats `5.2a 5.2b 5.2c 5.2d 5.2e 5.3 5.4`. `Pain = { red: string; green: string }`; `old.pains: { api: Pain; store: Pain; runtime: Pain[]; faults: { untested: string[]; tested: string } }`. Selectors: `.ch-frame`, `.ch-part[data-part=api|store|runtime]` with `.part-box`, `.pain[data-slot]`, `.fixed[data-slot]`, `.untested`, `.dev`, `.dev-in`, `.container`.

- [ ] Write the failing tests: content; frame contains the parts; the run's calls; one pain per beat; fixes on 5.3 and 5.4; back and interrupted beats; fit at both sizes.
- [ ] Run `PW_CHANNEL=chrome npx playwright test tests/jku.spec.ts tests/talk.spec.ts -g "5\.|Challenger"`; expect the new tests to fail on missing selectors and text.
- [ ] Implement; rerun until they pass.
- [ ] Screenshot every changed beat at rest and mid-motion; fix what looks wrong.

## Task 2: documents and delivery

- [ ] Update scene 5 in `2026-12-21-jku-talk-design.md`; mark the new spec approved.
- [ ] Run `npm run check` and the full suite; commit; push to `main`; check the live page.
