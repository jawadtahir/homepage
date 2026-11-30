# Homepage v3: "I build complete AI stacks, and I did a PhD on how they fail"

Date: 2026-11-30. Builds on `2026-11-30-homepage-v2-design.md`. This document replaces
v2's page structure and figure technique. The visual language stays as it is: paper,
serif, one red-pencil accent, mono labels, self-hosted fonts, light and dark. Facts
still come from CV v3.2.1 and `site.yaml`. Mockups are in
`/home/foobar/blog/.superpowers/brainstorm/726908-1796039980/content/`
(`hero-concepts.html`, `research-in-scenes.html`).

## Why

v2 is live, but Jawad finds four things wrong with it. It has no through-line. Its
sections all have the same shape (label plus one sentence) and read as templated. The
first impression is flat. And almost nothing on the page moves, when motion is what
draws the eye.

Every visitor should leave with one idea: **Jawad is an experienced architect and
researcher who builds *and* researches complete stacks.** The PhD is his unique selling
point, so it moves up from Part II into the main story.

## Goals

- One story, told from the hero downwards: *I build complete AI stacks, and I did a PhD
  on how they fail.*
- The hero shows the stack working: one request travels through every layer and back.
- The main body goes down the stack one layer at a time. Each layer shows what Jawad
  **built** there and what he **researched** there, with equal weight.
- Motion carries the story: each layer acts out its point (a worker dies and its work is
  re-queued; a cloud goes down and the cluster stays up) instead of listing it.
- Everything after the descent is short and supporting: Journey, Publications, a slim blog strip, Contact.

## Non-goals

- No change to AIRel, the blog, the legal pages or the deploy pipeline.
- No new pages or top-level files. The script bundle goes to `/_astro/`, which the
  route list already covers.
- No change to the colour tokens or fonts.

## Anti-goals (a failure even if it works)

- Research reading as a side note. If the "Researched" half looks smaller, greyer or
  less animated than "Built", the page has failed its point.
- Motion that gets in the way of reading: text moving while it is being read, scenes
  pinned so long that scrolling feels stuck, or text covered by a pinned figure on a
  phone.
- A finished picture that depends on JavaScript. Without the script, or if it fails, every
  figure must show its complete final frame and all text must be readable.
- New claims or scale words that are not in the CV or `site.yaml`. No sizes (node,
  core, memory or GPU counts), no plural GPUs, no "case study". Ask Jawad before adding
  any new oversell claim.
- Any inline `<script>`, or any `style=""` attribute in markup. The
  Content-Security-Policy forbids both.

## Constraints

- Static Astro site served by nginx. CSP: `script-src 'self'; style-src 'self'`.
- Earlier decisions still hold: AIRel is "live", never a "case study". The platform
  shows the target design without sizes or vendor names (clouds are "cloud A/B/C", the
  network is "secure" or "encrypted", WireGuard is not named). External links open in a
  new tab with "↗"; in-page links stay on the page. Body links are underlined.
