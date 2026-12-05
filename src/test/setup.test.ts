import { describe, expect, it } from "vitest";
import { supabase } from "../lib/supabase";
import { fake } from "./fakeSupabase";

describe("the test setup keeps tests away from the real database", () => {
  it("replaces the Supabase client with the in-memory fake", () => {
    expect(supabase).toBe(fake.client);
  });

  it("makes any network request fail loudly", () => {
    expect(() => fetch("https://example.com")).toThrow(/must not make network requests/);
  });

  it("makes any WebSocket connection (used for live updates) fail loudly", () => {
    expect(() => new WebSocket("wss://example.com")).toThrow(/must not open WebSocket/);
  });

  it("starts every test with an empty database and nobody signed in", () => {
    expect(fake.rows("boards")).toEqual([]);
    expect(fake.rows("cards")).toEqual([]);
    expect(fake.session).toBeNull();
  });

  it("records what the app asked the database to do, so tests can check it", async () => {
    await supabase.from("boards").select("*");
    expect(fake.callsFor("boards", "select")).toHaveLength(1);
  });
});
