/*
 * The site's behaviour, loaded on every page before /brand/pyramidal-logo.js (both are deferred, so they run in that
 * order).
 *
 * - On the home page, the header floats over the hero as three links; once the hero is scrolled past, it comes down
 *   as a white bar and its logo plays its entrance, the first time only.
 * - Blocks come up as they scroll into view (reveal.ts).
 */
import { initReveal } from "./reveal";

type LogoElement = HTMLElement & { enter?: () => Promise<void> };

function header() {
  const bar = document.querySelector<HTMLElement>(".site-header.over-hero");
  const hero = document.querySelector<HTMLElement>("[data-hero]");
  if (!bar || !hero || !("IntersectionObserver" in window)) return;
  const logo = bar.querySelector<LogoElement>("pyramidal-logo");
  let entered = false;
  new IntersectionObserver(
    ([entry]) => {
      const solid = !entry.isIntersecting;
      bar.classList.toggle("is-solid", solid);
      if (solid && !entered && logo) {
        entered = true;
        customElements.whenDefined("pyramidal-logo").then(() => logo.enter?.());
      }
    },
    { rootMargin: "-72px 0px 0px 0px" },
  ).observe(hero);
}

header();
initReveal();
