# Homepage v2: "what I'm building" and "what I've done"

Date: 2026-11-30. Builds on `2026-11-29-homepage-redesign-design.md` (Field report style,
CV v3.2.1 as the source for past facts, hiring managers as the audience). This document
replaces that one's page structure; its visual language (paper, serif, red pencil, mono
labels, self-hosted fonts, light and dark) stays.

## Why

The first redesign is live, but Jawad finds it still reads as AI-generated: every section
has the same shape, the hook is generic, the "In this report" list adds nothing, the
platform section is unclear, and the page reads like a grounded CV rather than a
statement of where he is heading. The page should be a **vision site**: what he is
building now and where it is going, then a quick overview of what he has done.

## Goals

- Open with who he is and what he builds, in one sentence of his own:
  performant, fault-tolerant AI and data systems, in the cloud and on-prem.
- Split the page into two parts: **Part I · What I'm building** and **Part II · What I've
  done**.
- Part I shows the salient features of the current work (AIRel, hybrid LLMs, RAG,
  grounding, distributed processing, GitHub Actions; Daisytuner) and of the platform
  (Kubernetes, high availability, replication, secure network, worker pool), each with a
  figure that tells its story as the visitor scrolls.
- AIRel is presented as a **live system you can use now**, never as a "case study".
- Links look clickable. In-page links stay on the page; external links open a new tab.
- Fix the journey's inconsistencies and colour coding, and add short notes to degrees.

## Non-goals

- No new pages, no blog changes, no change to AIRel itself.
- No certifications, no X/Twitter link (decided 2026-11-29).
- The visitor's browser decides whether a new tab opens in the background; the page
  cannot force that.

## Anti-goals

- Leading Part I with employment status ("Since December I work independently").
- Labelling AIRel a "case study".
- Platform copy that gives sizes: no counts of nodes, cores, memory or GPUs.
- Animations that hide content: with reduced motion, or in a browser without
  scroll-driven animations, every figure shows its complete final frame.
- Any inline script or style attribute (the CSP forbids them; none are needed).

## Decisions made with Jawad

| Topic | Decision |
|---|---|
| Hero sentence | "Engineer and researcher building performant, fault-tolerant AI and data systems, in the cloud and on-prem." Red-pencil underline on "fault-tolerant". The greeting "Hi, I'm Jawad." stays above it. |
| "In this report" | Removed. The hero gets two in-page buttons, "What I'm building ↓" and "What I've done ↓", next to "Check my fit". |
| Roots and Research | Merged into one Research section in Part II. "Before AI" phrasing goes; it reads "During my PhD I researched …". |
| Roots' third example | pTA replaces IBM T.J. Watson (IBM stays in the journey). |
| Platform vision | Shows the **target** design, unlabelled: a three-node control plane on three different cloud providers, a secure network (WireGuard is not named), a worker pool on-prem and in the cloud, replicated storage. Kubernetes is named. |
| Platform name | "The platform I build and run" (shows ownership; "home lab" would make it sound small). |
| Figure motion | Option B from the mockup: figures play as the visitor scrolls, pinned while they play. |
| Journey | Renamed "Professional journey". Every chapter header is "Place · years"; the first is "Munich · 2026–now". |
| Teaching | One combined line: "Distributed Systems, teaching assistant: TU Munich (2 semesters) and University of Toronto (2023)". |
| Writing | Gets an intro sentence about research and benchmark writing. |
| Tagline idea "builder and destroyer of systems" | Dropped in favour of the hero sentence above; no recurring "how I broke it" notes. |

## Page structure

```
Top nav   Building · Platform · Journey · Research · Writing · Contact
Hero      Hi, I'm Jawad.
          Engineer and researcher building performant, fault-tolerant AI and data
          systems, in the cloud and on-prem.
          13 years · 4 countries · PhD TU Munich · 8+ papers · 1 Intel award
          [What I'm building ↓] [What I've done ↓] [Check my fit ↗]      polaroid
PART I · WHAT I'M BUILDING                                    (id="building")
  §1 AI and data systems · 2026–now                           (id="now")
  §2 The platform I build and run                             (id="platform")
PART II · WHAT I'VE DONE                                      (id="done")
  §3 Professional journey · 2009–now                          (id="journey")
  §4 Research and teaching                                    (id="research")
  §5 Writing                                                  (id="writing")
  Appendix A · Toolbox
Contact
```

