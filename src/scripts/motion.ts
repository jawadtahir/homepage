/**
 * The site's motion. Every story figure is drawn in its final frame (see figures/Figure.astro);
 * this module only adds the story on top, so a visitor without JavaScript, or whose script
 * fails, still sees complete figures and reads every beat. It runs for every visitor, including
 * those who ask for reduced motion (Jawad's call: the figures are the story).
 *
 * A story's figure stays in view (CSS sticky) while its beats scroll past. Its current beat is
 * the number of beats whose top has passed the trigger line (55% of the screen height beside the
 * figure, 78% on phones held upright, where the beat cards slide up under the figure). Moving one beat plays that
 * beat's transition; a bigger jump (a fast scroll, a link, a reload) sets the state at once. Only
 * one story animates at a time.
 *
 * GSAP writes styles through the CSSOM (`el.style.x = …`), which the site's
 * Content-Security-Policy (`style-src 'self'`) allows; it adds no inline <style> or style="".
 */
import { gsap } from "gsap";
import { MotionPathPlugin } from "gsap/MotionPathPlugin";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger, MotionPathPlugin);

/** How long one beat's transition takes, in seconds. */
const BEAT_SECONDS = 0.8;

const numbers = (el: Element, name: string) =>
  ((el as HTMLElement | SVGElement).dataset[name] ?? "").split(" ").filter(Boolean).map(Number);

/**
 * A paused timeline for a figure, with labels "beat-0" (the start state) to "beat-N" (the final
 * frame), one second apart; beat n's changes play between "beat-(n−1)" and "beat-n". Built from
 * the markup: `[data-beat]` elements fade in (a `data-draw` path is also drawn), transients show
 * from `data-beat` to `data-until`, interrupted elements hide over the same span, and tokens
 * travel along their paths. Focus outlines and flows are set per beat by `goTo`.
 */
export function storyTimeline(figure: Element): gsap.core.Timeline {
  const beats = Number((figure as HTMLElement).dataset.beats);
  const timeline = gsap.timeline({ paused: true, defaults: { ease: "power1.inOut", duration: 0.7 } });
  for (let n = 0; n <= beats; n++) timeline.addLabel(`beat-${n}`, n);
  // Beat n's changes run from just after label n−1 to well before label n, so every label is a
  // clean resting state (no tween of the next beat has started on it).
  const at = (n: number) => n - 1 + 0.05;

  for (const el of figure.querySelectorAll("[data-beat]:not(.token):not(.transient):not(.interrupted)")) {
    const start = at(numbers(el, "beat")[0]);
    timeline.fromTo(el, { opacity: 0 }, { opacity: 1 }, start);
    if (el.hasAttribute("data-draw") && el instanceof SVGGeometryElement) {
      const length = el.getTotalLength();
      timeline.fromTo(el, { strokeDasharray: length, strokeDashoffset: length }, { strokeDashoffset: 0 }, start);
    }
  }
  for (const el of figure.querySelectorAll(".transient")) {
    const from = numbers(el, "beat")[0];
    // A transient from beat 0 (the state before the story, like the app's previous version) is
    // there from the start; it is still hidden in the final frame.
    if (from === 0) timeline.fromTo(el, { opacity: 1 }, { opacity: 1, duration: 0.01 }, 0);
    else timeline.fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.4 }, at(from));
    timeline.to(el, { opacity: 0, duration: 0.4 }, at(numbers(el, "until")[0]));
  }
  for (const el of figure.querySelectorAll(".interrupted")) {
    timeline.fromTo(el, { opacity: 1 }, { opacity: 0, duration: 0.4, immediateRender: false }, at(numbers(el, "beat")[0]));
    timeline.to(el, { opacity: 1, duration: 0.4 }, at(numbers(el, "until")[0]));
  }
  for (const token of figure.querySelectorAll<SVGGElement>(".token")) {
    const paths = (token.dataset.path ?? "").split(" ");
    const hops = numbers(token, "beat");
    const first = (id: string) => figure.querySelector<SVGPathElement>(`path[id="${id}"]`)!;
    const motion = (id: string, end: number) => ({ path: first(id), align: first(id), alignOrigin: [0.5, 0.5], start: 0, end });
    // Waiting at its first path's start from the beat before its first hop (from beat 1 at the earliest).
    timeline.set(token, { motionPath: motion(paths[0], 0) }, 0);
    timeline.fromTo(token, { opacity: 0 }, { opacity: 1, duration: 0.3 }, at(Math.max(1, hops[0] - 1)));
    // Several hops on one beat share its time, one after the other (e.g. back through a proxy).
    hops.forEach((beat, i) => {
      const same = hops.filter((b) => b === beat).length;
      const order = hops.slice(0, i).filter((b) => b === beat).length;
      timeline.to(token, { motionPath: motion(paths[i], 1), duration: 0.7 / same }, at(beat) + (order * 0.7) / same);
    });
  }
  timeline.seek("beat-0");
  return timeline;
}

