// @vitest-environment node
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { JSDOM } from "jsdom";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { build } from "vite";

/**
 * SEO and semantics regression tests: the page crawlers and link previews see before any
 * JavaScript runs, the files that ship alongside it, and what the build adds when a site address is set.
 */

const root = fileURLToPath(new URL("../..", import.meta.url));
const html = readFileSync(join(root, "index.html"), "utf8");
const doc = new JSDOM(html).window.document;
const meta = (selector: string) => doc.querySelector<HTMLMetaElement>(selector)?.getAttribute("content") ?? null;

describe("index.html, as a crawler or link preview sees it (no JavaScript)", () => {
  it("has a descriptive title that is short enough not to be cut off", () => {
    const title = doc.title;
    expect(title).toBe("Flowboard – Simple Kanban task boards");
    expect(title.length).toBeLessThanOrEqual(60);
  });

  it("has a meta description of a useful length", () => {
    const description = meta('meta[name="description"]')!;
    expect(description.length).toBeGreaterThanOrEqual(100);
    expect(description.length).toBeLessThanOrEqual(160);
    expect(description).toMatch(/Kanban/);
  });

  it("allows indexing (the signed-in app turns this off at run time)", () => {
    expect(meta('meta[name="robots"]')).toBe("index, follow");
  });

  it("declares its language, viewport and colors", () => {
    expect(doc.documentElement.lang).toBe("en");
    expect(meta('meta[name="viewport"]')).toContain("width=device-width");
    expect(meta('meta[name="color-scheme"]')).toBe("light dark");
    expect(doc.querySelectorAll('meta[name="theme-color"]')).toHaveLength(2);
  });

  it("has Open Graph and Twitter tags for link previews", () => {
    expect(meta('meta[property="og:type"]')).toBe("website");
    expect(meta('meta[property="og:site_name"]')).toBe("Flowboard");
    expect(meta('meta[property="og:title"]')).toBeTruthy();
    expect(meta('meta[property="og:description"]')).toBeTruthy();
    expect(meta('meta[name="twitter:title"]')).toBeTruthy();
    expect(meta('meta[name="twitter:description"]')).toBeTruthy();
  });

  it("does not hard-code any absolute address (those come from VITE_SITE_URL at build time)", () => {
    for (const selector of ['meta[property="og:url"]', 'meta[property="og:image"]', 'link[rel="canonical"]']) {
      expect(doc.querySelector(selector), selector).toBeNull();
    }
  });

  it("links a favicon and a touch icon", () => {
    expect(doc.querySelector('link[rel="icon"]')?.getAttribute("href")).toBe("/favicon.svg");
    expect(doc.querySelector('link[rel="apple-touch-icon"]')?.getAttribute("href")).toBe("/apple-touch-icon.png");
  });

  it("has valid structured data that says only true things", () => {
    const json = JSON.parse(doc.querySelector('script[type="application/ld+json"]')!.textContent!);
    expect(json["@context"]).toBe("https://schema.org");
    expect(json["@type"]).toBe("SoftwareApplication");
    expect(json.name).toBe("Flowboard");
    // No made-up price, rating or review: none of those exist.
    for (const invented of ["offers", "aggregateRating", "review", "price"]) expect(json).not.toHaveProperty(invented);
  });

  it("has real, crawlable content inside the page before the app loads: one heading, a main landmark, text", () => {
    const rootEl = doc.getElementById("root")!;
    expect(rootEl.querySelector("main")).not.toBeNull();
    expect(rootEl.querySelectorAll("h1")).toHaveLength(1);
    expect(rootEl.querySelector("h1")!.textContent).toBe("Flowboard");
    expect(rootEl.querySelectorAll("h2").length).toBeGreaterThanOrEqual(2);
    expect(rootEl.textContent!.replace(/\s+/g, " ").length).toBeGreaterThan(400);
    expect(rootEl.textContent).toMatch(/Backlog, In Progress, In Review and Done/);
  });
});

describe("files that ship with the site", () => {
  it.each(["favicon.svg", "apple-touch-icon.png", "og-image.png", "og-image.svg", "llms.txt"])("includes public/%s", (file) => {
    const path = join(root, "public", file);
    expect(existsSync(path), file).toBe(true);
    expect(statSync(path).size).toBeGreaterThan(0);
  });

  it("has a social image that is exactly 1200 × 630 pixels", () => {
    const png = readFileSync(join(root, "public/og-image.png"));
    expect(png.subarray(1, 4).toString()).toBe("PNG");
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630]); // width, height from the PNG header
  });

  it("describes the app, and its privacy, in llms.txt for AI assistants", () => {
    const text = readFileSync(join(root, "public/llms.txt"), "utf8");
    expect(text).toMatch(/^# Flowboard/);
    expect(text).toMatch(/private/i);
  });
});

// ---------------------------------------------------------------------------------------------
// Real production builds, with and without a site address
// ---------------------------------------------------------------------------------------------

