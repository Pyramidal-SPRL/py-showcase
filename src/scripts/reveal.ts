/*
 * Blocks marked [data-reveal] bring their children up one after the other when they scroll into
 * view (global.css, "reveal"). The page is marked html.reveal only here, so without this script
 * nothing is hidden; a block already on screen when the script starts is shown at once, so that
 * nothing visible disappears. With "reduce motion", the CSS shows everything as it is.
 */
export function initReveal() {
  const blocks = [...document.querySelectorAll<HTMLElement>("[data-reveal]")];
  if (!blocks.length || !("IntersectionObserver" in window)) return;
  for (const block of blocks) {
    [...block.children].forEach((child, i) => (child as HTMLElement).style.setProperty("--i", String(i)));
    const r = block.getBoundingClientRect();
    if (r.top < window.innerHeight && r.bottom > 0) block.classList.add("is-in");
  }
  document.documentElement.classList.add("reveal");
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        e.target.classList.add("is-in");
        io.unobserve(e.target);
      }
    },
    { rootMargin: "0px 0px -12% 0px" },
  );
  for (const block of blocks) if (!block.classList.contains("is-in")) io.observe(block);
}
