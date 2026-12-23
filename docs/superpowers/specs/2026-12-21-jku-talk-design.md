# JKU talk page: design

Date: 2026-12-21. Status: approved by the owner, 2026-12-21.

## Intent

The owner has a call with Prof. Rick Rabiser's group at the JKU/Dynatrace Co-Innovation Lab (LIT CPS Lab,
JKU Linz) about the post-doc position, ref. 151020-2026-002228. The call is an introduction, not a research
proposal. The owner presents over screen sharing and wants a web version of their intro deck (`Intro.pdf`,
9 slides) that is more immersive than the slides: animations that pull attention to the point being
discussed, a clear storyline, and an introduction that visibly correlates with the lab's current work.

The lab's Dynatrace work centres on stream-processing benchmarking (ShuffleBench, ICPE '24), fault-recovery
benchmarking (Vogel et al., DEBS '24), cloud performance variability (Henning et al., FSE Companion '25 and
the Black Friday preprint) and Kafka Streams configuration tuning (Chen et al., HotCloudPerf @ ICPE '26).
Except for one explicit callback (scene 4), the connection is made **subtly**: through shared vocabulary and
shared concerns, without naming their papers.

## Goals

- A presenter-paced page: each press of → (or a clicker) plays the next beat, like slide animations but
  smoother.
- Four threads run through the talk and are visible in every scene: **distributed systems** (red),
  **performance benchmarking** (blue), **cloud-native systems** (green), **GenAI / ML** (purple
  `#d2a8ff`). (Three threads until the owner's feedback of 2026-12-22.)
- Every number on screen comes from a source the owner can defend (their papers, blog drafts, deck).
- Works reliably on a live call: no network dependency after load, no step that can fail.

## Non-goals

- Not a research proposal ("what I would do"). The only forward-looking beat is 4.5.
- No scroll-driven self-guided version in this round (see "Calls I made").
- No changes to the homepage itself, beyond what the new page needs to share (tokens, map data, figures).

## Anti-goals (failure even if it technically works)

- Any invented number. The Daisytuner noise chart shows shapes only and is labelled "illustration, not
  measured data". The owner has no measured Daisytuner variance figures.
- Quotes put in Prof. Rabiser's mouth. Scene 4 paraphrases; no quote marks.
- Naming or criticising the lab's papers in any scene but the callback (scene 4) (PGVal's related work cites Vogel et al. [47] as
  "limited to process crashes"; the talk must not repeat that framing).
- Animation that distracts from the speaker: motion only where it points at the current topic.
- A page that leaks the application publicly through search: it must not be indexed.

## Constraints

- Lives in the homepage repo (`jawadtahir/homepage`, Astro 7, GSAP already a dependency, Playwright
  tests, Node 26, `PW_CHANNEL=chrome npm test`). Push to `main` deploys.
- Served at **`https://jawadtahir.de/jku`**. The homepage HTTPRoute serves only listed paths and 301s
  everything else to `blog.jawadtahir.de`, so `self-hosting/k8s/base/homepage/homepage.yaml` needs a
  `PathPrefix /jku` rule (IaC change, applied with `kubectl diff`/`apply -k k8s/overlays/current-lan`).
- `noindex` (the layout already supports it), not listed in `sitemap.xml`, not linked from the homepage.
- Presented on a 16:9 screen share (design for 1920×1080, must still work at 1280×720).
- Visual style: **dark observability** (chosen from three mockups): near-black radial background, faint dot
  grid, IBM Plex Mono for UI text, glowing highlight on the active element, dimmed inactive elements,
  particles flowing along arrows. Thread colours: blue `#58a6ff`, red `#ff7b72`, green `#3fb950`
  (the homepage's dark-theme palette).

## Approaches considered

1. **Web deck stepped by key presses** (chosen as the base). Full-screen scenes, one beat per key press.
   Deterministic timing, like slides.
2. **Scroll story** (the homepage's existing format). Good for readers on their own; on a live call a
   wheel overshoots and the shared stream stutters.
3. **Live interactive demos.** Most striking, but most work and a risk live.

The owner chose **a mix of all three**. As built: approach 1 is the base; approach 3 appears as scripted
"live" moments (buttons the presenter clicks, which also fire on →, so nothing can go wrong); approach 2
is deferred (see "Calls I made").

## Shell behaviour

- One page, a 16:9 stage centred on a dark background.
- Keys: → / Space / PageDown = next beat; ← / PageUp = previous beat; Home = start. Clickers send
  PageDown/PageUp.
- The URL hash tracks the position (`#4.5`), so a reload or a dropped call resumes at the same beat.
- Going back shows the previous beat's end state instantly (no reverse animation).
- Thread strip: four thin lines at the top of every scene after the title. A thread brightens and shows
  its label when the scene is about it; otherwise dim.
- Slide header (owner, 2026-12-22): under the thread strip, scenes 1–6 each show one small, muted
  line for the whole scene that names the context and the point (`header` in `jku.yaml`): 1 Professional
  journey: research, industry, academia · 2 At Daisytuner: optimizing ML workloads (2.1a–2.1b), then
  At Daisytuner: performance numbers you can trust (2.2 on; `headers` by beat, crossfading) · 3 PhD at
  TU Munich: how reliable are stream processors? · 4 An open problem: configuring stream processors ·
  5 DEBS Grand Challenge: benchmarking Distributed streaming solutions, fairly · 6 Now: building with GenAI, measured
  like a system. None on the title or the close.
- Small scene counter (e.g. `4 / 7`) in the corner.
- `prefers-reduced-motion`: beats still advance, but each shows its end state without motion.
- All fonts, figures and data bundled; nothing fetched after load.

## Scenes and beats

Order: 0 Title · 1 Journey · 2 Daisytuner · 3 PGVal · 4 Config 2.0 callback · 5 Challenger 2.0 · 6 AIRel ·
7 Close. (Earlier drafts numbered Config 2.0 as scene 5; the order below is the agreed one.)

Thread lighting per scene (owner, 2026-12-22): Journey stops as listed; Daisytuner = all four; PGVal =
distributed systems + benchmarking + cloud-native; Config 2.0 = distributed systems + GenAI / ML;
Challenger = distributed systems + benchmarking + cloud-native; AIRel = all four; Close = all four.

### 0 · Title (2 beats)
0.1 "Dr. Jawad Tahir" types in quickly (40 ms a letter, after 0.25 s) behind a blinking cursor that
moves with the letters; once the name is
typed, the subtitle "Researcher & Software Engineer" rises. 0.2 The four threads draw in one after another on
the same beat, each like a live metric line in its colour. On → to 1.1, each line flies up and shrinks
into its bar of the thread strip, and the labels fade in, so the audience learns what the colours mean.
The lines fly over an empty stage: the journey (map, card, slide header) fades in only once they land,
so no line crosses the map.

### 1 · Journey, latest first (7 beats)
A dotted world map (reuse `src/data/flight-map.json` and `src/lib/flight-map.ts`; its frame covers
Darmstadt, Munich, Toronto, New York and Lahore). A flight arc draws between stops. The map names the
city, so a card shows the organisation, the designation and 1–4 lines (owner, 2026-12-22).
1.1 **Daisytuner**, Distributed Systems Engineer: cloud and on-prem infrastructure for reliable
performance benchmarking; open-source LLMs deployed and tuned on local GPUs (all four threads).
1.2 **TU Munich**, Scientific Researcher: PhD in fault-tolerant stream processing and cloud-native
systems; taught Cloud Databases for five semesters; co-chair, ACM DEBS Grand Challenge, 2021–2026
(distributed systems + benchmarking + cloud-native). 1.3 Side trip **IBM T.J. Watson Research Center**,
Visiting Researcher: benchmarked Kubernetes schedulers to optimise gang scheduling of ML jobs (same
three), then back. 1.4 Side trip **University of Toronto**, Visiting Graduate Student: selected for
U of T's IVGS programme; TA, Distributed Systems; deployed pTA, a Kubernetes-based autograder, staff
workload cut by at least 75 % (the 75 % in green; pTA paper, DataEd @ SIGMOD '23, evaluated at TUM and U of T)
(distributed systems + benchmarking), then back. 1.5 **Munich, Pre-PhD**, Software Engineer, Intel:
MS Computer Science (TUM); PMIC of 5G modems, with two sub-bullets: developed a Python-to-hex transpiler; Intel Invention Discovery Award (distributed systems +
GenAI / ML). 1.6 **Lahore, early career**, Software Engineer, NETSOL: 4 years in industry; MS in Computer Science, LUMS;
BS in Computer Engineering, UET (no thread). 1.7 Whole route glows: "13 years · research, industry, academia" and
"9 papers at venues like VLDB, Middleware, DataEd and DEBS" (publications.yaml without the thesis);
all four threads. The "120th most cited" claim is **not** shown.

### 2 · Daisytuner (8 beats)
2.1a "A compiler that makes code faster": the loop nest as written types in. 2.1b The compiler's
rewrite (tiled, vectorised) types in beside it, and the original dims; both stay in view. 2.2 "Did the
transformation help?": the pipeline Code → GitHub Actions → message queue → build pool → object store →
benchmark pool → statistical analysis (the deck's slide 8 pipeline) draws in. Each box has its label on
top and a lane along its bottom, joined by the wire; what travels rides the lane, so it shows inside every
box and never covers a label. The queue holds cards (two waiting at its front) and each pool is three
machines. Then one blue commit tells the story (about 9 s): it rides to GitHub Actions and turns into a
job card; the card steps up into the queue's free slot while the two cards ahead leave; it steps into a
build machine while the other two build other commits; a package drops out, rests in the object store
and steps into the benchmark pool, whose three machines run it; twelve runs drop out and stack up as a
small histogram in the analysis box, where they stay for the rest of 2.2. After the story, a flow of
three grey commits keeps the pipeline busy (stepping into a machine in each pool); from 2.3 on it is
faint (35 %) and slower. Back, jumps and reloads show only the flow and the histogram.
2.3 Same code, many runs: the histogram's runs fall from the analysis box into the chart (bending around the
toggles) and land along its axis, where the curves rise: a wide spread; "Which is better? Can't tell."; "old" and "new" name their curves from here on and ride on the peaks as they narrow. 2.4–2.6 **Live**: three toggles, *whole GPU*, *clocks locked*,
*boost off*; each click (or →) narrows the spread. Label: "illustration, not measured data". 2.7 Old and new
clearly apart; statistical analysis → "regression alert you can trust".

### 3 · PGVal, VLDB '25 (8 beats)
Source: Tahir, Mayer, Doblander, Jacobsen, PVLDB 18(3) 585–598.
3.1 "Do stream processors keep their promises?" At-least-once, exactly-once; correct output ≠ every event
processed exactly once. 3.2 Architecture builds box by box (reuse/extend `figures/DataPgval.astro`): data
generator → source → **Kafka Streams** (Storm, Flink ghosted) → sink, each box with its label on top and a
lane along its bottom that the events ride (they never cross a label); source and sink are stacks of
three (several nodes). Oracle, PG validation and performance calculator each read both source and sink:
one bus runs under the row from the source to the sink, dashed in the checks' green (a read, not a data
path), with a dot where each check taps it. Each output carries its input IDs. The fault injector fades
in last, with its wire, after the events start flowing. 3.3 "Measuring it right": benchmark separated
from the system under test; each instance on a dedicated node; every experiment ≥ 3 runs; latency from one
broker's clock; reproducible on AWS or OpenNebula (Terraform + Ansible, in the repo's `Infra/`). 3.4 "First, a run without faults":
the timeline and a flat throughput line, marked "schematic", with no failure phase (owner, 2026-12-23: a flat line
through a failure band was misleading); the band, the phase names, T2 and T3 arrive with the first fault on 3.5a. Phase
lengths are **not** shown (the paper says 90 s in §3.2.4 and 30 s in §4.1.2). 3.5 **Live**: three buttons
inject into one Kafka Streams instance. *Crash* and *delay > timeout*: tasks move to healthy nodes,
throughput 3–7 % lower, failure cost 2–4 s. *Delay < timeout*: the slow node keeps its tasks, latency up to 11×,
failure cost 27–29 s (the latency is on the card only; the chart draws throughput alone). Curves are
shaped after the paper's Figures 8–9, not exact data. 3.6–3.8 build **one screen** under one heading,
"Key Takeaways"; nothing leaves. 3.6 Reliability (left): single stream 100 %; with a join, late
events are dropped and faults can halve it; 2× producers −50 % (the −50 % in red); best when parallelism = partitions. 3.7
Failure cost, worst fault (right, Table 4): Kafka Streams 29 s, Flink 81 s, Storm 440 s. 3.8 Cards along
the bottom, each a link that opens in a new tab (the Apache bug report, the paper's PDF, the repo): STORM-4000 (late tuples → serialization exception); VLDB vol. 18, artifacts available;
github.com/jawadtahir/DSPF-BM.

### 4 · Config 2.0 callback (5 beats)
Paraphrased, no quote marks. One map of the configuration space (brighter = higher throughput, "illustration, not
measured data") carries all five beats (owner, 2026-12-23; details in `2026-12-23-jku-config-landscape-design.md`).
4.1 Last year, after my talk, you asked me which problems in stream processing frameworks are still open; the map is
dark. 4.2 My answer: configuration: five sliders move a probe that lights the map; then the workload changes and the
peak moves away from it. 4.3 You told me your students were already working on it; the first samples land. 4.4 Their
paper, named (Chen, Henning, Matteussi, Rabiser, HotCloudPerf @ ICPE '26, 9 parameters), plays on the map: 30 Latin
Hypercube samples, 18 stopped early; simulated annealing reaches the best point, up to +23 % throughput over default;
hill climbing is only "fine-tuning", as the paper found no noticeable gain from it. Presenter line: great to see it
published. 4.5 Config 2.0, Middleware Doctoral Symposium '21: tune not only for speed but to cut the cost of
failures. A crash spreads a second layer, failure cost, over the map; an RL agent (observe → configure → reward)
walks to a point good on both; the trade-off shown is the snapshot interval (short recovery vs fewer writes).
Presenter lines: your paper says fault tolerance matters too, and that those experiments are hard, that is where my
work comes in; maybe an avenue we could explore together.

### 5 · Challenger 2.0 (13 beats)
Source: Tahir, Baili, Svaral et al., DEBS '24. 5.1 ACM DEBS Grand Challenge: teams worldwide build stream
solutions; Challenger benchmarks them: a dotted map of the whole world (`src/data/world-map.json`), Challenger
a pulsing pin on Munich, twelve teams on every inhabited continent, their arcs carrying packets to it (owner,
2026-12-23). The team dots illustrate "worldwide"; they are not real teams, so no place is named. 5.2a–5.4 are one figure (owner, 2026-12-23; details in
`2026-12-23-jku-challenger-pains-design.md`): Challenger is the frame around its API, its storage and our
infrastructure; participants stand outside. 5.2a "Challenger": we create one VM per team, each
team's solution moves into its VM and is set up by hand (ssh, install, deploy tick off). 5.2b on its own press,
one benchmark run plays the paper's call sequence (Fig. 2) between a VM and the API: create, start, next-batch ⇄
batch and result three times, end; each result goes on to storage as a row. Then one part breaks per press, the
others dimmed, each leaving a red tag (paper, §4): 5.2c six of ten developers bounce off gRPC; 5.2d this year's
record has a field the table lacks and migrations pile up; 5.2e five VMs fill the "fixed resources" (the paper's
example is 50 GB), the next is turned away ("VMs cap the number of participants"), and the setup starts over by
hand, one VM stalling; 5.2f fault tolerance is an empty socket, "never tested". (The paper's VMs were all alike,
for fairness, so "uneven hardware" is not a pain.) "Challenger 2.0" fixes one part per press
(owner, 2026-12-23), each red tag turning green while the parts not fixed yet stay old and red: 5.3a REST lets all
ten in; 5.3b MongoDB takes the new field; 5.3c the job YAML deploys containers on Kubernetes and the waiting teams
get in; the cluster is full, so a solution that finished its benchmark is removed and the next participant takes its
place. 5.4 Chaos Mesh fills the socket ("fault tolerance, tested") and strikes a running container. 5.5 Finish time, VM vs container, 1/2/4/8 cores:
68→49, 47→31, 32→27, 26→24 s (deck slide 6). 5.6 Better resource utilisation; more participants
(no URL). 5.5 and 5.6 build one screen under one heading, "Containers finish faster"
(with "finish time, lower is better" under the legend): the chart grows on 5.5, and on 5.6 the two outcomes rise in one row under it.

### 6 · AIRel (5 beats)
One agent's work, start to end (owner, 2026-12-23), under the header "Building with GenAI and RAG": where the
owner is heading (GenAI is a Dynatrace research area). 6.1 **"A job-hunting agent"**, one press: "[A]m [I] [Rel]evant?"
is asked alone, holds for about a second, and its bracketed letters fold into "AIRel · on my own Kubernetes cluster",
the label of the frame that draws (all that is left of the cluster slide; no site list). Inside it the **profile** is
built: CV, papers and code repos fly in as uploads and break into chunks (Qdrant). It stands alone, large; jumps and
reloads show it finished, without the question. 6.2 The profile moves over, a job posting drops in, and each
requirement crosses over, pulls its evidence (hybrid search → rerank → LLM) and turns met, partial or not met. Stream
processing and benchmarking are met; the others stay generic, so the slide points at no gap in a real application.
6.3 A **cloud LLM** (outside the frame; its wire is level) writes the CV and cover letter (two sheets): each line cites
its source, and the one without is struck; the owner's GPU stands by in the cluster. 6.4 **Failover**, its own press:
the cloud LLM is out, the wire swings to the GPU (Ollama), which writes the last line. Then a one-line button under
the cloud LLM: "Try my match page →" (airel.jawadtahir.de/p/jawad/match). 6.5 Zoom into that GPU, its **benchmark** as a race (from the draft "Every Megabyte
Counts"; say "the GPU behind AIRel's local tier"; the workload was summarising 68 code files): 1 to 4 requests at
once start together and finish in proportion to their real times, 17.6 → 15.4 → 14.9 → 14.0 min (−21 %), while the
median wait per file grows 11 → 18 → 25 → 31 s; run order 1-2-3-4-4-3-2-1 (drift hits every setting equally), two
runs per setting, ≤ 43 s apart. Last, a matching button to the post, bottom right: "Read more on the blog →". Both links open in a new tab; the slides
themselves stay static.

### 7 · Close (1 beat)
7.1 The four threads join into one line: distributed systems · performance benchmarking ·
cloud-native systems · GenAI / ML. On the forward step from 6.5 this mirrors the 0→1 fly-up: the
strip's labels fade, each bar flies down (0.1 s apart, 1.2 s) onto the flat start of its join
line (the first 100 units of x); as it lands the line takes over in the same frame, already drawn
as far as the bar reached (hidden until then, so no cap dots show), the bar goes, and the line
extends from there into the merge (1.4 s), never redrawing from the left; the strip is then hidden and only after that goes back to the stylesheet (which hides
it on this scene), so no bar flashes back at the top. The joined line never wraps (1.6 units). In the same beat, once the joined line has risen,
"Thank you." fades in with its QR codes, in this order: homepage
(jawadtahir.de), Google Scholar (user 7bbJS58AAAAJ), GitHub (github.com/jawadtahir). No Instagram.

## Left to the builder

- Component structure, GSAP timeline design, SVG drawing details, exact easing and durations.
- Whether to extend the existing homepage figures or draw new stage-sized ones.
- Data file layout (e.g. `src/data/jku.yaml` for all on-screen text and numbers, so content can be
  corrected without touching code).
- Tests following the repo's Playwright conventions: keyboard stepping, hash resume, reduced motion,
  `noindex` present, page absent from the sitemap, axe checks, every scene reachable.

## Calls I made (owner may override)

- **Path, not subdomain:** `/jku` needs one route line; a subdomain needs a hostname route as well.
- **No scroll mode in this round:** the call is presenter-driven; a readable self-guided version can come
  later if the owner wants to send the link afterwards.
- **No contact e-mails on the title scene:** the page is public; the homepage link covers contact.
- **Live buttons are ordinary beats.** Each button press is its own beat, and → presses the next button
  in order, so the presenter never has to aim the mouse. Scene 2's toggles are beats 2.4–2.6; scene 3's
  faults become 3.5a *crash*, 3.5b *delay > timeout*, 3.5c *delay < timeout* (hash `#3.5b`). Clicking a
  button jumps to its beat; back and reload restore that beat's end state (all earlier buttons pressed,
  later ones not).
- **Presenter lines are speaker-only and not shown on screen.** There is no notes window: the owner is
  presenting their own work, and a synced second window adds scope. The lines stay in this document for
  rehearsal.
- **Phase lengths and exact PGVal curves are omitted or stylised**, labelled as following the paper's
  figures.

## Schedule and delivery (owner's answers, 2026-12-21)

- **The call is 1–2 days away.** Build in talk order so a partial page is always usable:
  1. shell (stage, keys, hash, thread strip) + Title;
  2. Journey; 3. Daisytuner; 4. PGVal;
  5. Config 2.0 callback; 6. Challenger; 7. AIRel; 8. Close.
  Items 1–4 are the must-haves. If time runs short, simplify before cutting: Journey's camera side trips
  become plain arcs; AIRel drops its benchmark or the whole scene; the slide deck covers anything not built.
- **Review happens live on `main`:** each finished scene is pushed to `main` (which deploys), and the
  `/jku` route is added to self-hosting early so the owner reviews on the real URL. Applying the route to
  the cluster is still confirmed with the owner at that step.

## Open before the call (owner)

- Confirm the PGVal phase length (90 s vs 30 s) in case it comes up.
- Keep the Google Slides deck as a backup if the page fails during the call.
- Prepare one sentence on how PGVal relates to Vogel et al. (complementary: adds network faults and
  processing-guarantee validation), in case they raise it.
