// @vitest-environment node
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * Security regression tests.
 *
 * The database's row-level security can't be exercised without a real database, so these read the
 * migration SQL as text and make sure the owner-only rules can't quietly be weakened. They also
 * make sure no secret or key ends up in the repository.
 */

const root = fileURLToPath(new URL("../..", import.meta.url));
const migrationsDir = join(root, "supabase/migrations");
const sql = readdirSync(migrationsDir)
  .filter((f) => f.endsWith(".sql"))
  .sort()
  .map((f) => readFileSync(join(migrationsDir, f), "utf8"))
  .join("\n")
  .replace(/--.*$/gm, "") // drop comments
  .toLowerCase();

/** Every `create policy` statement, as one whitespace-normalised string each. */
const policies = [...sql.matchAll(/create policy[\s\S]*?;/g)].map((m) => m[0].replace(/\s+/g, " "));
const policy = (name: string) => policies.find((p) => p.startsWith(`create policy ${name} `));

describe("row-level security rules (the fix for 'every signed-in user could see everyone's boards')", () => {
  it("turns row-level security on for both tables", () => {
    expect(sql).toMatch(/alter table public\.boards enable row level security/);
    expect(sql).toMatch(/alter table public\.cards enable row level security/);
  });

  it.each(["boards", "cards"])("has a policy for each of select, insert, update and delete on %s", (table) => {
    for (const action of ["select", "insert", "update", "delete"]) {
      expect(policy(`${table}_${action}`), `${table}_${action}`).toBeDefined();
    }
  });

  it("never allows everyone: no policy is 'using (true)' or 'with check (true)'", () => {
    for (const p of policies) {
      expect(p).not.toMatch(/using\s*\(\s*true\s*\)/);
      expect(p).not.toMatch(/with check\s*\(\s*true\s*\)/);
    }
  });

  it("only applies to signed-in users, never to anonymous visitors", () => {
    expect(policies.length).toBeGreaterThanOrEqual(8);
    for (const p of policies) {
      expect(p).toMatch(/ to authenticated/);
      expect(p).not.toMatch(/ to (anon|public)\b/);
    }
  });

  it("lets a user touch only boards they own", () => {
    for (const action of ["select", "insert", "update", "delete"]) {
      expect(policy(`boards_${action}`)).toMatch(/user_id = \(select auth\.uid\(\)\)/);
    }
  });

  it("lets a user touch a card only through a board they own", () => {
    for (const action of ["select", "insert", "update", "delete"]) {
      const p = policy(`cards_${action}`)!;
      expect(p).toMatch(/exists \(select 1 from public\.boards b where b\.id = cards\.board_id and b\.user_id = \(select auth\.uid\(\)\)\)/);
    }
  });

  it("stops a board or card being handed to someone else (updates are checked after the change too)", () => {
    expect(policy("boards_update")).toMatch(/using \(.*\) with check \(.*user_id = \(select auth\.uid\(\)\)/);
    expect(policy("cards_update")).toMatch(/using \(.*\) with check \(.*b\.user_id = \(select auth\.uid\(\)\)/);
  });

  it("gives every board an owner that the database fills in, and deletes boards with their owner", () => {
    expect(sql).toMatch(/add column user_id uuid references auth\.users \(id\) on delete cascade default auth\.uid\(\)/);
    expect(sql).toMatch(/alter column user_id set not null/);
  });

  it("takes away privileges the app never needs (row-level security does not cover TRUNCATE)", () => {
    expect(sql).toMatch(/revoke truncate, references, trigger on public\.boards, public\.cards from authenticated, anon/);
    expect(sql).toMatch(/revoke all on public\.boards, public\.cards from anon/);
  });
});

describe("size limits (stop one user filling the database with huge values)", () => {
  it.each([
    ["boards", "name", 100],
    ["cards", "title", 200],
    ["cards", "description", 5000],
    ["cards", "assignee", 100],
  ])("limits %s.%s to %i characters", (table, column, max) => {
    expect(sql).toMatch(new RegExp(`alter table public\\.${table} add constraint \\w+ check \\(char_length\\(${column}\\) <= ${max}\\)`));
  });
});

describe("no secrets in the repository", () => {
  const tracked = (() => {
    try {
      return execFileSync("git", ["ls-files"], { cwd: root, encoding: "utf8" }).split("\n").filter(Boolean);
    } catch {
      return null; // not a git checkout (for example a source archive)
    }
  })();

  it.runIf(tracked !== null)("does not track .env files other than the example", () => {
    const envFiles = tracked!.filter((f) => /(^|\/)\.env(\..+)?$/.test(f) && !f.endsWith(".env.example"));
    expect(envFiles).toEqual([]);
  });

  it("ignores .env files, dependencies and build output in git", () => {
    const gitignore = readFileSync(join(root, ".gitignore"), "utf8");
    expect(gitignore).toMatch(/^\.env$/m);
    expect(gitignore).toMatch(/^\.env\.\*$/m);
    expect(gitignore).toMatch(/^!\.env\.example$/m);
    expect(gitignore).toMatch(/^node_modules$/m);
    expect(gitignore).toMatch(/^dist$/m);
  });

  const SECRET_PATTERNS: [string, RegExp][] = [
    ["a Supabase secret key", /sb_secret_[A-Za-z0-9]/],
    ["a service-role key reference", /service[_-]role/i],
    ["a real publishable key", /sb_publishable_[A-Za-z0-9]{10,}/],
    ["a JSON web token", /eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{10,}/],
    ["a real Supabase project address", /https:\/\/[a-z0-9]{20}\.supabase\.co/],
    ["a private key", /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ];
  const SKIP = ["package-lock.json", "src/regression/security.test.ts"];
  const isText = (f: string) => !/\.(png|jpe?g|gif|ico|woff2?|svg)$/i.test(f);

  it.runIf(tracked !== null)("contains no keys, tokens or private keys in any tracked file", () => {
    const hits: string[] = [];
    for (const file of tracked!.filter((f) => isText(f) && !SKIP.includes(f))) {
      const path = join(root, file);
      if (!existsSync(path) || !statSync(path).isFile()) continue;
      const text = readFileSync(path, "utf8");
      for (const [label, pattern] of SECRET_PATTERNS) if (pattern.test(text)) hits.push(`${file}: ${label}`);
    }
    expect(hits).toEqual([]);
  });

  it("never lets the app itself choose a board's owner, or use an admin key", () => {
    const srcFiles: string[] = [];
    const walk = (dir: string) => {
      for (const entry of readdirSync(dir)) {
        const full = join(dir, entry);
        if (statSync(full).isDirectory()) walk(full);
        else if (/\.(ts|tsx)$/.test(entry) && !/\.test\./.test(entry) && !full.includes("/test/") && !full.includes("/regression/"))
          srcFiles.push(full);
      }
    };
    walk(join(root, "src"));
    for (const file of srcFiles) {
      const text = readFileSync(file, "utf8");
      expect(text, relative(root, file)).not.toMatch(/user_id/); // the database sets it, never the browser
      expect(text, relative(root, file)).not.toMatch(/service[_-]role/i);
    }
  });
});