/** Mark one layer of the gauge as the one on screen, scrolling the phone's one-line strip to it. */
function markGauge(id: string | null) {
  for (const item of document.querySelectorAll<HTMLElement>(".gauge li[data-layer]")) {
    const active = item.dataset.layer === id;
    item.classList.toggle("is-active", active);
    const link = item.querySelector("a");
    if (active) link?.setAttribute("aria-current", "true");
    else link?.removeAttribute("aria-current");
    const strip = item.parentElement!;
    if (active && strip.scrollWidth > strip.clientWidth) {
      // Centre the item in the strip; scrollIntoView could scroll the page as well.
      const [box, bar] = [item.getBoundingClientRect(), strip.getBoundingClientRect()];
      strip.scrollLeft += box.left - bar.left - (bar.width - box.width) / 2;
    }
  }
}

interface StoryState {
  el: HTMLElement;
  beats: HTMLElement[];
  timeline: gsap.core.Timeline;
  current: number;
  tween: gsap.core.Tween | null;
}

/** The story animating right now, if any: only one at a time. */
let animating: StoryState | null = null;

/** Phones held upright, where the beat cards slide up under the figure (matches the CSS in Story.astro). */
const figureAbove = window.matchMedia("(max-width: 720px) and (min-height: 501px)");
const triggerLine = () => window.innerHeight * (figureAbove.matches ? 0.78 : 0.55);

/** How many of a story's beats have reached the trigger line. */
const beatAtLine = (story: StoryState) => story.beats.filter((beat) => beat.getBoundingClientRect().top <= triggerLine()).length;

/** The one story whose flows may run: the last one that moved. */
let flowing: StoryState | null = null;

/** Marks the current beat, the focused boxes and the running flows for beat n. */
function decorate(story: StoryState, n: number) {
  story.el.dataset.beatCurrent = String(n);
  // From the last beat on, the story's link is shown, pinned to the bottom of the screen (Story.astro).
  story.el.toggleAttribute("data-at-end", n === story.beats.length);
  story.beats.forEach((beat, i) => {
    beat.classList.toggle("is-current", i + 1 === n);
    // The cards already read fade away (Story.astro).
    beat.classList.toggle("is-past", i + 1 < n);
  });
  for (const el of story.el.querySelectorAll("[data-focus]")) el.classList.toggle("is-focus", numbers(el, "focus").includes(n));
  const box = story.el.querySelector("figure")!.getBoundingClientRect();
  const inView = box.bottom > 0 && box.top < window.innerHeight;
  const runs = inView && (flowing === null || flowing === story);
  for (const flow of story.el.querySelectorAll(".flow")) {
    const from = numbers(flow, "beat")[0];
    const until = numbers(flow, "until")[0] ?? Infinity;
    flow.classList.toggle("is-flowing", runs && n >= from && n < until);
  }
}

/** Lets only this story's flows run: the others stop, so one thing moves at a time. */
function takeFlows(story: StoryState) {
  if (flowing && flowing !== story) {
    for (const flow of flowing.el.querySelectorAll(".flow")) flow.classList.remove("is-flowing");
  }
  flowing = story;
}

/** Brings a story to beat n: one beat away plays the transition; further, or `animate` false, jumps. */
function goTo(story: StoryState, n: number, animate: boolean) {
  if (n === story.current && !story.tween) {
    decorate(story, n);
    return;
  }
  if (n === story.current) return;
  const step = Math.abs(n - story.current) === 1;
  story.tween?.kill();
  story.tween = null;
  story.current = n;
  if (animate) takeFlows(story);
  // Restart the story's flows: each move earns them another three laps.
  for (const flow of story.el.querySelectorAll(".flow")) flow.classList.remove("is-flowing");
  void story.el.offsetWidth;
  decorate(story, n);
  if (!animate || !step) {
    story.timeline.seek(`beat-${n}`);
    story.el.dataset.animating = "false";
    if (animating === story) animating = null;
    return;
  }
  if (animating && animating !== story) {
    animating.tween?.progress(1);
  }
  animating = story;
  story.el.dataset.animating = "true";
  story.tween = story.timeline.tweenTo(`beat-${n}`, {
    duration: BEAT_SECONDS,
    ease: "none",
    onComplete: () => {
      story.tween = null;
      story.el.dataset.animating = "false";
      if (animating === story) animating = null;
    },
  });
}

