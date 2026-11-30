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
 * `.transient` elements show from `data-step` to `data-until`. Steps are spread evenly, so the
 * two figures of a scene play side by side whatever their number of steps.
 */
export function stepTimeline(figure: Element): gsap.core.Timeline {
  const steps = [...figure.querySelectorAll(".step")];
  const transients = [...figure.querySelectorAll(".transient")];
  const count = Math.max(1, ...steps.map((el) => stepOf(el, "step")), ...transients.map((el) => stepOf(el, "until")));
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
  // The gauge marks a scene from when its top passes 80% of the screen (before its first figure
  // starts) until its bottom does, so exactly one layer is marked at a time. These are created
  // after the pins, so their positions include the pins' spacers.
  for (const scene of document.querySelectorAll<HTMLElement>(".scene[data-layer]")) {
    ScrollTrigger.create({
      trigger: scene.parentElement?.classList.contains("pin-spacer") ? scene.parentElement : scene,
      start: "top 80%",
      end: "bottom 80%",
      onToggle: (self) => {
        if (self.isActive) markGauge(scene.dataset.layer ?? null);
      },
    });
  }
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
  ScrollTrigger.addEventListener("refresh", recordRanges);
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

  const target = window.location.hash && document.getElementById(decodeURIComponent(window.location.hash.slice(1)));
  if (target) {
    ScrollTrigger.addEventListener("refresh", function back() {
      ScrollTrigger.removeEventListener("refresh", back);
      target.scrollIntoView({ behavior: "instant" });
    });
  }
}
