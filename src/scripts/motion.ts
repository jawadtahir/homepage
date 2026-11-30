/**
 * The stack's motion. Every figure is drawn in its final frame (see figures/Figure.astro); this
 * module only adds the story on top, so a visitor without JavaScript, or whose script fails,
 * still sees complete figures. It runs for every visitor, including those who ask for reduced
 * motion (Jawad's call: the figures are the story).
 *
 * GSAP writes styles through the CSSOM (`el.style.x = …`), which the site's
 * Content-Security-Policy (`style-src 'self'`) allows; it adds no inline <style> or style="".
 */
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

const stepOf = (el: Element, name: "step" | "until") => Number((el as HTMLElement | SVGElement).dataset[name]);

/**
 * A paused timeline, one second long, that plays a figure's story from its markup: `.step`
 * elements fade in at their `data-step` (a `data-draw` one is also drawn along its stroke), and
 * `.transient` elements show from `data-step` to `data-until`, and `.interrupted` ones (drawn
 * visible) hide over the same span. Steps are spread evenly, so the
 * two figures of a scene play side by side whatever their number of steps.
 */
export function stepTimeline(figure: Element): gsap.core.Timeline {
  const steps = [...figure.querySelectorAll(".step")];
  const transients = [...figure.querySelectorAll(".transient")];
  const interrupted = [...figure.querySelectorAll(".interrupted")];
  const spans = [...transients, ...interrupted];
  const count = Math.max(1, ...steps.map((el) => stepOf(el, "step")), ...spans.map((el) => stepOf(el, "until")));
  const at = (n: number) => (n - 1) / count;
  const length = 0.6 / count;
  const timeline = gsap.timeline({ paused: true, defaults: { ease: "none" } });

  for (const el of steps) {
    timeline.fromTo(el, { opacity: 0 }, { opacity: 1, duration: length }, at(stepOf(el, "step")));
    if (el.hasAttribute("data-draw") && el instanceof SVGGeometryElement) {
      const total = el.getTotalLength();
      timeline.fromTo(el, { strokeDasharray: total, strokeDashoffset: total }, { strokeDashoffset: 0, duration: length }, at(stepOf(el, "step")));
    }
  }
  for (const el of transients) {
    timeline.fromTo(el, { opacity: 0 }, { opacity: 1, duration: length / 2 }, at(stepOf(el, "step")));
    timeline.to(el, { opacity: 0, duration: length / 2 }, at(stepOf(el, "until")));
  }
  for (const el of interrupted) {
    timeline.fromTo(el, { opacity: 1 }, { opacity: 0, duration: length / 2, immediateRender: false }, at(stepOf(el, "step")));
    timeline.to(el, { opacity: 1, duration: length / 2 }, at(stepOf(el, "until")));
  }
  // Pad to exactly one second, so a figure whose last step is short still ends at the scene's end.
  timeline.set({}, {}, 1);
  return timeline;
}

/** Mark one layer of the gauge as the one on screen. */
function markGauge(id: string | null) {
  for (const item of document.querySelectorAll<HTMLElement>(".gauge li[data-layer]")) {
    const active = item.dataset.layer === id;
    item.classList.toggle("is-active", active);
    const link = item.querySelector("a");
    if (active) link?.setAttribute("aria-current", "true");
    else link?.removeAttribute("aria-current");
  }
}

/** Each scene's triggers, for the test hook below. Rebuilt with the stack. */
const sceneTriggers = new Map<HTMLElement, ScrollTrigger[]>();

/**
 * Records each scene's scroll range, in px from the top, as `data-scroll-start` and
 * `data-scroll-end`: a documented hook for the tests (tests/motion.spec.ts).
 */
function recordRanges() {
  for (const [scene, triggers] of sceneTriggers) {
    scene.dataset.scrollStart = String(Math.round(Math.min(...triggers.map((t) => t.start))));
    scene.dataset.scrollEnd = String(Math.round(Math.max(...triggers.map((t) => t.end))));
  }
}

/** Marks the layer whose scene is playing, or was the last to start. */
function markCurrent() {
  const y = window.scrollY;
  let current: string | null = null;
  for (const [scene] of sceneTriggers) if (Number(scene.dataset.scrollStart) <= y + 1) current = scene.dataset.layer ?? null;
  markGauge(current);
}

/**
 * Where a link to a scene should land: a pinned scene at the end of its pin, so it shows its
 * finished figures with the scene in place; `null` for any other scene, which lands at its top
 * as the browser would put it.
 */
function landingFor(scene: HTMLElement): number | null {
  const [trigger] = sceneTriggers.get(scene) ?? [];
  return trigger?.pin ? trigger.end - 1 : null;
}

/**
 * Builds every scene's triggers. A scene that fits the screen is pinned while both its figures
 * play side by side. A taller one scrolls normally, and each figure plays as it passes, so on
 * a phone, where the halves are stacked, the research figure is not half played on arrival.
 */