/**
 * Wires every story: its beats move it one transition at a time as they reach the trigger
 * line, and the gauge marks the layer whose top has passed the middle of the screen. Hooks for
 * the tests: `data-beat-current` and `data-animating` on each story, `.is-current` on its beat.
 */
export function initStack(): void {
  const stories: StoryState[] = [...document.querySelectorAll<HTMLElement>(".story[data-story]")].map((el) => ({
    el,
    beats: [...el.querySelectorAll<HTMLElement>(".beat")],
    timeline: storyTimeline(el.querySelector("figure.fig")!),
    current: 0,
    tween: null,
  }));
  for (const story of stories) {
    story.el.classList.add("is-live");
    story.el.dataset.animating = "false";
  }
  // One handler for the whole page: every story follows its own beats, even one a jump skipped
  // past, and its flows stop once it leaves the screen.
  const inView = new Map<StoryState, boolean>();
  const update = (animate: boolean) => {
    for (const story of stories) {
      const box = story.el.getBoundingClientRect();
      const visible = box.bottom > 0 && box.top < window.innerHeight;
      const n = beatAtLine(story);
      if (n !== story.current) goTo(story, n, animate && visible);
      else if (inView.get(story) !== visible) decorate(story, n);
      inView.set(story, visible);
    }
  };
  ScrollTrigger.create({ start: 0, end: "max", onUpdate: () => update(true) });
  // After a load, a resize or late fonts, every story jumps to the state its position calls for.
  ScrollTrigger.addEventListener("refresh", () => update(false));
  update(false);

  for (const scene of document.querySelectorAll<HTMLElement>(".scene[data-layer]")) {
    ScrollTrigger.create({
      trigger: scene,
      start: "top 50%",
      end: "bottom 50%",
      onToggle: (self) => {
        if (self.isActive) markGauge(scene.dataset.layer ?? null);
      },
    });
  }
}

/** Lights one hero layer (or none) and shows one ticker step. */
/** How long the hero's ticker holds each layer's line on the way down, and at the bottom, in seconds. */
const HERO_HOLD = 1.6;
const HERO_LAST_HOLD = 2;

function lightHero(layers: HTMLElement[], ticker: HTMLElement[], layer: number, step: number) {
  layers.forEach((el, i) => el.classList.toggle("is-lit", i === layer));
  ticker.forEach((el, i) => el.classList.toggle("is-current", i === step));
}

/**
 * Loops one request through the hero's stack: the dot travels down to the hardware and back
 * up, lighting each layer it reaches, while the ticker shows the step the request is on (the
 * job ad at the top, the evidence at the data layer, the model at the hardware, the CV back at
 * the top). It runs on its own clock and pauses while the hero is off screen; `data-playing`
 * says which.
 */
