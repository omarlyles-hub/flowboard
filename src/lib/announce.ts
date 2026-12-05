/**
 * Speak a short status message to screen readers (WCAG 4.1.3) without moving focus.
 * The live region is created once, outside the React root, so it keeps working while a
 * dialog has made the rest of the app inert.
 */
let region: HTMLElement | null = null;

function ensureRegion(): HTMLElement | null {
  if (typeof document === "undefined") return null;
  if (!region) {
    region = document.createElement("div");
    region.setAttribute("aria-live", "polite");
    region.setAttribute("aria-atomic", "true");
    region.className = "visually-hidden";
    document.body.appendChild(region);
  }
  return region;
}

// Create it at load so it already exists when the first message arrives.
ensureRegion();

export function announce(message: string) {
  const el = ensureRegion();
  if (!el) return;
  // Clear first so repeating the same message is announced again.
  el.textContent = "";
  window.setTimeout(() => {
    el.textContent = message;
  }, 50);
}
