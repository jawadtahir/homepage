/**
 * Types the hero's headline like a terminal: on load the cursor writes it out, one character at
 * a time, then blinks a few times at the end and stays (the CSS cursor in Hero.astro).
 *
 * The headline is complete in the page throughout: each character is wrapped in a span that is
 * only hidden (visibility), so the text never reflows while it is typed, and the heading keeps
 * its full name for screen readers (aria-label) while its characters are in pieces. Once typed,
 * the original text is put back. Without the script, the headline is simply there.
 *
 * It is skipped for visitors who ask for reduced motion (the message matters more than the
 * effect), and when the headline is not on screen at load (a link into the page, a reload
 * further down).
 */
const START = 450; // ms before the first character, so the page has settled
const CHAR = 26; // ms per character
const JITTER = 18; // ms of random variation per character, so it reads as typed
const PAUSE = 220; // ms extra after a comma or a full stop

export function typeHeadline(h1: HTMLElement | null): void {
  if (!h1 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const box = h1.getBoundingClientRect();
  if (box.bottom < 0 || box.top > window.innerHeight) return;

  const text = h1.textContent ?? "";
  const original = [...h1.childNodes].map((node) => node.cloneNode(true));
  const chars: HTMLSpanElement[] = [];
  const split = (parent: Node) => {
    for (const node of [...parent.childNodes]) {
      if (node.nodeType !== Node.TEXT_NODE) {
        split(node);
        continue;
      }
      const pieces = document.createDocumentFragment();
      for (const ch of node.textContent ?? "") {
        const span = document.createElement("span");
        span.className = "tw";
        span.textContent = ch;
        pieces.append(span);
        chars.push(span);
      }
      node.replaceWith(pieces);
    }
  };

  h1.setAttribute("aria-label", text);
  split(h1);
  h1.classList.add("is-typing");
  const cursor = document.createElement("span");
  cursor.className = "tw-cursor";
  cursor.textContent = "\u2588"; // a full block, drawn as a character on the line (Hero.astro)
  cursor.setAttribute("aria-hidden", "true");
  chars[0]?.before(cursor);

  let i = 0;
  const done = () => {
    h1.replaceChildren(...original);
    h1.removeAttribute("aria-label");
    h1.classList.remove("is-typing");
    h1.dataset.typed = "true";
  };
  const next = () => {
    if (i >= chars.length) return done();
    const ch = chars[i];
    ch.classList.add("is-typed");
    ch.after(cursor);
    i++;
    const pause = /[,.]/.test(ch.textContent ?? "") ? PAUSE : 0;
    window.setTimeout(next, CHAR + Math.random() * JITTER + pause);
  };
  // Start once the headline's font has loaded (or after a second at most), so the text does not
  // change shape while it is typed.
  const fonts = document.fonts?.ready ?? Promise.resolve();
  Promise.race([fonts, new Promise((resolve) => window.setTimeout(resolve, 1000))]).then(() => window.setTimeout(next, START));
}
