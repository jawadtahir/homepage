# Landing page fixes (v3.2): plan for review

Status: **implemented on branch v3-2-landing-fixes (2026-12-01); not pushed.**

Decisions already made:
- Headline: "complete stack + PhD".
- Story 1 title: "Building and shipping AIRel, end to end".
- Hardware story: keep the three-cloud HA story as it is written today.
- Journey titles: outcome-led.
- CV: use v3.2.1 as it is, served at `cv.jawadtahir.de`.

The work goes on a branch `v3-2-landing-fixes` in `homepage`, plus one route change in
`self-hosting`. Each step starts with a test that fails for the expected reason (or, where no
automated test makes sense, says how the change is checked instead).

---

## 1. Hero animation in sync

**Problem.** In `src/scripts/motion.ts` (`initHero`), the dot takes 0.45 s to reach a layer, and only
then do the layer light up and the ticker line change. The line then stays for just 0.6 s. The text
therefore always trails the dot, and it is gone before you can read it (the lines are 5–9 words).

**Change.**
- Light the next layer and show its line **when the dot sets off** towards it. Text, highlight and
  dot then arrive together.
- Hold each layer for **1.6 s** on the way down, and the bottom layer for 2 s.
- The way back up is unchanged: a quick sweep showing "← a grounded CV comes back", then a 1.5 s pause.
- One loop goes from about 6.5 s to about 13 s.

**Test (hero.spec.ts).** Sample the page every 100 ms during one loop. Each time the lit layer
changes, the ticker line must change in the same sample. Each line on the way down must stay
visible for at least 1.4 s. This fails today: lines stay about 0.6 s.
**Visual check.** Watch it in Chrome.

## 2. Remove the stack's section heading

In `Stack.astro`, drop the `SectionHead` and its text "The stack · top to bottom" and "Every layer,
built and researched". Keep a `<section id="stack" aria-label="The stack">` wrapper, so the nav
link, the hero's "Scroll down the stack" button and the gauge still work.
**Test:** `#stack` has no `h2`, and no text matching "Every layer".

## 3. Full name, top left

In `Base.astro`, the brand shows `site.name` ("Dr. Jawad Tahir") instead of `short_name`. On
phones the nav wraps rather than cutting the name off.
**Test:** the `.brand` link reads "Dr. Jawad Tahir".

## 4. No "Story N · built/researched" labels

Remove `<p class="story-kind">` from `Story.astro`. The `kind` field stays in `site.yaml`: the
content tests use it to require a venue for research stories.
**Test:** the page has no `.story-kind` and no text matching `/Story \d · (built|researched)/`.

## 5. First story title

Change `"AIRel: every commit, tested, built and live"` → **"Building and shipping AIRel, end to end"**.

## 6. One story per layer (Platform keeps two)

| Layer | Story (figure) | Source today | Hero `short` label |
|---|---|---|---|
| Product | Building and shipping AIRel, end to end (`ProductShip`) | product-1 | AIRel, shipped *(unchanged)* |
| AI | A RAG pipeline: evidence first, then words (`AiRag`) + link | ai-1 | the RAG pipeline *(unchanged)* |
| Data | Do stream processors keep their promises? (`DataPgval`) | data-1 | stream processing *(unchanged)* |
| Platform | Challenger (`PlatformChallenger`), then pTA (`ProductPta`) | platform-2, product-2 | **benchmarking and grading platforms** |
| Network | What a network fault does to a message broker (`NetworkFaults`) | network-1 | **Kafka under network faults** |
| Hardware | A cloud goes down; the cluster stays up (`PlatformHa`) | platform-1, as written | **my own HA cluster** |

- **AI link** (the RAG story has none today): "Read more about my current AI work on my blog →"
  pointing to `https://blog.jawadtahir.de/`.
- **Hero ticker lines stay as they are.** They follow one AIRel request through the stack, which
  is still true. The hardware line keeps "in the cloud or on my GPU", which the content test
  requires.
- **Figures leaving the page:** `AiFailover`, `DataRequeue`, `NetworkMesh`, `HardwareGpu`,
  `HardwareScheduling`. I'll delete them; git history keeps them. The IBM and Daisytuner work
  stays in the Journey.
- **Code:** in `figures/index.ts`, each layer gets a list of figures (1–2) instead of a fixed pair.
  `Story.astro` takes the figure from the layer's list, so `index` is no longer limited to 0 | 1.
  The figure ids inside the SVGs (`platform-1` and so on) are renamed to match their new layer and
  position.
