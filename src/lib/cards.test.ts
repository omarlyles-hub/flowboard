import { describe, expect, it } from "vitest";
import { byPosition, deleteCardById, fetchCards, insertCard, rowToCard, updateCardFields } from "./cards";
import { fake } from "../test/fakeSupabase";
import { BOARD_ID, cardRow, makeCard } from "../test/utils";

describe("rowToCard", () => {
  it("maps database columns to the card the app uses", () => {
    const card = rowToCard({
      id: "c1",
      board_id: BOARD_ID,
      title: "Write tests",
      description: "All of them",
      assignee: "Sam",
      priority: "High",
      due_date: "2026-03-04",
      column_id: "in-review",
      created_at: "2026-01-01T00:00:00.000Z",
      position: 2500,
    });
    expect(card).toEqual({
      id: "c1",
      boardId: BOARD_ID,
      title: "Write tests",
      description: "All of them",
      assignee: "Sam",
      priority: "High",
      dueDate: "2026-03-04",
      column: "in-review",
      createdAt: "2026-01-01T00:00:00.000Z",
      position: 2500,
    });
  });

  it("turns a missing due date into an empty string (due date is optional)", () => {
    expect(rowToCard(cardRow({ due_date: null }) as never).dueDate).toBe("");
  });
});

describe("byPosition", () => {
  it("sorts by position, oldest first when positions tie", () => {
    const a = makeCard({ id: "a", position: 2000, createdAt: "2026-01-01T00:00:01.000Z" });
    const b = makeCard({ id: "b", position: 1000, createdAt: "2026-01-01T00:00:05.000Z" });
    const c = makeCard({ id: "c", position: 2000, createdAt: "2026-01-01T00:00:00.000Z" });
    expect([a, b, c].sort(byPosition).map((x) => x.id)).toEqual(["b", "c", "a"]);
  });
});

describe("fetchCards", () => {
  it("returns only this board's cards, in position order", async () => {
    fake.seed("cards", [
      cardRow({ id: "later", position: 3000 }),
      cardRow({ id: "first", position: 1000 }),
      cardRow({ id: "other-board", board_id: "someone-elses-board", position: 1 }),
      cardRow({ id: "middle", position: 2000 }),
    ]);
    const cards = await fetchCards(BOARD_ID);
    expect(cards.map((c) => c.id)).toEqual(["first", "middle", "later"]);
  });

  it("throws the database error message", async () => {
    fake.failNext("cards", "select", "connection lost");
    await expect(fetchCards(BOARD_ID)).rejects.toMatchObject({ message: "connection lost" });
  });
});

describe("insertCard", () => {
  it("writes the card as a database row, storing an empty due date as null", async () => {
    const card = makeCard({ id: "new-1", title: "Plan sprint", dueDate: "", position: 4000, column: "in-progress" });
    await insertCard(card);
    expect(fake.row("cards", "new-1")).toMatchObject({
      id: "new-1",
      board_id: BOARD_ID,
      title: "Plan sprint",
      due_date: null,
      column_id: "in-progress",
      position: 4000,
    });
  });

  it("throws if the database rejects the write", async () => {
    fake.failNext("cards", "insert", "permission denied");
    await expect(insertCard(makeCard())).rejects.toMatchObject({ message: "permission denied" });
  });
});

describe("updateCardFields", () => {
  it("sends only the fields it is given", async () => {
    fake.seed("cards", [cardRow({ id: "c1", title: "Old", priority: "Low" })]);
    await updateCardFields("c1", { title: "New" });
    const [call] = fake.callsFor("cards", "update");
    expect(call.payload).toEqual({ title: "New" });
    expect(fake.row("cards", "c1")).toMatchObject({ title: "New", priority: "Low" });
  });

  it("maps column and position, and stores an empty due date as null", async () => {
    fake.seed("cards", [cardRow({ id: "c1", due_date: "2026-05-05" })]);
    await updateCardFields("c1", { column: "done", position: 1500, dueDate: "" });
    expect(fake.callsFor("cards", "update")[0].payload).toEqual({ column_id: "done", position: 1500, due_date: null });
  });

  it("lets position 0 through (zero is a real position, not 'missing')", async () => {
    fake.seed("cards", [cardRow({ id: "c1" })]);
    await updateCardFields("c1", { position: 0 });
    expect(fake.row("cards", "c1")).toMatchObject({ position: 0 });
  });
});

describe("deleteCardById", () => {
  it("removes only that card", async () => {
    fake.seed("cards", [cardRow({ id: "keep" }), cardRow({ id: "drop" })]);
    await deleteCardById("drop");
    expect(fake.rows("cards").map((r) => r.id)).toEqual(["keep"]);
  });
});
