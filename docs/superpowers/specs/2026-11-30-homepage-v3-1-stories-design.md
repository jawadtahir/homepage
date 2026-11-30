# Homepage v3.1: two visual stories per layer, told one beat at a time

Date: 2026-11-30. Revises `2026-11-30-homepage-v3-stack-story-design.md` (PR #1, branch
`v3-stack-story`). This document replaces v3's layer scenes, motion technique and hero ticker.
Everything else in v3 stays: the hero line, the six layers, Journey, Publications, the blog
strip, Contact, the visual language, and the claim rules.
Mockups: `/home/foobar/blog/.superpowers/brainstorm/1118415-1796063615/content/`
(`v3-1-layout.html` for the hero, `product-story-v3.html`, `ai-data-v2.html`).

## Why

Jawad reviewed v3 live. The direction is right, but four things fall short:

- **Two animations at once.** The Built and Researched halves animate side by side, so the eye
  cannot follow both.
- **The hero ticker misleads.** Its lines follow the AIRel request's steps, not the layer that
  is lit. The rows also cannot be clicked.
- **Inventories, not stories.** Each layer lists features instead of telling something you can
  watch happen.
- **Footnotes are weak.** "A visual story is much better than a few lines of text."

## Goals

- Each layer tells **two visual stories, one after the other**. Each story stands alone: a
  title, an intro under it, a figure, and a numbered list of short **beats**.
- **One beat = one change in the figure.** When a beat becomes current, its change plays as
  one complete transition, and the place where it happens is outlined in red. Scrolling back
  reverses it.
- Figures show **places with something travelling between them**: a commit, a request, events,
  a crash. They are not lists of boxes. Moving tokens travel **only along connecting lines**,
  never across boxes.
- The hero's ticker always describes the **lit layer**, and every hero row links to its layer.
- **Generic terms** in figures and beats (see Constraints).
- **All figure text inside its box**, checked by a test.

## Non-goals

- No change to the hero line, the facts, the polaroid, Journey, Publications, the blog strip,
  Contact, the legal pages or the deploy pipeline.
- No change to AIRel. Every story describes what exists, or, for the platform, the target
  design already shown in v3.

## Anti-goals

- Two figures animating at the same time anywhere in the stack.
- A figure frozen half-way between beats: tokens stuck mid-line, boxes half faded.
- Tokens or event dots travelling over boxes, or arriving where no line leads (the v3 sink had
  no incoming line).
- Text spilling out of its box or over another element.
- Claims beyond the CV, `site.yaml` or the code: no sizes, no plural GPUs, no vendor names for
  the clouds. Ask Jawad before any new oversell.
- Endless motion with no pause. A story's motion plays once per beat. Only the hero loops, and
  it keeps its Pause button (WCAG 2.2.2).

## Constraints

- Everything in v3's Constraints still holds: CSP (`script-src 'self'; style-src 'self'`, no
  inline script or style), the final frame is drawn first, figures move for every visitor
  including reduced motion, `linkAttrs` for external links, and WCAG 2.1 AA.
- **Generic terms** (Jawad, 2026-11-30): in figures and beats, components are named by what
  they are.
  - Use: vector database, keyword search, reranker, LLM, cloud model A/B, open model, model
    server, event log, stream processor, worker, queue, message broker, CI runner, registry,
    edge proxy, control plane, cloud A/B/C.
  - Don't use: Qdrant, BM25 (beats may say "keyword search"), Redis, Kafka, Flink, Storm, Envoy,
    WireGuard, Ollama, vLLM, Gemini, Qwen.
  - Names that stay: Jawad's own projects (AIRel, PGVal, pTA, Challenger), the places he
    worked or studied (TU Munich, Daisytuner, IBM), venues (VLDB, DEBS, Middleware, DataEd),
    and **GitHub** and **Kubernetes**, which Jawad named as entities for the Product story.
  - The body text of `site.yaml` outside the stories (Journey, Publications) is unchanged.

## Approaches

| | Approach | Trade-off |
|---|---|---|
| A | Keep v3's scrubbed pins and light beats by progress | Least rework; keeps in-between frames and the pin problems (deep links, resizing, late fonts) |
| **B** | **Sticky figure; beats scroll past; each beat that reaches the middle plays its transition** | **Rewrites the motion layer; motion is not tied frame by frame to the scroll; removes pinning** |
| C | A Play/Next stepper, or autoplay on view | Full control, but not scroll-driven, and every autoplay needs its own pause |

