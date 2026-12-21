/**
 * The talk's presenter: owns one number, the current beat, and applies it to the page.
 *
 * The beat contract (every scene component follows it):
 * - a scene is `<section class="scene" data-scene="<id>">`; the current one gets `data-active`,
 *   the others `inert` and `aria-hidden`;
 * - an element with `data-on="<beat>"` (and optionally `data-off="<beat>"`) gets
 *   `data-state="on"` from its on beat until its off beat, `data-state="off"` otherwise, and
 *   `data-now` on its on beat; CSS (src/styles/talk.css) does the motion;
 * - a `<button data-goto="<beat>">` jumps to its beat and is pressed from that beat on;
 * - a scene may register a hook for what CSS cannot do (SMIL particles, typing).
 *
 * One beat forward animates; anything else (back, a jump, a reload, reduced motion) shows the
 * beat's end state at once, by setting the class `instant` on the stage for two frames.
 * Keys: → / Space / PageDown next, ← / PageUp back, Home the first beat. The hash is the beat id.
 */
import { beatFromHash, isShown, step } from "../../lib/beats";

export type Hook = (scene: HTMLElement, beatId: string, animate: boolean) => void;

const hooks = new Map<string, Hook>();
const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
let current = -1;
let apply: ((index: number, animate: boolean) => void) | undefined;

/** Run `hook` after every beat applied in scene `sceneId` (also at once, if the talk is already there). */
export function registerHook(sceneId: string, hook: Hook): void {
  hooks.set(sceneId, hook);
  // Normally registered before the first beat is applied (see `begin`); a late hook catches up.
  if (apply && current >= 0) apply(current, false);
}

/** Whether the visitor asked for reduced motion: hooks then show end states only. */
export const prefersReducedMotion = () => reduced.matches;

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
    const instant = !animate || reduced.matches;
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
    for (const el of timed) {
      const { on = "", off } = el.dataset;
      el.dataset.state = isShown(on, off, index, ids) ? "on" : "off";
      el.toggleAttribute("data-now", on === id);
    }
    for (const button of buttons) {
      const at = ids.indexOf(button.dataset.goto ?? "");
      button.setAttribute("aria-pressed", String(at >= 0 && at <= index));
    }
    if (strip) strip.dataset.lit = lit[index] ?? "";
    if (counter) counter.textContent = sceneId === "0" ? "" : `${sceneId} / ${lastScene}`;
    history.replaceState(null, "", `#${id}`);
    const scene = scenes.find((s) => s.dataset.scene === sceneId);
    if (scene) hooks.get(sceneId)?.(scene, id, !instant);
    if (instant) requestAnimationFrame(() => requestAnimationFrame(() => stage.classList.remove("instant")));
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
