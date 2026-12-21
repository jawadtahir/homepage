# jawadtahir.de

Personal homepage of Dr. Jawad Tahir: a static [Astro](https://astro.build)
site served by unprivileged nginx on the self-hosted cluster
([jawadtahir/self-hosting-blog](https://github.com/jawadtahir/self-hosting-blog)).

## Editing content

The page tells one story: "I study failure in distributed systems, and build AI
stacks that survive it." The hero introduces Jawad. Then **the stack** goes down six
layers (Product, AI, Data, Platform, Network, Hardware), one scene each with one
story (the platform has two), and a gauge that links to each layer. It has no
heading of its own. After it come Journey (ending with a link to the CV),
Publications, a strip of the newest blog posts, and Contact. Each section is a component in `src/components/`; all
text lives in two files, so no code changes are needed to edit it:

- `src/data/site.yaml`: the hero (`intro`: greeting, headline and its underlined
  `headline_mark`, facts), `stack` (six
  layers, top to bottom: `id`, `name`, `short` for the hero, and one or
  two `stories`, each `kind` (built or researched, not shown; researched stories
  need a `venue` and a `link`), `title`, `intro`, `beats` (one per
  change in its figure), optional `venue` and `link`; generic terms in titles and
  beats, facts only, never sizes or vendor names),
  `route` (the Journey's flight map, oldest first: `city`, `year`, `kind` home,
  visit or now, `at` [latitude, longitude], `label`, where the city and its year
  sit by its dot on wide screens, and `phone`, the fewer, larger labels phones
  show instead),
  `chapters` (work and study together, teaching in the notes; shown newest first by
  each entry's `end`, `YYYY-MM` or `present`; each chapter's `place` and `years`
  read "Place · years"; an entry's optional `highlight` is shown as a green
  chip), `contact_line`, links, the meta `description`, and the
  operator's address for the legal pages
- `public/cv.pdf`: the CV, linked at the end of the Journey and served at
  `https://cv.jawadtahir.de/` (the `homepage-cv` route in self-hosting-blog).
  To update it, replace the file and push
- `src/data/publications.yaml`: publications, newest first; `featured: true`
  shows a paper as a card, the rest are folded away. A card also takes `summary`
  (one line on what the paper shows), `story` (its stack story, `data-1` etc.; the
  card links to `#story-<story>`) and `cover` (`src/assets/papers/<cover>.png`, the
  top of the first page, made with `node scripts/make-paper-cover.mjs <paper.pdf>
  <cover>`; keep the PDFs out of git)

The Journey's map draws land as dots from `src/data/flight-map.json`, made once from
Natural Earth's public-domain land polygons with `node scripts/make-flight-map.mjs
<ne_110m_land.geojson>` (see its header); the frame it covers is set there. The
script in `src/scripts/motion.ts` (`initFlightMap`) flies a paper plane along each
leg when the map comes into view, for every visitor; without it the map shows the
whole route.

The blog cards come from the blog's feed at build time (`src/lib/feed.ts`): title,
date, the excerpt (the post's subtitle) and its banner, made small and inlined as a
`data:` URL, so the page loads nothing from the blog.

Facts come from the CV. Each story has a figure in `src/components/figures/`
(listed by layer in `index.ts`, framed by `Figure.astro`, 340 units wide): inline SVG
coloured only through the `.fig-*` classes in `src/styles/global.css`, so it follows
the light and dark themes; never give it `style=""` attributes (the
Content-Security-Policy blocks them). Colours are in `src/styles/tokens.css`: paper
in the light theme, a terminal in the dark one (it follows the visitor's system),
monospace headings over serif text, and two tones that mean something. Red pencil
marks failure and emphasis; green marks what works, what is current and what can
be clicked. In a figure, a note about something that works (a test passing, a
service still up) takes `fig-ok` next to `fig-note`; `tests/theme.spec.ts` checks
the meaning and the contrast of both tones in both themes. Every
figure is drawn in its final frame and its story is marked up, not scripted:
`data-beat="n"` elements appear at beat n (a path with `data-draw` is also drawn
along its stroke); `class="transient" data-beat="n" data-until="m"` elements (a
crash, an outage) show only for beats n to m−1 and are hidden in the final frame;
`class="interrupted"` elements with the same attributes are the opposite;
`data-focus="n …"` outlines a box while those beats are current; a
`<g class="token" data-path="id …" data-beat="n …">` travels along each named
`<path id>` at its beat and is drawn at the last one's end; `<g class="flow">`
dots run along connectors (CSS `offset-path`) only while their story is on those
beats. Tokens and dots travel only along drawn lines. Every box and its labels form
a `<g class="node">` whose first `<rect>` must contain all its text: the tests
check this, and that the figure has exactly as many beats as its story.

The hero's stack is a list of links, one per layer, to that layer's stories. A dot
travels down it and back on its own clock, pausing only while the hero is off
screen (no pause button: the owner's call, past WCAG 2.2.2). A layer lights up as
the dot sets off towards it, and holds for 1.6 s (`HERO_HOLD`). The headline types
itself and its cursor keeps blinking, for every visitor.

The figures move for every visitor, including those who ask for reduced motion
(a deliberate choice: the figures are the story). `src/scripts/motion.ts` uses
GSAP (with ScrollTrigger and MotionPathPlugin), bundled into `/_astro/` like every
script; the Content-Security-Policy allows GSAP's CSSOM style writes, and
`tests/motion.spec.ts` checks this under the real policy from `nginx.conf`. A
story is a scene (`Story.astro`): its figure, as large as the screen allows, stays in
view with CSS `position: sticky` while its beats slide up from below as cards: beside
it on wide and short screens (a phone held sideways), under it on phones held
upright (the figure full width and about half the screen tall, on top; the cards,
stacked close together, are read in the room below it and slide on under it). The story's current
beat is the number of cards whose top has passed the trigger line, at 55% of the
screen height (78% on phones held upright). Cards already read fade away (on
phones held upright, only once they have moved up under the figure). From the
last beat on, the story's link is pinned to the bottom of the screen until the scene
ends; then the next story rises over the scene on opaque paper while the figure
fades away (a CSS scroll-driven animation). Moving on by one beat plays that beat's
transition, and scrolling back reverses it. A bigger jump (a fast scroll, a link, a
reload) sets the state at once without replaying. Only one story animates at a
time, and flows run only while their story is on screen. No GSAP pinning: CSS sticky only. Each
story carries `data-beat-current` and `data-animating` for the tests, and its
current beat gets `.is-current`. The gauge marks the layer whose top has passed
the middle of the screen. The script only sets the starting states, so without it
every figure shows its final frame. Section fade-ins (`.reveal`) still respect
reduced motion.

On phones and short screens no text is smaller than 14px (13px for uppercase
labels), beats keep their full size, and figure labels show at 11px or more on
screen. `tests/mobile.spec.ts` checks this from 320×568 portrait to 844×390
landscape.

Links to other sites open in a new tab and show a small "↗": spread
`linkAttrs(href)` (`src/lib/links.ts`) on every `<a>`. Links in the page body
are always underlined.

The fonts (Source Serif 4, IBM Plex Mono) come from the `@fontsource` packages
and are bundled into `/_astro/`, so nothing is loaded from other servers.

The portrait is `src/assets/portrait.jpg`: a square crop of the original photo,
at least 480×480, with all metadata removed. Astro's image pipeline (sharp)
turns it into AVIF, WebP and JPEG at 240 and 480 px with hashed names under
`/_astro/`, so nothing is generated by hand and old copies are never cached.
The portrait, the paper covers and the blog banners are shown as a terminal
command's output, with no window frame (`src/components/TermSession.astro`): the
`$ command` that opens the image, the image on a green rule, and for the portrait
its caption at the prompt.

The header sticks to the top with a "Get in touch" button, so contact is one tap
away anywhere on the page. It has a fixed height (`--nav-h` in `global.css`); the
story figures, the gauge and in-page jumps sit `--nav-stick` below the top. On short
landscape screens the header scrolls away and `--nav-stick` is 0.
To change it, keep the original out of git (`source/` is ignored) and crop it:

```bash
node scripts/crop-portrait.mjs source/portrait-original.jpg <left> <top> <size>
```

Its alt text is `portrait_alt` in `src/data/site.yaml`. The link-preview image
(`og:image`) is `public/og.png`, a 1200×630 card with the hook and the portrait;
after changing either, run `node scripts/make-og.mjs` and check the result. Its
headline lines are broken by hand; the script stops if they no longer match
`intro.headline`, or if the text would run under the portrait. The icon is `public/favicon.svg`;
after changing it, run `node scripts/make-icons.mjs` to redraw `favicon.ico`
and `apple-touch-icon.png`. `/sitemap.xml` and `/robots.txt` are generated
from the pages in `src/pages/`. Latest blog posts are read from the blog's RSS feed
when the site is built (`BLOG_FEED_URL`, default `https://blog.jawadtahir.de/rss/`);
if the feed is unreachable the posts are left out, but the blog strip and its link
to the blog stay.

The legal notice (`src/pages/impressum.astro`) and privacy policy
(`src/pages/datenschutz.astro`) describe what the site does: no cookies, no
analytics, nothing loaded from other servers. Update the policy and its date
if that ever changes.

## The talk page (/jku)

`https://jawadtahir.de/jku/` is an introduction talk for the JKU/Dynatrace
Co-Innovation Lab, presented over screen sharing (design:
`docs/superpowers/specs/2026-12-21-jku-talk-design.md`). It is not linked from
the site, carries `noindex`, and is left out of `sitemap.xml`; its route is the
`PathPrefix /jku` line in self-hosting-blog's `k8s/base/homepage/homepage.yaml`.

- **Keys:** → / Space / PageDown next beat, ← / PageUp back, Home the first beat.
  The hash names the beat (`#3.5b`), so a reload resumes there. One beat forward
  animates, also for visitors who ask for reduced motion (as on the landing page);
  back, a jump or a reload show the beat's end state at once.
- **Screens:** the page fills the window, whatever its shape. Sizes are in `--u`, a
  hundredth of the largest 16:9 box that fits, so text and figures keep their
  proportions: on a wider screen the layouts spread sideways, on a taller one the
  16:9 composition sits in a band across the middle. `tests/jku.spec.ts` checks
  every beat on six screen shapes.
- **Content:** every word and number is in `src/data/jku.yaml`, one block per
  scene (`content`), with the beats and the threads each lights. Its types are
  in `src/lib/talk.ts`; `tests/talk.spec.ts` pins the numbers to their sources,
  so a changed number fails a test until the test is changed too.
- **Code:** `src/pages/jku.astro` composes `src/components/talk/` (the stage and
  one component per scene) on `src/layouts/Talk.astro`, styled by
  `src/styles/talk.css`. `src/scripts/talk/presenter.ts` holds the current beat.
  An element with `data-on="<beat>"` (and optionally `data-off`) is shown from
  that beat on, through `data-state`, whose look the stylesheet holds. The motion
  is GSAP, as on the landing page: each forward beat is a timeline that fades out
  what leaves and fades and lifts in what arrives, and a scene's hook
  (`registerHook`) adds its own moves from `src/scripts/talk/moves.ts` (draw,
  pop, rise, slide, grow, count, ride), such as a plane flying each journey leg
  or Daisytuner's curves reshaping in place. Tweens clear their inline styles
  when they end, so the resting look is always the stylesheet's. A `<button
  data-goto="<beat>">` is a live button: it is its own beat, and → presses it.

## Develop and test

Node 26 (`nvm use`):

```bash
npm ci
npm run dev                       # http://localhost:4321
PW_CHANNEL=chrome npm test        # Playwright suite against a production build
npm run check                     # type check
```

The tests build the site against `tests/fixtures/feed.xml` and check content,
links, WCAG 2.1 AA (axe, on the settled page), the scroll-played figures,
a build with the feed unreachable, layout at 320/375/768/1280 px (screenshots in
`test-results/`), the portrait (sizes, formats, no metadata), link previews,
sitemap, robots.txt and icons, that nothing is loaded from other sites, and
that no inline script would be blocked by the Content-Security-Policy in
`nginx.conf`.

## Deploy

Every push to `main` runs `.github/workflows/deploy.yml` on the cluster's
`homepage-deploy` runner: the `test` stage of the `Dockerfile` runs the
Playwright suite, the `production` image is pushed to the in-cluster registry,
its tag is recorded in self-hosting-blog (`k8s/base/homepage/homepage.yaml`)
and the site is updated at https://jawadtahir.de, the landing page, within
minutes. The blog lives at `blog.jawadtahir.de`. The site's route in
self-hosting-blog (`k8s/base/homepage/homepage.yaml`) lists the homepage's own
paths and redirects every other path to the blog, so a new top-level file or
folder in `public/` or `src/pages/` needs a line there too, or it will
redirect to the blog instead of being served. CI stops before building when the
two lists differ (`scripts/check-homepage-routes.sh` in self-hosting-blog).

## License

The code is MIT-licensed; the content (texts, figures, CV, photos and other images, and
the data in `src/data/`) is © Jawad Tahir, all rights reserved. See [LICENSE](LICENSE).
