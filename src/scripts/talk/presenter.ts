/**
 * The talk's presenter: owns one number, the current beat, and applies it to the page.
 *
 * The beat contract (every scene component follows it):
 * - a scene is `<section class="scene" data-scene="<id>">`; the current one gets `data-active`,
 *   the others `inert` and `aria-hidden`;
 * - an element with `data-on="<beat>"` (and optionally `data-off="<beat>"`) gets
 *   `data-state="on"` from its on beat until its off beat, `data-state="off"` otherwise, and
 *   `data-now` on its on beat; the stylesheet (src/styles/talk.css) holds each state's look;
 * - a `<button data-goto="<beat>">` jumps to its beat and is pressed from that beat on;
 * - a scene may register a hook for its own motion (a path that reshapes, a token that rides).
 *
 * One beat forward animates, as the landing page's stories do (src/scripts/motion.ts): a GSAP
 * timeline fades out what leaves and fades and lifts in what arrives, and the scene's hook adds
 * its own tweens to the same timeline. Every tween clears its inline styles when it ends, so the
 * resting state is always the stylesheet's. Anything else (back, a jump, a reload) shows the
 * beat's end state at once: the running timeline is finished, and the class `instant` turns CSS
 * transitions off for two frames. The talk animates whatever the reduced-motion setting is, like
 * the landing page (Jawad's call: the motion is the story).
 * Keys: → / Space / PageDown next, ← / PageUp back, Home the first beat. The hash is the beat id.
 */
import { gsap } from "gsap";
import { MotionPathPlugin } from "gsap/MotionPathPlugin";
import { beatFromHash, isShown, step } from "../../lib/beats";

gsap.registerPlugin(MotionPathPlugin);

/**
 * A scene's own motion, run after every beat applied in that scene. `beat` is the beat's
 * timeline when the beat animates (add tweens to it, from time 0, ending with clearProps), and
 * null when it shows its end state at once (set that state, or leave it to the stylesheet).
 */
export type Hook = (scene: HTMLElement, beatId: string, beat: gsap.core.Timeline | null) => void;

/** How long an element takes to arrive, in seconds; leaving is quicker. */
const ARRIVE = 0.8;
const LEAVE = 0.4;

const hooks = new Map<string, Hook>();
let current = -1;
let running: gsap.core.Timeline | undefined;
let apply: ((index: number, animate: boolean) => void) | undefined;

/** Run `hook` after every beat applied in scene `sceneId` (also at once, if the talk is already there). */
export function registerHook(sceneId: string, hook: Hook): void {
  hooks.set(sceneId, hook);
  // Normally registered before the first beat is applied (see `begin`); a late hook catches up.
  if (apply && current >= 0) apply(current, false);
}

/** The talk's size unit in pixels (--u in talk.css): a hundredth of the largest 16:9 box that fits. */
export const unit = (stage: Element) => Math.min(stage.clientWidth / 100, (stage.clientHeight * 16) / 9 / 100);

/** Inline styles the generic motion writes, cleared at its end; SVG elements are only faded. */
const cleared = (el: Element) => (el instanceof SVGElement ? "opacity,visibility" : "opacity,visibility,transform");