async function buildSite(env: Record<string, string>) {
  const outDir = mkdtempSync(join(tmpdir(), "flowboard-build-"));
  const saved: Record<string, string | undefined> = {};
  for (const [k, v] of Object.entries(env)) {
    saved[k] = process.env[k];
    process.env[k] = v;
  }
  try {
    await build({
      root,
      configFile: join(root, "vite.config.ts"),
      logLevel: "silent",
      build: { outDir, emptyOutDir: true },
    });
  } finally {
    for (const [k, v] of Object.entries(saved)) v === undefined ? delete process.env[k] : (process.env[k] = v);
  }
  const read = (file: string) => (existsSync(join(outDir, file)) ? readFileSync(join(outDir, file), "utf8") : null);
  const page = new JSDOM(read("index.html")!).window.document;
  return { outDir, read, page, assets: readdirSync(join(outDir, "assets")) };
}

type Built = Awaited<ReturnType<typeof buildSite>>;
const outDirs: string[] = [];
const content = (b: Built, selector: string) => b.page.querySelector(selector)?.getAttribute("content") ?? null;

describe("build without VITE_SITE_URL (nothing is guessed)", () => {
  let b: Built;
  beforeAll(async () => {
    b = await buildSite({ VITE_SITE_URL: "", VITE_SUPABASE_URL: "" });
    outDirs.push(b.outDir);
  }, 120_000);

  it("leaves out the canonical link, og:url and og:image", () => {
    expect(b.page.querySelector('link[rel="canonical"]')).toBeNull();
    expect(content(b, 'meta[property="og:url"]')).toBeNull();
    expect(content(b, 'meta[property="og:image"]')).toBeNull();
  });

  it("uses the small Twitter card (there is no absolute image address to point at)", () => {
    expect(content(b, 'meta[name="twitter:card"]')).toBe("summary");
  });

  it("writes a robots.txt that allows crawling and has no Sitemap line, and no sitemap.xml", () => {
    expect(b.read("robots.txt")).toBe("User-agent: *\nAllow: /\n");
    expect(b.read("sitemap.xml")).toBeNull();
  });

  it("adds no url to the structured data", () => {
    const json = JSON.parse(b.page.querySelector('script[type="application/ld+json"]')!.textContent!);
    expect(json).not.toHaveProperty("url");
  });

  it("copies the public files into the build", () => {
    for (const file of ["favicon.svg", "apple-touch-icon.png", "og-image.png", "llms.txt"]) expect(b.read(file), file).not.toBeNull();
  });

  it("splits the app so the sign-in page loads little code (speed regression)", () => {
    for (const chunk of ["Board", "BoardsDashboard", "Showcase", "react", "supabase"]) {
      expect(b.assets.some((f) => f.startsWith(`${chunk}-`) && f.endsWith(".js")), chunk).toBe(true);
    }
    const entry = b.assets.find((f) => f.startsWith("index-") && f.endsWith(".js"))!;
    expect(statSync(join(b.outDir, "assets", entry)).size).toBeLessThan(60 * 1024); // was 479 KB in one file
  });
});

describe("build with VITE_SITE_URL set", () => {
  let b: Built;
  beforeAll(async () => {
    b = await buildSite({
      VITE_SITE_URL: "https://flowboard.example.com/", // the trailing slash must not double up
      VITE_SUPABASE_URL: "https://example-project.supabase.co/rest/v1",
    });
    outDirs.push(b.outDir);
  }, 120_000);

  it("adds the canonical link and og:url", () => {
    expect(b.page.querySelector('link[rel="canonical"]')?.getAttribute("href")).toBe("https://flowboard.example.com/");
    expect(content(b, 'meta[property="og:url"]')).toBe("https://flowboard.example.com/");
  });

  it("adds an absolute social image with its size and a description", () => {
    expect(content(b, 'meta[property="og:image"]')).toBe("https://flowboard.example.com/og-image.png");
    expect(content(b, 'meta[property="og:image:width"]')).toBe("1200");
    expect(content(b, 'meta[property="og:image:height"]')).toBe("630");
    expect(content(b, 'meta[property="og:image:alt"]')).toMatch(/Kanban/);
    expect(content(b, 'meta[name="twitter:image"]')).toBe("https://flowboard.example.com/og-image.png");
    expect(content(b, 'meta[name="twitter:card"]')).toBe("summary_large_image");
  });

  it("writes a sitemap and points robots.txt at it", () => {
    expect(b.read("sitemap.xml")).toContain("<loc>https://flowboard.example.com/</loc>");
    expect(b.read("robots.txt")).toBe("User-agent: *\nAllow: /\n\nSitemap: https://flowboard.example.com/sitemap.xml\n");
  });

  it("adds the address to the structured data", () => {
    const json = JSON.parse(b.page.querySelector('script[type="application/ld+json"]')!.textContent!);
    expect(json.url).toBe("https://flowboard.example.com/");
  });

  it("warms up the connection to the database server (just its origin, not the path)", () => {
    const link = b.page.querySelector('link[rel="preconnect"]');
    expect(link?.getAttribute("href")).toBe("https://example-project.supabase.co");
  });
});

describe("build with a bad VITE_SITE_URL", () => {
  it("ignores it, warns, and emits nothing absolute", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const b = await buildSite({ VITE_SITE_URL: "not a url", VITE_SUPABASE_URL: "" });
    outDirs.push(b.outDir);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("Ignoring VITE_SITE_URL"));
    expect(b.page.querySelector('link[rel="canonical"]')).toBeNull();
    expect(b.read("sitemap.xml")).toBeNull();
  }, 120_000);
});

afterAll(() => {
  for (const dir of outDirs) rmSync(dir, { recursive: true, force: true });
});
