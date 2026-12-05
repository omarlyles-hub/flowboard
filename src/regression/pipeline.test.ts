// @vitest-environment node
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * The pipeline itself needs protecting: if someone edits the build settings or the workflow so tests
 * stop running, a broken version could ship without anyone noticing. These make that fail loudly.
 */

const root = fileURLToPath(new URL("../..", import.meta.url));
const read = (file: string) => readFileSync(new URL(file, new URL(`file://${root}/`)), "utf8");

const pkg = JSON.parse(read("package.json"));
const vercel = JSON.parse(read("vercel.json"));
const workflow = read(".github/workflows/ci.yml");

describe("the test command", () => {
  it("is `npm test`, and it runs the whole suite once and exits", () => {
    expect(pkg.scripts.test).toBe("vitest run");
  });

  it("pins the Node version used to deploy, matching the one CI uses", () => {
    expect(pkg.engines?.node).toBe("24.x");
    expect(workflow).toMatch(/node-version:\s*24/);
  });
});

describe("GitHub Actions (runs on every push and pull request)", () => {
  it("triggers on pushes to main and on pull requests", () => {
    expect(workflow).toMatch(/on:\s*\n\s*push:\s*\n\s*branches:\s*\[main\]/);
    expect(workflow).toMatch(/pull_request:/);
  });

  it("installs from the lockfile, runs the tests, then builds, in that order", () => {
    const steps = ["npm ci", "npm test", "npm run build"].map((s) => workflow.indexOf(`run: ${s}`));
    expect(steps.every((i) => i > -1), "all three steps are present").toBe(true);
    expect([...steps].sort((a, b) => a - b)).toEqual(steps);
  });

  it("needs no secrets and only reads the repository", () => {
    expect(workflow).not.toMatch(/secrets\./);
    expect(workflow).toMatch(/permissions:\s*\n\s*contents:\s*read/);
  });
});

describe("Vercel deployment (a failing test must stop a deploy)", () => {
  it("runs the tests before building, so a broken version is never deployed", () => {
    expect(vercel.buildCommand).toMatch(/^npm test && npm run build$/);
  });

  it("installs exactly what the lockfile says and serves the Vite build folder", () => {
    expect(vercel.installCommand).toBe("npm ci");
    expect(vercel.outputDirectory).toBe("dist");
    expect(vercel.framework).toBe("vite");
  });

  it("caches the fingerprinted assets for a year, and sends basic security headers on every page", () => {
    const rule = (source: string) => vercel.headers.find((h: { source: string }) => h.source === source)?.headers ?? [];
    const asHash = (list: { key: string; value: string }[]) => Object.fromEntries(list.map((h) => [h.key, h.value]));

    expect(asHash(rule("/assets/(.*)"))["Cache-Control"]).toBe("public, max-age=31536000, immutable");
    const everywhere = asHash(rule("/(.*)"));
    expect(everywhere["X-Content-Type-Options"]).toBe("nosniff");
    expect(everywhere["X-Frame-Options"]).toBe("DENY");
    expect(everywhere["Referrer-Policy"]).toBeTruthy();
  });
});