/** Wire the presenter to the page's `.stage`. */
export function start(): void {
  const stage = document.querySelector<HTMLElement>(".stage");
  if (!stage) return;
  const ids = (stage.dataset.ids ?? "").split(" ").filter(Boolean);
  const lit = (stage.dataset.lit ?? "").split("|");
  const lastScene = stage.dataset.lastScene ?? "";
  const strip = stage.querySelector<HTMLElement>(".strip");
  const counter = stage.querySelector<HTMLElement>(".counter");
  const scenes = [...stage.querySelectorAll<HTMLElement>(".scene")];
  const timed = [...stage.querySelectorAll<HTMLElement | SVGElement>("[data-on]")];
  const buttons = [...stage.querySelectorAll<HTMLButtonElement>("button[data-goto]")];

  apply = (index, animate) => {
    current = index;
    const id = ids[index];
    const sceneId = id.split(".")[0];
    const instant = !animate;
    // A beat still in flight lands at once (its tweens render their end and clear their styles).
    running?.progress(1).kill();
    running = undefined;
    if (instant) for (const el of timed) gsap.set(el, { clearProps: cleared(el) });
    stage.classList.toggle("instant", instant);
    stage.dataset.beat = id;
    stage.dataset.scene = sceneId;
    for (const scene of scenes) {
      const active = scene.dataset.scene === sceneId;
      scene.toggleAttribute("data-active", active);
      scene.inert = !active;
      if (active) scene.removeAttribute("aria-hidden");
      else scene.setAttribute("aria-hidden", "true");
    }
    const arriving: (HTMLElement | SVGElement)[] = [];
    const leaving: (HTMLElement | SVGElement)[] = [];
    for (const el of timed) {
      const { on = "", off } = el.dataset;
      const was = el.dataset.state;
      el.dataset.state = isShown(on, off, index, ids) ? "on" : "off";
      el.toggleAttribute("data-now", on === id);
      if (instant || !el.closest(`.scene[data-scene="${sceneId}"]`)) continue;
      if (el.dataset.state === "on" && was !== "on") arriving.push(el);
      if (el.dataset.state === "off" && was === "on") leaving.push(el);
    }
    for (const button of buttons) {
      const at = ids.indexOf(button.dataset.goto ?? "");
      button.setAttribute("aria-pressed", String(at >= 0 && at <= index));
    }
    if (strip) strip.dataset.lit = lit[index] ?? "";
    if (counter) counter.textContent = sceneId === "0" ? "" : `${sceneId} / ${lastScene}`;
    history.replaceState(null, "", `#${id}`);
    const scene = scenes.find((s) => s.dataset.scene === sceneId);
    const beat = instant ? null : (running = gsap.timeline({ defaults: { ease: "power2.out" } }));
    if (scene) hooks.get(sceneId)?.(scene, id, beat);
    // The scene's own moves come first; the generic fade takes whatever they left alone.
    if (beat) generic(beat, stage, arriving, leaving);
    if (instant) requestAnimationFrame(() => requestAnimationFrame(() => stage.classList.remove("instant")));
  };

  /**
   * The generic part of a beat: what leaves fades out, then what arrives fades in, lifting if it
   * is HTML. Elements the scene's hook already moves on this beat are left to the hook.
   */
  const generic = (beat: gsap.core.Timeline, stage: HTMLElement, arriving: Element[], leaving: Element[]) => {
    const free = (el: Element) => beat.getTweensOf(el).length === 0;
    // An element that arrives with its parent moves with it, not on its own.
    const outer = arriving.filter((el) => free(el) && !arriving.some((other) => other !== el && other.contains(el)));
    leaving = leaving.filter(free);
    for (const el of leaving) {
      beat.fromTo(el, { autoAlpha: 1 }, { autoAlpha: 0, duration: LEAVE, ease: "power1.in", clearProps: cleared(el) }, 0);
    }
    const lift = 1.6 * unit(stage);
    outer.forEach((el, i) => {
      const from = el instanceof SVGElement ? { autoAlpha: 0 } : { autoAlpha: 0, y: lift };
      beat.from(el, { ...from, duration: ARRIVE, clearProps: cleared(el) }, (leaving.length ? LEAVE * 0.6 : 0) + i * 0.12);
    });
  };

  const go = (index: number) => {
    if (index === current) return;
    apply!(index, index === current + 1);
  };

  document.addEventListener("keydown", (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    let target: number;
    if (event.key === "ArrowRight" || event.key === " " || event.key === "PageDown") target = step(current, 1, ids.length);
    else if (event.key === "ArrowLeft" || event.key === "PageUp") target = step(current, -1, ids.length);
    else if (event.key === "Home") target = 0;
    else return;
    // Also keeps Space and PageDown from scrolling, or from clicking a focused live button.
    event.preventDefault();
    // A held key or an auto-repeating clicker still moves one beat per press.
    if (event.repeat) return;
    go(target);
  });

  for (const button of buttons) {
    button.addEventListener("click", () => {
      const at = ids.indexOf(button.dataset.goto ?? "");
      if (at >= 0) go(at);
    });
  }

  window.addEventListener("hashchange", () => apply!(beatFromHash(location.hash, ids), false));

  // A fresh start at the first beat plays it (the name types itself); a resume shows its end state.
  // Deferred until the document is parsed, so every scene's script has registered its hook.
  const begin = () => {
    const first = beatFromHash(location.hash, ids);
    apply!(first, first === 0);
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", begin, { once: true });
  else window.setTimeout(begin, 0);
}
