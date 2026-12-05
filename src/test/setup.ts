import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, vi } from "vitest";
import { cleanup } from "@testing-library/react";
import { fake } from "./fakeSupabase";

// Every test file talks to the in-memory fake, never to the real Supabase project. The app imports
// its client from here, so swapping this one module covers every screen and helper.
vi.mock("../lib/supabase", async () => {
  const { fake } = await import("./fakeSupabase");
  return { supabase: fake.client };
});

// Safety net: if any code path tried to reach a real server, fail loudly instead of quietly succeeding.
vi.stubGlobal("fetch", () => {
  throw new Error("Tests must not make network requests. Use the fake Supabase client in src/test/fakeSupabase.ts.");
});
vi.stubGlobal(
  "WebSocket",
  class {
    constructor() {
      throw new Error("Tests must not open WebSocket connections.");
    }
  }
);

if (typeof window !== "undefined") {
  // jsdom has no matchMedia (the theme switch reads the system color scheme with it).
  window.matchMedia = (query: string) =>
    ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }) as MediaQueryList;
}

beforeEach(() => {
  fake.reset();
});

afterEach(() => {
  if (typeof document !== "undefined") {
    cleanup();
    document.title = "";
    document.querySelectorAll('meta[name="robots"]').forEach((m) => m.remove());
    document.documentElement.removeAttribute("data-theme");
    localStorage.clear();
  }
  vi.useRealTimers();
});