export function initHero(): void {
  const figure = document.querySelector<HTMLElement>(".hero-stack");
  const dot = figure?.querySelector<HTMLElement>(".hero-dot");
  if (!figure || !dot) return;
  const layers = [...figure.querySelectorAll<HTMLElement>("li[data-layer]")];
  const ticker = [...figure.querySelectorAll<HTMLElement>(".hero-ticker li")];
  // The dot's offset from its resting place beside the top layer, to sit beside layer i.
  const yOf = (i: number) => () => layers[i].offsetTop + layers[i].offsetHeight / 2 - (layers[0].offsetTop + layers[0].offsetHeight / 2);
  // On the way down the ticker shows the lit layer's own line; on the way back up, the last line.
  const back = ticker.length - 1;

  figure.classList.add("is-playing");
  const loop = gsap.timeline({ repeat: -1, paused: true, defaults: { ease: "power1.inOut" } });
  // Each layer lights up, and its line shows, as the dot sets off towards it, so the text arrives
  // with the dot rather than after it. Each line then stays long enough to read.
  layers.forEach((_, i) => {
    loop.call(() => {
      figure.dataset.direction = "down";
      lightHero(layers, ticker, i, i);
    });
    loop.to(dot, { y: yOf(i), duration: i === 0 ? 0.01 : 0.45 });
    loop.to({}, { duration: i === layers.length - 1 ? HERO_LAST_HOLD : HERO_HOLD });
  });
  for (let i = layers.length - 2; i >= 0; i--) {
    loop.call(() => {
      figure.dataset.direction = "up";
      lightHero(layers, ticker, i, back);
    });
    loop.to(dot, { y: yOf(i), duration: 0.22 });
  }
  loop.to({}, { duration: 1.5 });
  figure.dataset.direction = "down";
  lightHero(layers, ticker, 0, 0);

  // It plays while on screen, unless the visitor paused it (WCAG 2.2.2: anything that moves on
  // its own for more than five seconds can be paused).
  const toggle = figure.querySelector<HTMLButtonElement>(".hero-toggle");
  let paused = false;
  let onScreen = false;
  const update = () => {
    const on = onScreen && !paused;
    if (on) loop.play();
    else loop.pause();
    figure.dataset.playing = String(on);
  };
  const trigger = ScrollTrigger.create({ trigger: figure, start: "top bottom", end: "bottom top", onToggle: (self) => { onScreen = self.isActive; update(); } });
  onScreen = Boolean(trigger.isActive);
  update();
  if (toggle) {
    toggle.hidden = false;
    toggle.addEventListener("click", () => {
      paused = !paused;
      toggle.textContent = paused ? "Play animation" : "Pause animation";
      toggle.setAttribute("aria-pressed", String(paused));
      update();
    });
  }
  window.addEventListener("resize", () => loop.invalidate());
}

/**
 * Flies the Journey's route when its map comes into view: the first city pops in, then for each
 * leg a paper plane flies the arc while it is drawn behind it, and the next city pops in. It plays
 * again each time the map comes back into view, for every visitor (like the figures; Jawad's
 * call). Without the script the map shows its final frame (Journey.astro). `data-state` on the map
 * is idle, playing or done, for the tests.
 */
export function initFlightMap(): void {
  const map = document.querySelector<SVGSVGElement>("[data-testid=flight-map]");
  if (!map) return;
  const reveals = [...map.querySelectorAll<SVGPathElement>(".leg-reveal")];
  const lines = [...map.querySelectorAll<SVGPathElement>(".leg-line")];
  const pops = [...map.querySelectorAll<SVGGElement>(".city-marker .pop")];
  const plane = map.querySelector<SVGPathElement>(".plane")!;
  // GSAP calls a function value with (index, target).
  const length = (_: number, path: SVGPathElement) => path.getTotalLength();

  const flight = gsap.timeline({ paused: true, onComplete: () => (map.dataset.state = "done") });
  flight
    .set(reveals, { strokeDasharray: length, strokeDashoffset: length })
    .set(pops, { opacity: 0, scale: 0, transformOrigin: "50% 50%" })
    .set(plane, { opacity: 0 })
    .to(pops[0], { opacity: 1, scale: 1, duration: 0.4, ease: "back.out(2.6)" });
  reveals.forEach((reveal, i) => {
    const leg = `leg-${i}`;
    flight
      .add(leg)
      .set(plane, { opacity: 1 }, leg)
      .to(reveal, { strokeDashoffset: 0, duration: 1.1, ease: "power1.inOut" }, leg)
      .to(plane, { motionPath: { path: lines[i], align: lines[i], autoRotate: true, alignOrigin: [0.5, 0.5] }, duration: 1.1, ease: "power1.inOut" }, leg)
      .to(pops[i + 1], { opacity: 1, scale: 1, duration: 0.4, ease: "back.out(2.6)" }, ">-0.1");
  });
  flight.to(plane, { opacity: 0, duration: 0.3 }, "<");

  const play = () => {
    map.dataset.state = "playing";
    flight.restart();
  };
  // Back to the start once it is well out of view, so it plays again on the way back.
  const rewind = () => {
    flight.pause(0);
    map.dataset.state = "idle";
  };
  ScrollTrigger.create({ trigger: map, start: "top 85%", end: "bottom top", onEnter: play, onEnterBack: play, onLeave: rewind, onLeaveBack: rewind });
}
