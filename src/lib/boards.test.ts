import { describe, expect, it } from "vitest";
import { byNewest, createBoard, deleteBoard, fetchBoard, fetchBoards, renameBoard } from "./boards";
import { fake } from "../test/fakeSupabase";
import { boardRow } from "../test/utils";

describe("fetchBoards", () => {
  it("returns boards newest first", async () => {
    fake.seed("boards", [
      boardRow({ id: "old", name: "Old", created_at: "2026-01-01T00:00:00.000Z" }),
      boardRow({ id: "new", name: "New", created_at: "2026-03-01T00:00:00.000Z" }),
    ]);
    expect((await fetchBoards()).map((b) => b.id)).toEqual(["new", "old"]);
  });
});

describe("fetchBoard", () => {
  it("returns null for a board that does not exist", async () => {
    expect(await fetchBoard("nope")).toBeNull();
  });

  it("returns the board", async () => {
    fake.seed("boards", [boardRow({ id: "b1", name: "Roadmap" })]);
    expect(await fetchBoard("b1")).toMatchObject({ id: "b1", name: "Roadmap" });
  });
});

describe("createBoard", () => {
  it("sends only the name; the database decides the owner (security regression)", async () => {
    const board = await createBoard("Launch");
    // The client must never choose `user_id`: the database fills it with the signed-in user.
    expect(fake.callsFor("boards", "insert")[0].payload).toEqual({ name: "Launch" });
    expect(board.name).toBe("Launch");
    expect(fake.rows("boards")).toHaveLength(1);
  });

  it("throws if the database rejects it", async () => {
    fake.failNext("boards", "insert", "name too long");
    await expect(createBoard("x")).rejects.toMatchObject({ message: "name too long" });
  });
});

describe("renameBoard and deleteBoard", () => {
  it("renames only the named board", async () => {
    fake.seed("boards", [boardRow({ id: "a", name: "A" }), boardRow({ id: "b", name: "B" })]);
    await renameBoard("a", "Alpha");
    expect(fake.rows("boards").map((r) => r.name)).toEqual(["Alpha", "B"]);
  });

  it("deletes only the named board", async () => {
    fake.seed("boards", [boardRow({ id: "a" }), boardRow({ id: "b" })]);
    await deleteBoard("a");
    expect(fake.rows("boards").map((r) => r.id)).toEqual(["b"]);
  });
});

describe("byNewest", () => {
  it("puts the later board first", () => {
    const older = { id: "1", name: "a", createdAt: "2026-01-01T00:00:00.000Z" };
    const newer = { id: "2", name: "b", createdAt: "2026-02-01T00:00:00.000Z" };
    expect([older, newer].sort(byNewest)[0].id).toBe("2");
  });
});