- **Tests:**
  - `content.spec.ts`: "every layer tells two stories" becomes "the stories are product 1, ai 1,
    data 1, platform 2, network 1, hardware 1". The checks on the failover story's beats go.
  - `motion.spec.ts`: picks up the new story list from `site.yaml` automatically.

## 7. More prominent story links

The link under a story becomes a block link with a thin pencil border, at body size or a little
larger, with a "→" after it. The venue tag stays to its left. On phones it spans the full width.
It is still an ordinary `<a>`, so nothing changes for accessibility.
**Check:** an existing test confirms the link still opens and is labelled. The look is checked by
eye in Chrome, light and dark.

## 8. Journey titles and the CV

Chapter titles, newest first:

| Years | Today | New |
|---|---|---|
| 2026–now | AI on infrastructure I trust | **Running AI in production** |
| 2020–26 | Breaking things on purpose | **Measuring how systems fail** |
| 2017–20 | Closer to the metal | **Python in place of hex** |
| 2009–17 | Learning to ship | **Shipping enterprise software** |

**CV link.** After the last chapter: **"View my CV (PDF) →"** pointing to
`https://cv.jawadtahir.de/`. `links.cv` in `site.yaml` changes to that address; the old AIRel
profile URL in it is unused today.

**Serving the CV at cv.jawadtahir.de** (shown at that address, not redirected):
- `homepage`: copy `~/Documents/Jawad Tahir v3.2.1.pdf` to `public/cv.pdf`. To update the CV
  later, replace this file and push.
- `self-hosting` (`git pull` first):
  - `k8s/base/homepage/homepage.yaml`: add an `Exact /cv.pdf` line to the homepage route. The
    `check-homepage-routes.sh` CI check requires it.
  - Add a new `HTTPRoute homepage-cv` with hostname `cv.jawadtahir.de`. Every path is rewritten to
    `/cv.pdf` and served by the homepage Service, so the address bar keeps showing
    `cv.jawadtahir.de`.
  - Remove `ghost-cv-redirect` from `k8s/base/ghost/httproute-redirect.yaml`. The http→https
    redirect for `cv.` stays. The Ghost page at `blog.jawadtahir.de/cv/` keeps working, but no
    longer gets this traffic.
  - Preview with `kubectl diff -k k8s/overlays/current-lan`, apply only after the homepage deploy
    has `cv.pdf` in it, then `curl -I https://cv.jawadtahir.de` → `200 application/pdf`.
- **Risk to check:** the strict Content-Security-Policy in `nginx.conf` can stop Chrome's
  built-in PDF viewer from showing the file. If it does, the `/cv.pdf` location in nginx gets its
  own header without the CSP.
- **Tests:**
  - homepage: the CV link exists and points to `cv.jawadtahir.de`; `/cv.pdf` is served as
    `application/pdf`.
  - self-hosting: add `cv.pdf` to the route test (`tests/*.test.sh`), if it lists the paths.

## 9. Availability line

| Where | New text |
|---|---|
| `availability` | "Open to AI and platform engineering, forward-deployed engineering (FDE) and consulting roles, remote or on-site." |
| `contact_line` | "Hiring for AI, platform or forward-deployed engineering, or need a consultant? Paste your job ad and see how I fit." |
| `description` (meta) | drop "in Munich" |

The address in the structured data and the legal notice stays: that is where you are, not where
you would work.
**Test:** the availability line does not match /Munich/ and does match /FDE/ and /consulting/.

## 10. Headline

- `headline`: **"I build complete AI stacks, with a PhD in making them resilient."**
- `headline_mark`: `PhD`
- `Base.astro`: the page title is built from `site.intro.headline` instead of the hard-coded
  string.
- `scripts/make-og.mjs`: new line breaks, then `og.png` is regenerated. The script already checks
  that its lines match the headline.

**Test:** `<title>` contains the new headline, and the hero `h1` reads it.

---

## Docs and finishing

- **README:**
  - The stack section says "one or two stories per layer".
  - Add a note that `public/cv.pdf` is the CV and is served at `cv.jawadtahir.de`.
- **Before pushing:** run the whole Playwright suite (`PW_CHANNEL=chrome npm test`) and
  `npm run build`, then check by eye in Chrome: the hero loop, a phone width, and dark mode.
- **Delivery:**
  - homepage: open a PR from the branch. Merging it to `main` deploys.
  - self-hosting: commit the route change and apply it after the deploy.
  - Nothing is pushed until you say so.