- The figures move for every visitor, including those who ask for reduced motion
  (Jawad's decision, 2026-11-30: the figures are the story). Section fade-ins still
  respect reduced motion.
- Tests: Playwright on Chrome (`PW_CHANNEL=chrome npm test`) plus `npm run check`.
  These gate every deploy.

## Approaches

| | Approach | Trade-off |
|---|---|---|
| 1 | Extend the current pure-CSS scroll-driven animations | No JS and fits the CSP, but Firefox sees only final frames; limited sequencing |
| 2 | CSS animations plus a ~40-line IntersectionObserver script | Same in every browser, but plays once on arrival instead of with the scroll |
| **3** | **A bundled scroll-animation library** | **Richest pinned, scroll-scrubbed scenes; costs a dependency and ~70 KB of JS (about 28 KB gzipped)** |

**Jawad picked 3.** Library choice (my call): **GSAP with ScrollTrigger** (npm `gsap`,
free for commercial use). It is the standard tool for pinned, scrubbed timelines. It
writes styles through the CSSOM (`el.style.x = …`), which `style-src 'self'` allows,
so it needs no inline styles. Motion was the alternative; GSAP's ScrollTrigger is more
mature for pinning and scrubbing.

## Decisions made with Jawad

| Topic | Decision |
|---|---|
| Takeaway | Experienced architect and researcher who builds and researches complete stacks; the PhD is the unique selling point |
| Hero line | "I build complete AI stacks, and I did a PhD on how they fail." Red-pencil underline on "PhD". "Hi, I'm Jawad." stays above it |
| Hero visual | Option B: one request travels down the stack to the hardware and back, lighting each layer as it passes, with a one-line ticker narrating the steps |
| Main body | Option C: the page goes down the stack, one scene per layer, with a sticky depth gauge |
| Research in scenes | No preference, so my call: **Built + Researched side by side** (mockup option 1), using option 2's personal voice in the research half's opening line ("I spent my PhD breaking exactly this.") |
| After the descent | Short and supporting: Journey (compact, teaching folded in), Publications, a slim "Latest from the blog" strip, Contact. Toolbox removed |
| Blog | Keep a slim strip of the three newest posts from the RSS feed above Contact, and add "Blog" to the nav |
| Journey order | Newest first, as now |
| Build technique | Animation library (GSAP + ScrollTrigger, above) |

## Page structure

```
Nav     Stack · Journey · Publications · Blog · Contact
Hero    HI, I'M JAWAD.                                         [polaroid]
        I build complete AI stacks, and I did a PhD on how they fail.
        fact row (unchanged)
        ┌ Product  ┐
        │ AI       │  ● red dot: down to Hardware and back up, lighting each layer
        │ Data     │
        │ Platform │  ticker: → a job ad is pasted
        │ Network  │          → evidence is retrieved from Qdrant
        └ Hardware ┘          → an LLM answers, in the cloud or on my GPU
                              ← a grounded CV comes back
        [Scroll down the stack ↓]  [Check my fit for a job ↗]

THE STACK (id="stack"), one scene per layer, gauge on the left
  6 Product · 5 AI · 4 Data · 3 Platform · 2 Network · 1 Hardware

Journey       (id="journey")       newest first; teaching folded in
Publications  (id="publications")  featured papers in full, the rest folded
From the blog (id="writing")       slim strip: the three newest posts (RSS)
Contact       (id="contact")
```

The facts row is unchanged ("13 years building software · 4 countries · PhD TU Munich ·
8+ papers in top-tier venues · 1 Intel invention award"). The portrait and its caption
are unchanged.

The hero's ticker must stay accurate. AIRel's primary tiers are cloud models (Qwen,
Gemini) and Ollama on GPU is the fallback, so the model step says "in the cloud or on my
GPU", never only "on the GPU".

## The layer scenes

Each scene has the same skeleton but its own figures:

```
LAYER n · NAME                                    (gauge marks this layer)
Scene title (one line that states the point)
┌ BUILT · <where> ─────────────┐  ┌ RESEARCHED · <where> ─────────────┐
│ animated figure              │  │ animated figure                   │
│ 2–3 sentences                │  │ personal opening line + 1–2 sent. │
│ link (live system / repo)    │  │ venue chip + paper link ↗         │
└──────────────────────────────┘  └───────────────────────────────────┘
```

The two halves have equal width, equal type and equal motion. On wide screens they sit
side by side. On phones they stack with Built first, and the gauge becomes a compact
strip pinned at the top.

| # | Layer | Built (figure → point) | Researched (figure → point) |
|---|---|---|---|
| 6 | Product | **AIRel, live**: a job ad goes in and a CV and cover letter come out, every line tagged with its source. Link: Try it ↗ | **pTA** (ACM DataEd '23, DOI): a submission is run, a fault is injected, and it is graded on whether it survives. A programmable teaching assistant that tests students' code for fault tolerance |
| 5 | AI | **RAG + grounding + hybrid LLMs**: evidence lights up in Qdrant; the cloud tier goes down and the local tier answers; the grounding check strikes an unsourced line ("led 12 people"), as in today's Fig. 1 | **Config 2.0** (ACM Middleware Doctoral Symposium): reinforcement-learning-based configuration of stream-processing systems; an agent tries settings and keeps the best |
| 4 | Data | **Queue, workers, replicated stores**: a worker dies mid-task and the task is re-queued and finished by another worker (mockup). MongoDB, Qdrant and MinIO replicated | **PGVal** (VLDB '25, "How reliable are streams?") and the PhD thesis: a fault is injected into a Kafka Streams / Flink / Storm pipeline and the processing guarantee is checked (mockup) |
| 3 | Platform | **Highly available Kubernetes**: today's Fig. 2 story (three control-plane nodes on cloud A/B/C; one goes dark, traffic re-routes, it comes back). Replicated storage; everything as code; GitHub Actions deploys to staging and production | **Challenger 2.0** (ACM DEBS): the multi-tenant Kubernetes benchmarking platform behind the DEBS Grand Challenge, which Jawad has co-chaired since 2021; resource efficiency up 50% |
| 2 | Network | **One encrypted private network**: cloud and on-prem nodes join one network; packets flow across it to the edge proxy | **Benchmarking Apache Kafka under network faults** (ACM Middleware Demos and Posters): network faults are injected and Kafka's behaviour under them is measured (don't describe the fault types beyond what the paper says) |
| 1 | Hardware | **Local LLMs on GPU**: open models Jawad deploys and tunes on an on-prem GPU worker; at Daisytuner, vLLM on on-prem Kubernetes, with GitHub Actions pipelines that run and benchmark ML workloads | **IBM T.J. Watson** (visiting researcher, 2024): Kubernetes scheduling for ML workloads. When the local-LLM benchmark posts are published, they are linked here |

Copy is the builder's, within these facts. Every figure is new or adapted from Fig. 1 and
Fig. 2. Today's two figures are retired as whole figures; their stories are split
between the AI and Platform scenes.

**Scene titles** state the point (examples, refine freely): Product "A live system you
can use now"; AI "Answers that show their sources"; Data "Work that survives a crash";
Platform "A cloud goes down; the cluster stays up"; Network "One private network, cloud
and on-prem"; Hardware "Models I deploy and tune myself".

## Motion (technique)

- `gsap` + `ScrollTrigger` from npm, imported in one Astro `<script>` module, so it is
  bundled to `/_astro/*.js` and loaded as an external file. Check in the build output
  that it is not inlined.
- **Final frame first.** Markup and CSS draw every element in its finished state. The
  script sets start states only when it runs (`gsap.from`/`fromTo` with
  `immediateRender`), so a visitor without JavaScript, or one whose script fails,
  sees the complete figures. SVGs stay coloured only through `.fig-*` classes in light
  and dark, with no `style=""` attributes in markup.
- **Hero:** a time-based GSAP timeline that loops (not tied to scroll). It starts on
  load and pauses while the hero is off screen.
- **Scenes:** each scene pins while its two figures scrub with the scroll; Built and
  Researched play together, side by side. Keep pins short, roughly one viewport of
  extra scroll per scene at most, so the page never feels stuck. On phones, pinning
  must never cover the text: keep today's rule that a short landscape screen does not
  pin.
- **Gauge:** a ScrollTrigger per scene toggles the active layer (class change, no inline
  styles). On wide screens it is sticky beside the scenes; on phones it is a compact
  strip at the top.
- Small looping "flow" dots on connectors (as today's `.fig-flow`) may stay as CSS.
- Reduced motion: the figures still move (decision above); `.reveal` section fades
  still respect it.

## Sections after the descent

- **Journey:** same data and newest-first order, same chapter headers ("Place · years")
  and titles. Compact layout. Teaching lines move into the TU Munich and Toronto
  entries: Cloud Databases, 5 semesters; Distributed Systems TA, TU Munich for 2
  semesters and Toronto in 2023.
- **Publications:** `publications.yaml` as today. Featured papers shown in full, the rest
  folded, plus a link to all publications on Google Scholar.
- **Latest from the blog:** one row with the three newest posts from the RSS feed (`BLOG_FEED_URL`,
  as today), plus "All posts on the blog ↗". Without the feed, only the link shows.
- **Contact:** as today, with "Check my fit for a job".
- **Removed:** the Toolbox section (the layers show the tools), the separate Research and
  teaching section (it is in the layers and Journey), and the Part I / Part II headings.
  `writing_intro` goes; the blog strip needs no intro.

## Data model (`site.yaml`)

- `intro.headline` and `headline_mark` get the new line; the fact row is kept.
- New `hero_steps`: the ticker lines.
- New `stack`: six layers, top to bottom, each with `id`, `name`, `title`,
  `built { where, text, link }` and `researched { where, voice, text, venue, url }`,
  plus optional `posts` (blog links, shown only when they have a `url`).
- `now`, `platform`, `research.tools` and `toolbox` are removed; their facts move into
  `stack`. `field_notes` becomes per-layer `posts`. `teaching` is folded into the
  matching `chapters` entries' notes.
- The `description` meta tag and the page title follow the new hero line.
- The link-preview card (`scripts/make-og.mjs`) gets new hand-broken lines; its two
  guards stay.
- README "Editing content" and the motion paragraph are rewritten for `stack` and GSAP.

## Validation

Playwright on Chrome, plus `npm run check`:

- Hero: the line and the underline on "PhD"; the six layer labels in order; the ticker
  lines present; both buttons go to the right place (in-page `#stack`, external
  match link in a new tab).
- Stack: six scenes in order. Each has a Built and a Researched half of equal width on
  wide screens, and each Researched half has a venue and a working link. The gauge
  marks the right layer after scrolling to each scene.
- Motion: after scrolling to the start of a scene a figure's step is faint, and at the
  end it is fully visible. With JavaScript disabled, every figure shows its final frame
  and no text is hidden.
- CSP: no console CSP violations; no inline `<script>`; no `style` attribute in the
  served HTML; the GSAP bundle is served from `/_astro/`.
- Content guards stay: no "case study", no sized numbers, no vendor names on the
  platform, no "WireGuard".
- Journey order, chapter headers and teaching notes; Publications featured and folded
  correctly; the blog strip shows three posts from the fixture feed, and only its link
  when the feed is down.
- Axe in light and dark; layout at 320/375/768/1280 with no horizontal scroll, and no
  pinned figure covering text on phones; OG card guards.

## Left to the builder

- Exact copy within the facts above.
- Figure drawings and timings.
- Pin lengths within the limit above.
- The gauge's styling.
- How the hero stack sits beside the polaroid.
- Whether flow dots stay CSS or move to GSAP.