The facts row stays as it is. The old "line" under the facts ("Today I work across …")
is removed, because the hero sentence now says it.

Part headings are a new component: a full-width rule with the label "Part I · What I'm
building" in the mono label style, larger than a section label. Section numbers run
through both parts (§1–§5).

## §1 AI and data systems

Opens with what is being built, not with who employs him.

- **h2:** "AI and data systems that keep working when a piece fails" (builder may
  tighten it; it must name AI and data systems and must not mention employment).
- **Intro:** what he builds: AI and data systems that show where their answers come from
  and keep answering when a model, a provider or a node goes away.
- **Daisytuner** paragraph: deployed vLLM on on-prem Kubernetes for local LLM inference,
  with GitHub Actions pipelines that run and benchmark ML workloads.
- **AIRel** block: h3 "AIRel" with a small "Live" tag and a "Try it now ↗" button
  (`https://airel.jawadtahir.de/`). One line: paste a job ad and get a CV and cover
  letter where every claim traces back to a source. Then its features, each a short
  label plus one sentence:
  - **Hybrid LLMs:** Qwen, then Gemini in the cloud, then local Ollama on GPU; an
    outage fails over to the next tier.
  - **RAG:** evidence retrieved from Qdrant; every upload is indexed for both embedding
    tiers.
  - **Grounding:** a name, tool or number that is not in its source drops the line.
  - **Distributed processing:** uploads and generation run on background workers over a
    Redis queue; tasks are safe to retry and lost work is re-queued.
  - **Shipping:** GitHub Actions runs the tests on every push, then deploys to staging
    and production on Kubernetes.
- **Fig. 1** (scroll-played), the story from the approved mockup: job ad → three pieces
  of evidence light up in Qdrant → Qwen · Gemini struck as "cloud down", Ollama · GPU
  takes over → grounding check passes two lines and strikes "led 12 people" → "CV.pdf +
  cover letter · every line sourced". Caption: "Fig. 1: what AIRel does with a job ad".
- The word "case study" does not appear anywhere on the page.

## §2 The platform I build and run

- **h2:** "A highly available Kubernetes platform across cloud and on-prem".
- **Intro:** Kubernetes with its control plane spread over three cloud providers, so
  losing one keeps the cluster up; workers on-prem and in the cloud, joined by a secure
  network; on-prem GPU workers serve open LLMs he deploys and tunes; storage replicated
  across nodes; all of it run by him, from networking and storage to inference.
- **Features** (label + sentence, same pattern as AIRel): Kubernetes, high availability,
  replication, secure network, worker pool (on-prem and cloud), local LLMs on GPU,
  everything as code.
- **Fig. 2** (scroll-played): internet → three control-plane boxes labelled with three
  cloud providers → "highly available control plane" → "secure network" (dashed) →
  stacked cards "on-prem workers" (GPU: local LLMs; storage, replicated) and "cloud
  workers" (apps: AIRel · blog; scale on demand) → "one Kubernetes cluster".
  Story: packets flow through all three; one provider's node goes dark (red cross) and
  packets re-route through the other two; the node comes back. The final frame has all
  three up. No button (the scroll tells the failure story, and no script is needed).
  Caption: "Fig. 2: the platform I build and run".
- No numbers with units (the existing size-ban test stays).
- Field notes stay hidden until their posts have URLs.

## §3 Professional journey

- Section label "§3 · Journey · 2009–now", h2 "Professional journey".
- Same data model (`newestFirst` ordering). Chapter headers are all "Place · years":
  "Munich · 2026–now", "Munich · Toronto · New York · 2020–26", "Munich · 2017–20",
  "Lahore · 2009–17". The chapter titles (e.g. "Learning to ship") stay below them.
- **Colour:** place headers use ink/muted mono, not red pencil. Kind tags (work,
  study, visit) become neutral outlined chips, so nothing shares a colour that implies
  a relation. Red pencil is kept for the timeline rule and markers only.
- **Layout rework** (text sketch, builder refines):
  ```
  │ MUNICH · 2026–NOW
  │ AI on infrastructure I trust
  ● Independent engineer                          from Dec 2026   [work]
  │   AIRel and a hybrid LLM platform
  ● Distributed Systems Engineer · Daisytuner      Aug–Nov 2026   [work]
  │   vLLM on on-prem Kubernetes
  ```
  One vertical rule down the left with a dot per entry; dates right-aligned on wide
  screens, under the title on phones.
