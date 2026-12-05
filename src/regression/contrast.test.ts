// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * Accessibility regression: the design tokens must keep meeting WCAG 2.2 AA contrast in both themes.
 * These read the real `tokens.css`, so changing a color in a way that breaks contrast fails the build.
 * (Text needs 4.5:1; borders, focus rings and other UI parts need 3:1.)
 */

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");
const tokensCss = read("../design-system/tokens.css").replace(/\/\*[\s\S]*?\*\//g, "");

type Vars = Record<string, string>;
const light: Vars = {};
const dark: Vars = {};
for (const [, selector, body] of tokensCss.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
  const target = selector.includes('data-theme="dark"') ? dark : selector.trim() === ":root" ? light : null;
  if (!target) continue;
  for (const [, name, value] of body.matchAll(/--([\w-]+)\s*:\s*([^;]+);/g)) target[name] = value.trim();
}
const themes: Record<string, Vars> = { light, dark: { ...light, ...dark } }; // dark only overrides some tokens

type RGB = [number, number, number];
type RGBA = [number, number, number, number];

function resolve(vars: Vars, name: string): string {
  const value = vars[name];
  if (value === undefined) throw new Error(`Token --${name} is not defined`);
  const ref = value.match(/^var\(--([\w-]+)\)$/);
  return ref ? resolve(vars, ref[1]) : value;
}

function parseColor(value: string): RGBA {
  const hex = value.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (hex) {
    const h = hex[1].length === 3 ? [...hex[1]].map((c) => c + c).join("") : hex[1];
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16), 1];
  }
  const rgba = value.match(/^rgba?\(\s*(\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\s*\)$/);
  if (rgba) return [Number(rgba[1]), Number(rgba[2]), Number(rgba[3]), rgba[4] === undefined ? 1 : Number(rgba[4])];
  throw new Error(`Cannot read color "${value}"`);
}

const over = ([r, g, b, a]: RGBA, [br, bg, bb]: RGB): RGB => [
  r * a + br * (1 - a),
  g * a + bg * (1 - a),
  b * a + bb * (1 - a),
];

function luminance([r, g, b]: RGB) {
  const channel = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function ratio(a: RGB, b: RGB) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** A token's color as it looks on top of `backdrop` (a token name; only matters for see-through colors). */
function colorOf(vars: Vars, token: string, backdrop = "surface"): RGB {
  const rgba = parseColor(resolve(vars, token));
  if (rgba[3] === 1) return [rgba[0], rgba[1], rgba[2]];
  const [r, g, b] = parseColor(resolve(vars, backdrop));
  return over(rgba, [r, g, b]);
}

// [foreground, background, minimum ratio, optional backdrop for a see-through background]
type Pair = [string, string, number, string?];
const TEXT = 4.5;
const UI = 3;

const pairs: Pair[] = [
  // Body and muted text on every surface it sits on
  ["text", "page-bg", TEXT],
  ["text", "surface", TEXT],
  ["text", "surface-subtle", TEXT],
  ["text", "surface-hover", TEXT],
  ["text", "focus-fill", TEXT], // a focused field
  ["text-muted", "page-bg", TEXT],
  ["text-muted", "surface", TEXT],
  ["text-muted", "surface-subtle", TEXT], // the grey board columns, inactive tabs
  ["text-muted", "surface-hover", TEXT],
  // Buttons
  ["on-primary", "primary", TEXT],
  ["on-primary", "primary-hover", TEXT],
  ["on-accent", "accent", TEXT],
  ["on-accent", "accent-hover", TEXT],
  ["on-avatar", "avatar-bg", TEXT],
  // Links and errors
  ["link", "surface", TEXT],
  ["link", "surface-subtle", TEXT],
  ["danger", "surface", TEXT],
  ["danger", "danger-bg", TEXT, "surface"], // error text on its tinted banner, in a dialog
  ["danger", "danger-bg", TEXT, "page-bg"], // ... and on the page
  // Badges and messages
  ["tone-high-fg", "tone-high-bg", TEXT],
  ["tone-medium-fg", "tone-medium-bg", TEXT],
  ["tone-low-fg", "tone-low-bg", TEXT],
  ["tone-success-fg", "tone-success-bg", TEXT],
  ["tone-medium-fg", "surface", TEXT], // "due soon" text on a card
  ["toast-action", "toast-bg", TEXT],
  // Parts of the interface that must be visible (1.4.11)
  ["border-input", "surface", UI], // the edge of a text field
  ["border-input", "page-bg", UI],
  ["focus-ring", "surface", UI],
  ["focus-ring", "page-bg", UI],
];

describe.each(Object.keys(themes))("%s theme contrast (accessibility regression)", (theme) => {
  it.each(pairs)("%s on %s is at least %d:1", (fg, bg, min, backdrop) => {
    const vars = themes[theme];
    const actual = ratio(colorOf(vars, fg), colorOf(vars, bg, backdrop));
    expect(actual, `--${fg} on --${bg}${backdrop ? ` (over --${backdrop})` : ""}`).toBeGreaterThanOrEqual(min);
  });
});

describe("the styles that rely on those tokens", () => {
  const field = read("../design-system/components/Field.css");
  const iconButton = read("../design-system/components/IconButton.css");
  const base = read("../design-system/base.css");
  const toast = read("../design-system/components/Toast.css");

  it("form fields use the visible border token, not the faint divider one", () => {
    const control = field.match(/\.ds-control\s*\{[^}]*\}/)![0];
    expect(control).toContain("var(--border-input)");
    expect(control).not.toMatch(/border:[^;]*var\(--border\)/);
  });

  it("icon buttons are at least 24px square (WCAG 2.5.8)", () => {
    const width = Number(iconButton.match(/min-width:\s*(\d+)px/)?.[1]);
    const height = Number(iconButton.match(/min-height:\s*(\d+)px/)?.[1]);
    expect(width).toBeGreaterThanOrEqual(24);
    expect(height).toBeGreaterThanOrEqual(24);
  });

  it("respects the reduce-motion setting", () => {
    expect(base).toMatch(/@media \(prefers-reduced-motion: reduce\)/);
  });

  it("keeps a focus ring visible in Windows high-contrast mode", () => {
    expect(field).toMatch(/\.ds-control:focus\s*\{[^}]*outline:\s*2px solid transparent/);
  });

  it("pauses the toast's countdown animation while it is hovered or focused", () => {
    expect(toast).toMatch(/\.ds-toast:hover[\s\S]*animation-play-state:\s*paused/);
    expect(toast).toMatch(/\.ds-toast:focus-within/);
  });

  it("hides text for screen readers only with a visually-hidden class", () => {
    expect(base).toMatch(/\.visually-hidden\s*\{[^}]*clip:/);
  });
});
