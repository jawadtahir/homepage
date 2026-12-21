/**
 * The talk's motion vocabulary: small helpers that add one kind of move to a beat's GSAP
 * timeline (see Hook in presenter.ts). Every move starts from a hidden or undrawn state, ends on
 * the stylesheet's resting state, and clears the inline styles it wrote, so a beat shown at once
 * (a jump, a reload) looks the same as one that played.
 *
 * Times (`at`) are seconds from the start of the beat. SVG elements are moved through GSAP's
 * transform attribute; no element of the talk has an authored transform, so clearing it is safe.
 */
import { gsap } from "gsap";

type Targets = Element | Element[] | NodeListOf<Element> | null;

const list = (targets: Targets): Element[] => (targets === null ? [] : targets instanceof Element ? [targets] : [...targets]);

/** A path's length in its dash units: 1 when it sets pathLength="1", its real length otherwise. */
const lengthOf = (path: Element) =>
  path.hasAttribute("pathLength") ? Number(path.getAttribute("pathLength")) : (path as SVGGeometryElement).getTotalLength();

/** The talk's colours, read from the stylesheet (e.g. "--t-bench"). */
export const colour = (name: string) => getComputedStyle(document.querySelector(".stage")!).getPropertyValue(name).trim();

/** Bind the helpers to one beat's timeline and the stage's unit (`u` pixels). */
export function moves(beat: gsap.core.Timeline, u: number) {
  return {
    /** Lines draw themselves from their start, one after another by `stagger`. */
    draw(targets: Targets, at: number, duration = 1.2, stagger = 0.15) {
      list(targets).forEach((path, i) => {
        const length = lengthOf(path);
        beat.fromTo(
          path,
          { strokeDasharray: length, strokeDashoffset: length },
          // autoRound off: GSAP rounds px values, which would make a length of 1 jump, not draw.
          { strokeDashoffset: 0, duration, ease: "power1.inOut", autoRound: false, clearProps: "strokeDasharray,strokeDashoffset" },
          at + i * stagger,
        );
      });
    },
    /** Boxes and marks pop in from smaller, with a little overshoot. */
    pop(targets: Targets, at: number, stagger = 0.12, scale = 0.6) {
      const els = list(targets);
      if (els.length)
        beat.from(els, { opacity: 0, scale, transformOrigin: "50% 50%", duration: 0.55, stagger, ease: "back.out(1.7)", clearProps: "opacity,transform" }, at);
    },
    /** Lines of text rise into place. */
    rise(targets: Targets, at: number, stagger = 0.12) {
      const els = list(targets);
      if (els.length) beat.from(els, { opacity: 0, y: 1.4 * u, duration: 0.7, stagger, ease: "power2.out", clearProps: "opacity,transform" }, at);
    },
    /** Elements slide in from the side: `from` is in units, negative from the left. */
    slide(targets: Targets, at: number, from: number, stagger = 0.12) {
      const els = list(targets);
      if (els.length) beat.from(els, { opacity: 0, x: from * u, duration: 0.8, stagger, ease: "power3.out", clearProps: "opacity,transform" }, at);
    },
    /** Elements fade in where they are. */
    fade(targets: Targets, at: number, duration = 0.6) {
      const els = list(targets);
      if (els.length) beat.from(els, { opacity: 0, duration, ease: "power1.out", clearProps: "opacity" }, at);
    },
    /** Bars grow from their base: "x" from the left, "y" from the bottom. */
    grow(targets: Targets, at: number, axis: "x" | "y", stagger = 0.12, duration = 1.1) {
      const els = list(targets);
      const from = axis === "x" ? { scaleX: 0, transformOrigin: "0% 50%" } : { scaleY: 0, transformOrigin: "50% 100%" };
      if (els.length) beat.from(els, { ...from, duration, stagger, ease: "power3.out", clearProps: "transform" }, at);
    },
    /**
     * Numbers count up to their value, keeping its decimals and the text around it
     * ("17.6 min" counts 0.0 … 17.6). At the end the original text is put back exactly.
     */
    count(targets: Targets, at: number, duration = 1.1, stagger = 0.12) {
      list(targets).forEach((el, i) => {
        const text = el.textContent ?? "";
        const match = /\d+(?:\.(\d+))?/.exec(text);
        if (!match) return;
        const value = Number(match[0]);
        const decimals = match[1]?.length ?? 0;
        const counter = { n: 0 };
        const show = () => {
          el.textContent = text.slice(0, match.index) + counter.n.toFixed(decimals) + text.slice(match.index + match[0].length);
        };
        beat.to(counter, { n: value, duration, ease: "power2.out", onStart: show, onUpdate: show, onComplete: () => (el.textContent = text) }, at + i * stagger);
        // Before the count starts the number already reads 0.
        beat.call(show, [], 0);
      });
    },
    /** Elements leave (fade out, drifting by `y` units): for what the stylesheet hides at once. */
    leave(targets: Targets, at: number, y = 0, stagger = 0.08) {
      const els = list(targets);
      if (els.length)
        beat.fromTo(els, { autoAlpha: 1, y: 0 }, { autoAlpha: 0, y: y * u, duration: 0.45, stagger, ease: "power1.in", clearProps: "opacity,visibility,transform" }, at);
    },
    /** Elements arrive from `y` units below (negative: above), as their old ones leave. */
    enter(targets: Targets, at: number, y = 1.2, stagger = 0.1) {
      const els = list(targets);
      if (els.length) beat.from(els, { opacity: 0, y: y * u, duration: 0.6, stagger, ease: "power2.out", clearProps: "opacity,transform" }, at);
    },
    /** A dot flies along a path, showing only while it flies. */
    ride(dot: Element | null, path: Element | null, at: number, duration = 1.2) {
      if (!dot || !path) return;
      beat.set(dot, { opacity: 1 }, at);
      beat.fromTo(
        dot,
        { motionPath: { path: path as SVGPathElement, align: path as SVGPathElement, alignOrigin: [0.5, 0.5], start: 0, end: 0 } },
        { motionPath: { path: path as SVGPathElement, align: path as SVGPathElement, alignOrigin: [0.5, 0.5], start: 0, end: 1 }, duration, ease: "power1.inOut" },
        at,
      );
      beat.set(dot, { clearProps: "opacity,transform" }, at + duration);
    },
  };
}