- **Degree notes:**
  - Ph.D. Computer Science, TU Munich: "Researched fault-tolerant, real-time data
    processing".
  - M.S. Computer Science, TU Munich: "Major courses: AI, distributed systems, networks,
    software engineering".
  - M.S. Computer Science, LUMS: "Major courses: AI, networks, distributed systems,
    statistics".

## §4 Research and teaching

- Intro: "During my PhD at TU Munich I researched how stream-processing systems keep
  their promises when the infrastructure under them fails."
- Three tools (from Roots, linked): **PGVal** (VLDB '25), **Challenger 2.0** (ACM DEBS,
  co-chair since 2021), **pTA** (ACM DataEd '23, links to its DOI): a programmable
  teaching assistant for lab courses that also tests students' submissions for fault
  tolerance.
- Then the three featured papers and "N more publications" as today.
- Teaching: Cloud Databases, TU Munich, 5 semesters; Distributed Systems, teaching
  assistant: TU Munich (2 semesters) and University of Toronto (2023). The separate
  "auto-grader" teaching line goes, since pTA now covers it.

## §5 Writing

Intro before the posts: "I also write about my research and benchmark work: what local
LLMs really need, how accurate they are, and what running Kubernetes yourself teaches
you." The three latest posts stay as they are.

## Links

- Every link in running text is underlined (red-pencil underline colour); buttons keep
  their button style.
- Links to other sites get `target="_blank" rel="noopener"` and a small "↗" after the
  text (CSS, on `a[target="_blank"]`). In-page `#` links and links to this site get no
  target.
- The reported "contents link opened a new tab" could not be found in the code (no
  `target` anywhere); a test clicks an in-page link and checks the page did not open a
  new one.

## Scroll-played figures (technique)

- Pure CSS, as in the mockup: one set of keyframes per figure element, driven by a named
  `view-timeline` on the figure's track; no script.
- **Desktop (≥ 720px):** the figure is sticky beside the feature list; the list is the
  scroll track, so each feature lands as its part of the figure plays.
- **Phone:** the figure is pinned in a short track of its own above the feature list.
- **Fallbacks:** `@supports not (animation-timeline: view())` and
  `prefers-reduced-motion: reduce` both show the final frame (all elements at full
  opacity, the struck line struck, all three control-plane nodes up).
- SVG styling stays class-based (`.fig-*`), with no style attributes, light and dark.
- The existing `.reveal` scroll animation stays for section headings.

## Other changes

- `site.yaml`: new `intro.headline`/`headline_mark`; `intro.line` and `contents`
  removed; `now`, `platform`, `roots`→`research.tools`, `chapters` notes, `teaching`,
  new `writing_intro`. `portrait_caption` keeps Jawad's own edit ("On a rare day away
  from the terminal").
- `description` and page title follow the new hero sentence.
- The link-preview card (`scripts/make-og.mjs`): new hand-broken lines for the hero
  sentence; its two guards stay (lines match the headline; text clear of the portrait).
- Top nav as in the structure above.
- README "Editing content" updated for the new fields and the scroll figures.

## Validation

Playwright, Chrome, as today (`PW_CHANNEL=chrome npm test`), plus `npm run check`:

- Hero: the sentence, the mark, both in-page buttons scroll to `#building` / `#done`
  on the same page; no "In this report".
- Part headings present in order; section order and numbering §1–§5.
- No "case study" anywhere; §1's first paragraph does not mention employment.
- AIRel has a "Live" tag and a "Try it now" link to airel.jawadtahir.de.
- Platform names Kubernetes, three control-plane providers and the secure network, does
  not name WireGuard, and has no sized numbers.
- Links: every external link has `target="_blank"` and `rel` containing `noopener`; no
  in-page link has a target; links in running text are underlined.
- Scroll figures: at the start of the track the output step is faint and at the end it
  is fully visible; with reduced motion the final frame shows immediately; figure text
  stays inside its figure and above the minimum size at every width.
- Journey: every chapter header matches "Place · years"; kind tags do not use the
  pencil colour; the three degree notes are present.
- Teaching has the combined Distributed Systems line; Research has PGVal, Challenger and
  pTA (with the DOI link) and no IBM.
- Writing has its intro sentence.
- Axe in light and dark, layout at 320/375/768/1280, OG card guards.

## Left to the builder

Exact copy within the constraints above, track heights, keyframe timings, and the Part
heading styling. Fig. 2's provider labels are decided: generic "cloud A", "cloud B",
"cloud C", never vendor names.
