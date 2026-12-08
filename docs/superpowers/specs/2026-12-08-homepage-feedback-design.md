# Homepage feedback round (2026-12-08): design

## Why
Feedback on the live page: the contact route is buried at the end, the hero's ticker tells one
AIRel request while the stack shows six different projects, the taped-polaroid photos clash with
the terminal look, and several scene texts undersell or misdescribe the work.

## Goals
- Contact is reachable from every scroll position and from the hero.
- The hero is simpler: no ticker, no pause button. The headline types for everyone and the cursor blinks forever.
- Every image (portrait, paper covers, blog banners) looks like it sits in a terminal.
- Copy as agreed in conversation: chips, tile lines, and scene text.

## Non-goals
- No change to the Hardware figure. It shows the planned multi-cloud control plane, which is
  coming in a few weeks (owner's call); only its intro text changes.
- No new sections, and no change to the Journey or the stack figures beyond the Data and
  Platform-1 labels.

## Decisions (owner's)
- **Motion vs. WCAG 2.2.2:** the headline types and the cursor blinks forever even with reduced
  motion on. The hero dot loops forever with no pause button. Both knowingly go past 2.2.2.
  The stack's scroll figures keep their current behaviour.
- **Photos, option D (A + C merged):** a terminal window with a dark title bar (dots +
  `jawad@munich: ~`), and inside it a short session: a `$ command` line, then the image as its
  output on a green left rule. The portrait ends with `$ # <caption>` and the blinking cursor.
  Covers (`~/papers`, `$ head <name>.pdf`) and blog banners (`~/blog`, `$ open <slug>.png`) use the
  same window without the trailing prompt. Tape and tilt are removed everywhere.
  Mockup: `scratchpad/photo-mockups/index.html` (session-only).
  **Revised after seeing it on the page:** no window frame at all (no border, no title bar), so
  only the `$ command`, the image on the green rule and the caption prompt (no cursor) remain
  (`TermSession.astro`).
- **Availability:** "…FDE, research and consulting roles, worldwide" (no "remote or on-site").
  The contact line mentions research too.
- **Contact:** a "Get in touch" button styled as a button in the nav, always visible. (Email and
  LinkedIn links in the hero were tried, then dropped by the owner: the button leads to Contact.)

## Approaches considered (photos)
A terminal window with the caption as a prompt; B like A, dithered until hover; C a command line
with output and no frame; D A+C merged. D was picked: it reads as a terminal without B's loss of
legibility on charts and paper text.

## Copy
Chips, in order: `13 years building software`, `PhD TU Munich`, `2 research exchanges · Toronto,
New York`, `4 countries`, `8+ papers in top-tier venues`, `1 Intel invention award`, `Taught at TU
Munich & U of Toronto`.

Tile lines: Product "building and shipping AI apps"; AI "RAG apps that cite their sources"; Data
"distributed stream and batch processing"; Platform "multi-tenant Kubernetes platforms"; Network
"apps that survive network partitions"; Hardware "the cluster all of this runs on".

The scene text is the agreed draft (see the commit diff of `site.yaml`). The Network link is the
DOI 10.1145/3491086.3492470, in the story and in the publications list.

## Validation
Playwright tests first, each shown failing: the cursor blinks forever, typing runs under reduced
motion, no ticker or pause button, chip order, the nav contact button, hero email and LinkedIn
links, the DOI, and the window frame on the portrait, covers and banners. Then the full suite, and
screenshots on desktop and phone in light and dark for the owner.
