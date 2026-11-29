# Homepage redesign: "Field report", AI-first

Date: 2026-11-29 · Status: draft for approval · Site: `about.jawadtahir.de` (later `jawadtahir.de`)

Mockups from the design conversation (visual direction, AI-first page, hero hooks, journey):
`/home/foobar/blog/.superpowers/brainstorm/73418-1795980135/content/` — `visual-direction.html` (option A),
`story-v2.html`, `hero-hook-v3.html` (hook 3 and the journey chapters).

## 1. Intent

The current page reads like a generic portfolio template: hero, four stat tiles, about, timeline, cards, list,
contact, all given equal weight and coloured in the usual dark-navy-amber-mint. It repeats itself (the lead, the
About section and the stats all say the same thing), shows none of the actual work, has no education section,
and leads with streaming research that is now two years old.

The redesign should:

- **introduce Jawad as a person first**, with a hook that makes a visitor want to keep scrolling, before any
  technical content;
- **tell one story**, AI-first: today's work is AI, RAG, LLMs and hybrid local/cloud Kubernetes
  infrastructure. The streaming and fault-tolerance research is presented as the *roots* of that work (the habit
  of checking whether a system really keeps its promises), not as the headline;
- **add education**, woven into the career story rather than as a separate list;
- look **distinctive and deliberate**, following current good practice for the web (fast, accessible, private,
  light and dark).

**Audience: industry hiring managers.** The key action for them is AIRel's "Check my fit for your job"
(`links.match`), which is something no other portfolio offers.

## 2. Goals, non-goals, anti-goals

**Goals**
- A personal introduction and hook in the first screen; the work follows.
- Recent AI and infrastructure work gets the most space and comes first.
- Education is present and accurate.
- A visual identity that doesn't look templated: the "Field report" direction (§5).
- Light and dark modes, both WCAG 2.1 AA.
- A proper 1200×630 link-preview card.
- A compact toolbox that hiring managers can scan quickly.

**Non-goals**
- No CMS, no JS framework, no client-side rendering, no analytics.
- No manual light/dark toggle; the page follows the visitor's system setting.
- No certifications section.
- No German version.
- No changes to the blog, AIRel or the deploy pipeline.

**Anti-goals (a failure even if it technically works)**
- Template patterns: stat-tile grids, tag clouds, glassmorphism, gradient blobs, uniform card grids.
- Technical diagrams or jargon before the personal introduction.
- **Any invented fact, number or result.** All facts come from the sources in §3. Diagrams that show an example
  (for instance a line being dropped) are labelled "illustration".
- Loading anything from another server. The privacy policy promises that no fonts, scripts or images come from
  other servers.
- Motion that runs for visitors who have asked for reduced motion.

## 3. Constraints