**Jawad picked B.** It is the classic scrollytelling layout and matches "one beat = one
transition". People read at their own pace, there are no half-states, and without pins, deep
links and resizing need no special handling.

## Decisions made with Jawad

| Topic | Decision |
|---|---|
| Stories per layer | Two visual stories, stacked; no footnotes |
| Layout of a story | Intro paragraph under the story title (not a beat); figure beside the beats |
| Beats | Each beat maps to exactly one transition in the figure |
| Motion | B: sticky figure, beats scroll, the current beat triggers its transition |
| Hero | One ticker line per layer, matching the lit row; rows link to their layers |
| Product story 1 | Three entities, **my machine → GitHub → Kubernetes cluster**, with **my own CI runner** (and registry) inside the cluster |
| AI story 1 | A full RAG pipeline: hybrid search (meaning + keyword), fused ranking, reranker with cutoff and gaps, LLM drafts, grounding |
| Data story 1 | Distributed stream processor on several workers; PGVal crashes one; throughput stays down until it restarts, then climbs; in vs out compared |
| pTA example fault | Stopping a node |
| Platform wording | The target design in the present tense, as in v3 |
| Terms | Generic (see Constraints) |
| Text | Must stay inside its box |

## The hero

As v3, with two changes:

- **Ticker:** one line per layer, shown while that layer is lit. One more line shows on the way
  back up. Copy (builder may tighten it, keeping the meaning):

  | Lit layer | Line |
  |---|---|
  | Product | → AIRel takes your job ad |
  | AI | → hybrid search finds the evidence; an LLM drafts |
  | Data | → a worker takes the job off the queue |
  | Platform | → Kubernetes runs it, on-prem and in the cloud |
  | Network | → across one encrypted network |
  | Hardware | → the model answers, in the cloud or on my GPU |
  | (way back up) | ← a grounded CV comes back |

  `site.yaml`: `hero_steps` goes. Each layer gets `ticker`, and `intro.return_step` holds the
  last line. The "cloud or on my GPU" wording stays required.