function buildStack() {
  sceneTriggers.clear();
  for (const scene of document.querySelectorAll<HTMLElement>(".scene[data-layer]")) {
    const figures = [...scene.querySelectorAll("figure.fig")];
    if (scene.offsetHeight <= window.innerHeight - 48) {
      const story = gsap.timeline({ defaults: { ease: "none" } });
      for (const figure of figures) story.add(stepTimeline(figure).play(), 0);
      sceneTriggers.set(scene, [
        ScrollTrigger.create({ trigger: scene, start: "top 24px", end: "+=100%", pin: true, scrub: true, animation: story }),
      ]);
    } else {
      sceneTriggers.set(scene, figures.map((figure) =>
        ScrollTrigger.create({ trigger: figure, start: "top 80%", end: "bottom 40%", scrub: true, animation: stepTimeline(figure).play() }),
      ));
    }
  }
  // The gauge marks the last scene whose scroll range has begun, so exactly one layer is marked
  // at a time and a scene stays marked through its pin and until the next one starts.
  ScrollTrigger.create({ trigger: ".scenes", start: "top bottom", end: "bottom top", onUpdate: markCurrent, onRefresh: markCurrent });
  recordRanges();
}

/**
 * Plays the stack: each scene's two figures scrub with the scroll, scenes that fit the screen
 * pin while they play, and the gauge marks the layer on screen. Rebuilt after a resize, since
 * whether a scene fits depends on the screen. A page opened at a `#layer-…` link (or any
 * anchor) is scrolled back to it once the pins have changed the page's length.
 */
export function initStack(): void {
  if (!document.querySelector(".scene[data-layer]")) return;
  ScrollTrigger.addEventListener("refresh", () => {
    recordRanges();
    markCurrent();
  });
  let context = gsap.context(buildStack);

  let timer: number | undefined;
  let width = window.innerWidth;
  let height = window.innerHeight;
  window.addEventListener("resize", () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      if (window.innerWidth === width && window.innerHeight === height) return;
      [width, height] = [window.innerWidth, window.innerHeight];
      context.revert();
      context = gsap.context(buildStack);
      ScrollTrigger.refresh();
    }, 150);
  });

  // Links to a pinned scene (the gauge, a shared #layer-… link) land at the end of its pin.
  document.addEventListener("click", (event) => {
    const link = (event.target as Element).closest<HTMLAnchorElement>('a[href^="#layer-"]');
    const scene = link && document.getElementById(link.hash.slice(1));
    const y = scene && landingFor(scene);
    if (y === null || y === undefined || !link) return;
    event.preventDefault();
    history.pushState(null, "", link.hash);
    window.scrollTo({ top: y });
  });
  // A page opened at an anchor is scrolled back to it once the pins have changed its length:
  // after load, when ScrollTrigger has refreshed and the browser has made its own jump.
  const target = window.location.hash && document.getElementById(decodeURIComponent(window.location.hash.slice(1)));
  if (target) {
    const back = () => requestAnimationFrame(() => {
      const y = target.matches(".scene") ? landingFor(target) : null;
      if (y === null) target.scrollIntoView({ behavior: "instant" });
      else window.scrollTo({ top: y, behavior: "instant" });
    });
    if (document.readyState === "complete") back();
    else window.addEventListener("load", back, { once: true });
  }
}

/** Lights one hero layer (or none) and shows one ticker step. */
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
  const index = (id: string) => layers.findIndex((el) => el.dataset.layer === id);
  // Which ticker step starts at which layer, on the way down; the last step is the way back.
  const stepAt = new Map([[0, 0], [index("data"), 1], [index("hardware"), 2]]);
  // The dot's offset from its resting place beside the top layer, to sit beside layer i.
  const yOf = (i: number) => () => layers[i].offsetTop + layers[i].offsetHeight / 2 - (layers[0].offsetTop + layers[0].offsetHeight / 2);

  figure.classList.add("is-playing");
  const loop = gsap.timeline({ repeat: -1, paused: true, defaults: { ease: "power1.inOut" } });
  let step = 0;
  layers.forEach((_, i) => {
    loop.to(dot, { y: yOf(i), duration: i === 0 ? 0.01 : 0.45 });
    loop.call(() => {
      step = stepAt.get(i) ?? step;
      lightHero(layers, ticker, i, step);
    });
    loop.to({}, { duration: i === layers.length - 1 ? 0.9 : 0.25 });
  });
  for (let i = layers.length - 2; i >= 0; i--) {
    loop.to(dot, { y: yOf(i), duration: 0.22 });
    loop.call(() => lightHero(layers, ticker, i, ticker.length - 1));
  }
  loop.to({}, { duration: 1.2 });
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