- **Facts come from the CV "Jawad Tahir v3.2.1.pdf"** (the user confirmed it is correct where it disagrees with
  LinkedIn or the current site): PhD 09/2020–11/2025; M.S. TUM 10/2017–02/2020; M.S. LUMS 09/2013–06/2016;
  B.Sc. UET 09/2009–08/2013; researcher at TUM 09/2020–03/2026; IBM 03–06/2024; Intel 01/2018–12/2019; NETSOL
  06/2013–03/2017; Daisytuner (Distributed Systems Engineer) 08/2026–11/2026; DEBS Grand Challenge
  co-chair since 2021 (LinkedIn lists 2021, 2022 and 2024–2026; the page says "since 2021", the user's choice). Toronto IVGS: Jan–Apr 2023 (from LinkedIn; the CV gives no dates). AIRel facts come from the AIRel
  repo (`AIRel/README.md`, workspace `CLAUDE.md`).
- **LinkedIn data export** (requested 2026-11-29, not yet received) is a second source. It fills gaps the CV
  leaves (for example honours, courses, project details and exact dates). **Where it disagrees with the CV, the
  CV wins.** Any new fact taken from it is listed for the user to confirm before it goes on the page. The export
  is personal data: it stays outside the repo (like `source/`), and only the chosen facts are copied into
  `site.yaml`.
- **Current status:** the Daisytuner role ends 2026-11-30. From 2026-12 the page says *independent engineer*.
- **Stack stays the same:** static Astro, content in `src/data/*.yaml`, nginx with a strict CSP (`style-src 'self'`,
  `script-src 'self'`, `font-src 'self'`). There must be **no `style=""` attributes** and no inline `<script>`s
  (existing tests enforce this). SVG presentation attributes (`fill`, `stroke`) are fine; colours that must change
  with the theme come from CSS classes and custom properties.
- **Pushing to `main` deploys publicly** within minutes. The work happens on a branch and is merged only after the
  user has reviewed it (local preview plus the Playwright screenshots).
- The Playwright suite (axe, layout at 375/768/1280, CSP, no third-party requests, portrait metadata) must keep
  passing. Content tests change with the content.

## 4. Approaches

| Approach | Trade-off | Decision |
|---|---|---|
| **Rebuild in place on the existing Astro site**: new section components, richer YAML, inline-SVG diagrams, self-hosted fonts, CSS-only motion | Keeps the tests, deploy, CSP and privacy guarantees; all new work is content and CSS | **Chosen.** The only approach that keeps everything that already works |
| Add an animation library or JS framework (GSAP, React islands) | More motion options, but it conflicts with `script-src 'self'` and adds weight for little gain | Rejected |
| New site from scratch | Clean slate, but throws away a working test suite, deploy and accessibility checks | Rejected |

## 5. Visual system: "Field report"

The page reads like a well-made engineering write-up: warm paper, serif text, one red-pencil accent, numbered
sections (§1, §2…), figures with captions ("Fig. 1: …"), and annotations in the accent colour. Chosen over a dark
"live stream" look and a Swiss "spec sheet" look. Mockup: `visual-direction.html`, option A.

**Colour** (light is the default; dark follows `prefers-color-scheme: dark`):

| Token | Light | Dark ("night edition") | Use |
|---|---|---|---|
| `--paper` | `#f4f1ea` | builder picks a warm near-black (e.g. `#16171a`) | page background |
| `--sheet` | `#fbf9f4` | slightly lighter than `--paper` | figures, cards |
| `--ink` | `#16181d` | warm off-white (e.g. `#ebe6da`) | text, rules |
| `--ink-soft` | `#33373e` | | body text |
| `--muted` | `#6a6a6a` | | captions, labels |
| `--pencil` | `#d8432b` | lighter red (e.g. `#ff7a63`) | the one accent: annotations, §-numbers, study tags |

Every text colour must reach 4.5:1 on the backgrounds it sits on, in both themes. Exact dark values are left to
the builder, provided axe passes. Diagrams use the same tokens through CSS classes, so they switch theme too.

**Type**, self-hosted from npm `@fontsource` packages (bundled into `/_astro/`, so nothing comes from another
server), Latin subset only, `font-display: swap`, with the serif preloaded:
- Serif for headings and body text: **Source Serif 4** (variable).
- Mono for labels, dates, § numbers and captions: **IBM Plex Mono** (400 and 600).
- Buttons and the nav: `system-ui`.

**Details**
- 2px ink rules under the top bar and above each section.
- Section headers look like `§1 · NOW · 2026–`: mono, uppercase, tracked, with the § number in the accent.
- The portrait is a slightly rotated "polaroid" with a strip of tape (CSS pseudo-element) and the caption
  "Fig. 0: the author, Munich". It uses the existing `<Picture>` pipeline at about 240 px (160 px on phones).
- Buttons: the primary one is solid ink with square-ish corners; the secondary one is an underlined text link.

**Motion** (CSS only):
- Figures and section headers fade and rise slightly as they scroll into view, using scroll-driven animations
  (`animation-timeline: view()`) inside `@supports` and `@media (prefers-reduced-motion: no-preference)`.
- Content is fully visible where this isn't supported.
- Annotation lines in Fig. 1 may draw themselves in the same way.
- Nothing loops.

## 6. Page structure and content

The nav shows `Jawad Tahir` on the left. On the right are the sections: Now · Platform · Roots · Journey ·
Research · Contact. On phones it wraps into a row as it does today.

### Hero: introduction and hook (hook 3, "the short version")

Mockup: `hero-hook-v3.html`, option 3.

- Eyebrow (mono, accent): **Hi, I'm Jawad.**
- `h1`: **Engineer, researcher, and the person who asks "but does it actually work?"**, with the quoted phrase
  underlined in red pencil.
- Fact row (mono): **13** years building software · **4** countries · **PhD**, TU Munich · **1** Intel invention
  award. (13 years = 2013 to 2026; the 4 countries are Pakistan, Germany, Canada and the USA.)
- One line: *Today I work on AI and LLM infrastructure, in the cloud and on hardware I can touch.*
- Actions: **Start reading ↓** (primary, to `#now`) and **Check my fit for your job** (secondary, `links.match`).
- On the right, the polaroid portrait.
- Below: a slim "In this report" contents list (§1–§4 titles linking to the sections). This is my call: it gives
  the reader a reason to scroll, which is the hero's job.

### §1 Now (`#now`): "What I'm building now"

- A short intro paragraph. Independent since December 2026, building AI that has to show where its answers come
  from. One sentence on the most recent role: *at Daisytuner I deployed vLLM on an on-prem Kubernetes cluster for
  local LLM inference, with GitHub Actions pipelines to run and benchmark ML workloads.*
- **Featured case: AIRel**, with **Fig. 1**, an annotated pipeline: job ad → retrieve evidence (Qdrant) → LLM
  (Gemini, falling back to local Ollama) → grounding check. Annotations: "cloud down? fall back to the local GPU"
  and an example unsupported line being dropped (labelled *illustration*). Mockup: `story-v2.html`, hero figure.
- Three short notes:
  - **Grounded:** every name, tool or number in a generated line must appear in its source, or the line is
    dropped.
  - **Hybrid:** Gemini first and local Ollama as fallback, with every upload indexed for both.
  - **Shipped:** FastAPI, Next.js and arq workers; every push is tested and deployed to the cluster.
- Actions: **Check my fit for your job** (primary) and **View my CV** (`links.cv`).

### §2 Platform (`#platform`): "One Kubernetes cluster, from a cloud server to a GPU under my desk"

- **Fig. 2**, the cluster: internet → cloud edge (arm64 VPS: Envoy, TLS, control plane) → WireGuard → home GPU
  worker (Ollama, 4 GB card) and a second home worker (apps, Longhorn), running AIRel, Open WebUI, the blog and
  this site. Mockup: `story-v2.html` §2. Facts come from `self-hosting/README.md` and the workspace `CLAUDE.md`.
- Two or three sentences on why: local inference, cost, and learning by running it.
- **Field notes:** a curated list of blog posts (title, topic, link) from a new `field_notes` list in YAML.
  Entries without a URL are not shown, so unpublished drafts never appear.

### §3 Roots (`#roots`): "Why I break things on purpose"

Short and supporting. Three items:
- **PGVal · VLDB '25:** an open-source tool that injects infrastructure faults to test whether Kafka Streams,
  Flink and Storm keep their processing guarantees. Deployed with Terraform and Ansible on AWS.
- **Challenger 2.0 · DEBS:** co-chaired the ACM DEBS Grand Challenge since 2021. Built its benchmarking platform on
  multi-tenant Kubernetes and raised resource efficiency by 50% (per the CV).
- **IBM T.J. Watson · 2024:** benchmarked Kubernetes schedulers for gang-scheduling distributed ML workloads.

The ADGLV project is left out (my call: it's older and doesn't add to the story; it stays on GitHub).

### §4 Journey (`#journey`): four chapters, work and study together, newest first

Mockup: `hero-hook-v3.html`, bottom, but **ordered newest to oldest** (the user's choice). Both the chapters
and the entries inside each chapter run from the most recent to the oldest. The chapters carry no numbers,
because "Ch. 4" first would read oddly. Each chapter has a mono label (place and years), a short title, and
entries tagged WORK, STUDY or VISIT (STUDY in the accent colour). On desktop it is four columns with the newest
on the left; on phones it is stacked with the newest on top. The markup is an ordered list in the same order.

- **Now · 2026– · "AI on infrastructure I trust":** independent engineer (from Dec 2026); Distributed Systems
  Engineer, Daisytuner (Aug–Nov 2026).
- **Munich · Toronto · New York · 2020–26 · "Breaking things on purpose":** Scientific Researcher, TU Munich
  (2020–26); Ph.D. Computer Science, TU Munich (2020–25); Visiting Researcher, IBM T.J. Watson (2024); IVGS
  research program, University of Toronto (2023; auto-grader, TA for Distributed Systems).
- **Munich · 2017–20 · "Closer to the metal":** M.S. Computer Science, TU Munich (2017–20); Software Engineer,
  Intel (2018–19; transpiler for 5G modem firmware; Intel Invention Discovery Award).
- **Lahore · 2009–17 · "Learning to ship":** Software Engineer, NETSOL (2013–17, enterprise Java); M.S. Computer
  Science, LUMS (2013–16); B.Sc. Computer Engineering, UET Lahore (2009–13).

Within a chapter, entries are sorted by end date, newest first, with ongoing entries at the top.

GCU Lahore (2007–09, before university) is left out.

### §5 Research and teaching (`#research`)

- **Three featured papers**, marked `featured: true` in `publications.yaml`:
  - the VLDB paper (PVLDB 18(3));
  - Challenger 2.0 (DEBS 2024);
  - pTA (DataEd 2023), which links research to teaching.
- The remaining papers sit in a `<details>` ("All 10 publications"), plus the Google Scholar link.
- **Teaching:** Cloud Databases at TUM (5 semesters, from the current site); TA for Distributed Systems at the
  University of Toronto; the auto-grader built there.

### Appendix A: Toolbox (`#toolbox`)

Four groups in a two-column mono list, with no pills or tag cloud. Items are taken only from the CV:
- **AI & LLMs:** RAG, vLLM, Ollama, LangChain, Hugging Face, Qdrant, Faiss.
- **Infrastructure:** Kubernetes, Terraform, Ansible, Docker/Podman, GitHub Actions, Prometheus/Grafana,
  AWS/GCP/Azure.
- **Data & streaming:** Kafka, Kafka Streams, Flink, Spark, MongoDB, PostgreSQL.
- **Languages & web:** Python, Java, TypeScript, Kotlin, Scala, FastAPI, Next.js, Spring.

### §6 Writing (`#writing`)

As today: the three latest posts from the blog feed at build time, restyled. The section is hidden if the feed
is unreachable.

### Contact (`#contact`)

- One big line: **Hiring for AI or platform engineering? Paste your job ad and see how I fit.**, then the
  "Check my fit" button.
- Below it: email (still assembled in the browser), GitHub, LinkedIn, Google Scholar, and the availability line.
  Proposed availability text: *Open to AI and platform engineering roles, in Munich or remote.*

Footer as today (Impressum, Datenschutz).

## 7. Data model (`src/data/site.yaml`, `src/lib/data.ts`)

Content stays in YAML; code only renders it.
- **Removed:** `headline`, `headline_emphasis`, `lead`, `about`, `stats`, `experience`, `projects`.
- **Added:**
  - `description`, used for the meta and link-preview description;
  - `intro` (`greeting`, `headline`, `headline_mark`, `facts[]`, `line`);
  - `now` (`intro`, `case` with notes);
  - `platform` (`intro`);
  - `field_notes[]` (`title`, `topic`, `url?`);
  - `roots[]`;
  - `chapters[]` (`label`, `title`, `entries[]` with `kind: work | study | visit`, `title`, `org`, `when`,
    `note?`);
  - `teaching[]`;
  - `toolbox[]` (`group`, `items[]`).
- `publications.yaml` gains an optional `featured: true` on each featured paper.
- **JSON-LD `Person`:** the `jobTitle` becomes "AI and distributed-systems engineer". Add `alumniOf` (TU Munich,
  LUMS, UET Lahore) and `knowsAbout`.

## 8. Link-preview card

- A 1200×630 PNG in the Field report style: paper background, name, the hook line and the portrait.
- It is generated by a new `scripts/make-og.mjs` (sharp, from an SVG template) and committed to `public/og.png`,
  the same pattern as `make-icons.mjs`.
- `Base.astro` points `og:image` at it, with its width and height, and sets
  `twitter:card = summary_large_image`.
- Rendering text reliably in sharp is left to the builder: system fonts, outlined text, or anything else that
  gives a stable result.

## 9. Validation

Work test-first, per the working agreement: for each section, update or add its Playwright test, see it fail,
then build it. Tests to have when done:

**Content and structure**
- The hero shows the greeting, the `h1`, the four facts and both actions with the correct hrefs.
- The sections appear in order with their ids.
- The journey has 4 chapters, **newest first** (chapters and the entries inside them), and includes all four
  degrees and the Daisytuner and independent entries.
- The toolbox has 4 groups.
- There are 3 featured publications, and the rest are inside a `<details>`.

**Accessibility**
- Each figure is an `img` with an accessible name and has a visible "Fig. n" caption.
- axe passes in **both** colour schemes (Playwright's `colorScheme: 'dark'`).

**Layout and motion**
- Screenshots at 375/768/1280 in both schemes, without sideways scrolling.
- With `reducedMotion: 'reduce'`, revealed elements have no animation and are fully visible.

**Assets and privacy**
- Fonts are woff2 files served from this site. The existing check that nothing loads from other sites still
  passes.
- `og.png` is 1200×630 and referenced with matching meta tags.
- The existing CSP, portrait, legal-page, sitemap and icon tests still pass.

**Other checks**
- `npm run check` passes.
- The privacy policy stays true. It already says fonts are not loaded from other servers; check the wording
  still fits.

**Review before going live**
- The user reviews the local preview and the screenshots on the branch before it is merged to `main` (which
  deploys publicly).

**Docs:** update `README.md` ("Editing content" for the new YAML fields, fonts, and the OG script).

## 10. Left to the builder

- Exact dark-theme colours (within §5 and AA).
- Diagram geometry and the exact animation timing.
- How `make-og.mjs` renders text.
- Small wording polish, as long as no fact changes and the hook stays as written.
- How the YAML is split into Astro components.