- **Rows are links** (`<a href="#layer-…">`), each named after its layer, e.g. "Product:
  AIRel, shipped". The diagram is no longer one `role="img"`, because a link inside an image is
  unreachable. It becomes a labelled list of links ("The stack, top to bottom"). The dot and the
  ticker are `aria-hidden`, since their meaning is already in the rows and the layer scenes.
  *(Builder's-check call.)*

## A layer

```
LAYER 6 · PRODUCT                                   (the gauge marks this layer)
Story 1 · built        AIRel: every commit, tested, built and live
  intro paragraph
  ┌ figure (sticky) ─────────┐   1 beat   ← current: red rule, dark text
  │ places, lines, a token   │   2 beat
  └──────────────────────────┘   3 beat …
  link (e.g. "Try AIRel ↗" or the paper)
Story 2 · researched   pTA: grading code by breaking it
  intro · figure · beats · link
```

- **Kind label:** "built" or "researched", in the mono label style, before the story title.
  It keeps the PhD visible.
- **Wide screens:** figure left (about 55%), beats right. The figure is `position: sticky`,
  vertically centred while its beats scroll past. Beats are spaced so one is in the middle at
  a time (builder picks the spacing; roughly 40–60vh between beats).
- **Phones (≤ 720px):** the figure is sticky at the top, under the gauge strip, at most about
  45vh tall. The beats scroll beneath it. If the screen is too short for that (landscape
  phone), the figure scrolls normally and the beats still trigger.
- Scenes get `scroll-margin-top` so a gauge or hero link never hides a label under the phone
  gauge strip.
- The gauge, the layer labels and the section heading stay as in v3.

## The twelve stories

Beats are the copy's backbone; the builder may tighten wording but keeps one change per beat
and these facts. Figures use generic terms. Facts come from `site.yaml`, the CV, and AIRel's
code (`AIRel/backend/src/airel/retrieval/search.py`, `providers/llm.py`, `sweeper.py`,
`.github/workflows/deploy.yml`) and `self-hosting` for the platform.

### Product: story 1, built: "AIRel: every commit, tested, built and live"
Intro: AIRel turns a job ad into a CV and cover letter where every line is traced to a source.
It is live, and here is how a change reaches it.
Places: my machine (a laptop); GitHub (repo, workflow); Kubernetes cluster containing **CI runner
(mine)**, **registry**, and the app (api · worker · web). Token: the commit, then an image.

1. I commit on my machine; the tests run before anything leaves it. *(laptop: "✓ tests")*
2. A push to GitHub queues the pipeline. *(commit travels to GitHub; "workflow queued")*
3. GitHub hands the job to my own runner inside the cluster, which runs the whole suite again. *(commit travels down to the runner; "✓ tests")*
4. It builds the images into the cluster's own registry, tagged with date and commit. *(image travels runner → registry; "tag yyyymmdd-sha")*
5. The new version rolls out; a failing test would have stopped it a step earlier. *(old app fades, new appears)*
6. Live, minutes later. *(● live · airel.jawadtahir.de)*

Link: "Try AIRel ↗". Facts: the pre-push hook runs the suite. The deploy workflow runs on an
in-cluster runner, builds images tagged `yyyymmdd-sha7`, pushes them to the in-cluster
registry, commits the tag and applies it. A staging branch deploys the same way.

### Product: story 2, researched: "pTA: grading code by breaking it"
Intro: In lab courses at TU Munich, I built pTA, a programmable teaching assistant that checks
not only whether students' code works, but whether it keeps working when things fail.
Places: student → pTA → the submission running on a small test cluster → grade.
1. A student submits their distributed system.
2. pTA deploys it and runs the tests.
3. pTA injects a fault, for example by stopping a node.
4. It checks whether the submission still gives correct answers.
5. The student gets a grade and feedback on fault tolerance.
Link: DataEd '23 paper. Jawad confirmed "stopping a node" as the example fault.

### AI: story 1, built: "A RAG pipeline: evidence first, then words"
Intro: as in the mockup.
Places: job ad → search by meaning (vector database) and search by keyword → fuse the rankings
→ reranker → LLM drafts → grounding.
1. The job ad is split into requirements.
2. Each is searched two ways: by meaning, in a vector database, and by keyword.
3. The two rankings are fused into one list of candidates.
4. A reranker scores them; weak matches are cut, and a requirement with no evidence is flagged as a gap instead of being invented.
5. An LLM drafts each role's bullets from the evidence that survived.
6. Grounding checks every name, tool and number against its source, and drops what it cannot find.

Facts (search.py): dense and BM25 searches per requirement, fused by RRF into candidates,
reranked, cut at a minimum score, with gaps. Without the reranker the fused order is kept;
don't mention the degraded modes.

### AI: story 2, built: "When a model goes down, the answer still comes back"
Places: AIRel; cloud model A; cloud model B; open model on my GPU.
1. Each request goes to the first cloud model.
2. It fails: a timeout, a server error or a rate limit.
3. AIRel switches to the next tier, here the open model on my GPU, and the request completes.
4. The failed tier is skipped for a cooldown, so later requests don't wait on it.
5. After the cooldown it is tried again.

Intro says only real outages trigger the switch, not a bad answer (`call_with_fallback`).

### Data: story 1, researched: "Do stream processors keep their promises?"
As the mockup: generator → event log → stream processor on three workers → sink (every link a
line, every token on a line), a throughput chart, and PGVal.
1. Events flow from a generator, through an event log, into a stream processor spread over several workers, and on to a sink.
2. The processor promises a guarantee, for example exactly-once.
3. PGVal crashes one of the workers, and throughput drops and stays low while it is down. *(its lines go quiet; ✕; the chart draws the drop and a low plateau)*
4. The worker restarts and rejoins, and throughput climbs back. *(✕ clears, its lines flow again; the chart climbs)*
5. PGVal compares every event that went in with what came out.
6. Was the promise kept, and what did the failure cost? Three widely used stream processors went through this.

Link: VLDB '25. Jawad confirmed the crash and exactly-once as the example. Throughput stays
down while the worker is crashed and climbs once it restarts and rejoins: draw it that way,
not as a quick dip.

### Data: story 2, built: "Work that survives a crash"
Places: AIRel API → queue → workers A and B → replicated stores.
1. An upload or a job lands on the queue.
2. Worker A takes it.
3. Worker A dies mid-task.
4. The task goes back on the queue. *(token travels back along the line)*
5. Worker B finishes it; tasks are safe to run twice.
6. The result is stored, replicated across the cluster.

### Platform: story 1, built: "A cloud goes down; the cluster stays up"
The target design, without sizes or vendor names. Places: internet → control plane on cloud
A, B, C → secure network → workers on-prem (with the GPU) and in the cloud; replicated storage.
1. Requests come in through any of three clouds.
2. They cross one secure network to the workers, on-prem and in the cloud.
3. Storage is replicated across nodes.
4. Cloud B goes down.
5. Traffic keeps flowing through A and C; nothing is lost.
6. B comes back and rejoins.

Present tense, as in v3 (Jawad, 2026-11-30).

### Platform: story 2, researched: "Challenger: every team's system, on one shared cluster"
Places: teams → Challenger → shared Kubernetes → benchmark data stream → results.
1. Teams submit their solutions to the DEBS Grand Challenge.
2. Challenger deploys each one automatically on shared, multi-tenant Kubernetes.
3. It streams the benchmark data to every solution.
4. It measures each one and publishes the results.
5. Sharing the cluster raised resource efficiency by 50%.

Intro: co-chair of the challenge since 2021. Link: Challenger 2.0 (ACM DEBS).

### Network: story 1, researched: "What a network fault does to a message broker"
Places: producers → message broker (three brokers) → consumers; a throughput chart.
1. Producers send messages through a message broker to consumers.
2. A network fault is injected between the brokers.
3. The chart shows how throughput reacts.
4. The fault clears, and the measurements show how the broker recovers.

Link: Benchmarking Apache Kafka under Network Faults (Middleware). Don't describe the fault
types or results beyond the paper's title.

### Network: story 2, built: "One encrypted network, cloud and on-prem"
Places: internet → edge proxy (TLS) on a cloud node → encrypted network → app on an on-prem
worker.
1. A visitor's request reaches the edge proxy, which terminates TLS.
2. It travels over one encrypted private network to an on-prem worker.
3. The app answers.
4. The response goes back the same way; every node, cloud or on-prem, is on this one network.

### Hardware: story 1, built: "Open models on a GPU I run"
Places: AIRel → model server on the on-prem GPU worker (GPU memory holding the model) → tokens
back; a benchmark pipeline.
1. AIRel sends a request to the model server.
2. The open model is loaded into GPU memory.
3. Tokens stream back.
4. A pipeline benchmarks each model I deploy and tune.

Intro mentions Daisytuner: deployed a model server on on-prem Kubernetes for local LLM
inference, with pipelines that run and benchmark ML workloads.

### Hardware: story 2, researched: "Where should each ML job run?"
Places: ML jobs → scheduler → nodes (one GPU node).
1. ML jobs arrive with different needs.
2. The Kubernetes scheduler decides where each one runs.
3. Each job is placed on a node that fits it.

Intro: visiting researcher at IBM T.J. Watson, 2024, on Kubernetes scheduling for ML.
Say "2024" once.

## Figures

- One Astro component per story (`src/components/figures/<Layer><Story>.astro`, e.g.
  `ProductShip`, `ProductPta`, `AiRag`, `AiFailover`, …), listed in `figures/index.ts` by
  layer and story index. Framed by `Figure.astro`, which keeps the accessible name and caption.
- **Final frame first:** markup and CSS draw the last beat's state. The script sets the start
  state, so without JavaScript visitors see complete figures and every beat as plain text.
- **Markup contract** (replaces v3's):
  - `data-beat="n"` on an element: it appears or changes at beat n.
  - `class="transient" data-beat="n" data-until="m"`: shown only for beats n…m−1.
  - `class="interrupted" data-beat="n" data-until="m"`: hidden only for beats n…m−1.
  - `data-focus="n"` on a box: outlined in red while beat n is current.
  - **Tokens:** `<g class="token" data-path="#id" data-beat="n">`. The token travels along the
    `<path id>` connector during beat n's transition (GSAP MotionPathPlugin), and ends at the
    path's end.
  - **Nodes:** every box and its labels are one `<g class="node">` whose first `<rect>` is its
    bounds. Every `<text>` inside a node must lie inside that rect (tested).
- **Continuous flows** (the Data events and throughput) play while their beat is current and
  stop afterwards; nothing in a story loops forever.

## Motion (technique B)

- `src/scripts/motion.ts` is rewritten. GSAP, ScrollTrigger and MotionPathPlugin (all in `gsap`,
  bundled to `/_astro/`).
- Per story: a paused timeline with one label per beat (`beat-1` … `beat-N`), built from the
  markup contract.
- Per beat: a ScrollTrigger on the beat's `<li>` (`start: "top 55%"`, `end: "bottom 55%"`).
  When it becomes active, the timeline plays to `beat-n` (forward or back, about 0.6–1.2s) and
  the beat gets `.is-current`. Below the first beat, the story rests at its start. Above the
  last, it rests at its final frame.
- No pinning: the figure is CSS-sticky. A deep link or gauge click scrolls to the layer's top,
  and the stories there jump straight to the state that matches the scroll position (no
  animation on the jump).
- The gauge marks the layer whose top has passed the middle of the screen.
- **Hero:** as v3 (time loop, pauses off screen, Pause/Play button), with the per-layer ticker.
- Test hooks: each story carries `data-beat-current` (0…N); the hero keeps `data-playing`.

## Data model (`site.yaml`)

```yaml
stack:
  - id: product
    name: Product
    short: AIRel, shipped
    ticker: → AIRel takes your job ad
    title: …                      # layer title (optional; may be dropped)
    stories:
      - kind: built               # built | researched
        title: "AIRel: every commit, tested, built and live"
        intro: …
        beats: [ …, … ]           # one per transition, in order
        link: { label: Try AIRel, url: https://airel.jawadtahir.de/ }
      - kind: researched
        title: "pTA: grading code by breaking it"
        intro: …
        beats: [ … ]
        venue: ACM DataEd '23
        link: { label: "pTA: A Programmable Teaching Assistant for Lab Courses", url: https://doi.org/10.1145/3596673.3596975 }
```

The figure's beat count must equal `beats.length` (tested). `built`, `researched`, `live` and
`posts` from v3 go away. `hero_steps` goes (see The hero).

## Validation

Playwright on Chrome, plus `npm run check`. Keep v3's site-wide tests (CSP with the real policy,
axe in light and dark, layout widths, links, OG card, no inline script or style). Replace the
stack and motion tests with:

- **Structure:** six layers in order, each with exactly two stories. Each story has a kind
  label, title, intro, figure (accessible name, caption) and beats. The figure's highest
  `data-beat` equals the number of beats.
- **One change per beat:** scrolling a beat to the middle sets `data-beat-current` to n, and
  exactly one beat is `.is-current`. The elements with `data-beat="n"` are visible after it
  and not before. Scrolling back to beat n−1 hides them again.
- **One animation at a time:** while a beat transition runs, no other story's timeline is
  active.
- **Tokens on lines:** at the end of each beat, every token sits at its path's end point. At
  sampled times mid-transition, it lies on its path (within 2px).
- **Text inside boxes:** every `<text>` in a `.node` lies inside the node's rect, at 320, 375,
  768 and 1280. No text in a figure overlaps another node's rect.
- **Without JavaScript:** every figure shows its final frame (transients hidden, interrupted
  shown) and every beat is readable.
- **Sticky figure:** at 1280×800 and 375×800, while the beats scroll, the figure stays in view
  and does not cover the current beat. At 740×360 the figure is not sticky and no beat is
  covered.
- **Hero:** with a layer lit, the ticker's current line equals that layer's `ticker`. Clicking a
  hero row scrolls to `#layer-…`. Pause and play still work.
- **Deep links:** `/#layer-platform` at 1920×1080 and 375×800 shows the layer, the gauge marks
  it, and its stories show the state that matches the scroll position.
- **Terms:** the stack's figures and beats contain none of the banned product names (list in
  Constraints). Plus v3's claim guards (no sizes, no "GPU workers", no "WireGuard", no "case
  study").
- Bundle stays under 150 KB of JS.

## Left to the builder

- Exact copy within the beats and facts above.
- Drawings, timings and beat spacing.
- Whether the layer keeps a one-line title above its two stories.

## Open questions for Jawad

None. The three were answered on 2026-11-30 and are folded in above.
