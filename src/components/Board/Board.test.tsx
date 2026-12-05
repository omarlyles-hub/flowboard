import { describe, expect, it } from "vitest";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { fake } from "../../test/fakeSupabase";
import {
  BOARD_ID,
  cardNamed,
  cardRow,
  cardsIn,
  column,
  dragCardTo,
  inAct,
  liveRegion,
  mockCardLayout,
  renderBoard,
} from "../../test/utils";

/** Three cards in Backlog, one in In Progress, one in Done. Positions are 1000 apart. */
const seed = () => [
  cardRow({ id: "a", title: "Alpha", position: 1000 }),
  cardRow({ id: "b", title: "Bravo", position: 2000 }),
  cardRow({ id: "c", title: "Charlie", position: 3000 }),
  cardRow({ id: "d", title: "Delta", column_id: "in-progress", position: 1000, assignee: "Sam", priority: "High" }),
  cardRow({ id: "e", title: "Echo", column_id: "done", position: 1000 }),
];

const dialog = (name: string) => screen.getByRole("dialog", { name });
const position = (id: string) => fake.row("cards", id)!.position;

describe("loading a board", () => {
  it("shows the board name, its cards in columns, and the card count", async () => {
    await renderBoard(seed());
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Roadmap");
    expect(cardsIn("Backlog")).toEqual(["Alpha", "Bravo", "Charlie"]);
    expect(cardsIn("In Progress")).toEqual(["Delta"]);
    expect(cardsIn("Done")).toEqual(["Echo"]);
    expect(screen.getByText("5 cards · 1 done")).toBeInTheDocument();
  });

  it("shows a message when the board does not exist", async () => {
    await renderBoard([], null);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Board not found");
    expect(screen.getByText(/doesn’t exist or was deleted/)).toBeInTheDocument();
  });

  it("shows the database error when loading fails", async () => {
    fake.failNext("cards", "select", "Load failed");
    await renderBoard(seed());
    expect(await screen.findByRole("alert")).toHaveTextContent("Load failed");
  });
});

describe("creating a card", () => {
  it("saves a card with only a name, at the bottom of its column", async () => {
    const { user } = await renderBoard(seed());
    await user.click(within(column("Backlog")).getByRole("button", { name: "Add card" }));
    const dlg = dialog("New card in Backlog");
    await user.type(within(dlg).getByLabelText("Name"), "Ship it");
    await user.click(within(dlg).getByRole("button", { name: "Save" }));

    await waitFor(() => expect(fake.rows("cards")).toHaveLength(6));
    const saved = fake.rows("cards").find((r) => r.title === "Ship it")!;
    expect(saved).toMatchObject({
      board_id: BOARD_ID,
      column_id: "backlog",
      assignee: "", // assignee is optional
      due_date: null, // due date is optional
      description: "",
      priority: "Medium",
      position: 4000, // 1000 below the current last card
    });
    expect(cardsIn("Backlog")).toEqual(["Alpha", "Bravo", "Charlie", "Ship it"]);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("saves the optional fields when they are filled in", async () => {
    const { user } = await renderBoard(seed());
    await user.click(within(column("In Progress")).getByRole("button", { name: "Add card" }));
    const dlg = dialog("New card in In Progress");
    await user.type(within(dlg).getByLabelText("Name"), "Review PR");
    await user.type(within(dlg).getByLabelText("Description"), "Check the migration");
    await user.type(within(dlg).getByLabelText("Assignee (optional)"), "Pat");
    await user.selectOptions(within(dlg).getByLabelText("Priority"), "High");
    fireEvent.change(within(dlg).getByLabelText("Due Date (optional)"), { target: { value: "2026-12-25" } });
    await user.click(within(dlg).getByRole("button", { name: "Save" }));

    await waitFor(() => expect(fake.rows("cards").some((r) => r.title === "Review PR")).toBe(true));
    expect(fake.rows("cards").find((r) => r.title === "Review PR")).toMatchObject({
      column_id: "in-progress",
      description: "Check the migration",
      assignee: "Pat",
      priority: "High",
      due_date: "2026-12-25",
      position: 2000,
    });
  });

  it("does not save a card without a name", async () => {
    const { user } = await renderBoard(seed());
    await user.click(within(column("Backlog")).getByRole("button", { name: "Add card" }));
    await user.click(within(dialog("New card in Backlog")).getByRole("button", { name: "Save" }));
    expect(fake.callsFor("cards", "insert")).toHaveLength(0);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("shows the card immediately and reports an error if the database refuses it", async () => {
    fake.failNext("cards", "insert", "Insert refused");
    const { user } = await renderBoard(seed());
    await user.click(within(column("Backlog")).getByRole("button", { name: "Add card" }));
    const dlg = dialog("New card in Backlog");
    await user.type(within(dlg).getByLabelText("Name"), "Doomed");
    await user.click(within(dlg).getByRole("button", { name: "Save" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Insert refused");
    // The board re-syncs with the database, so the card that never saved disappears.
    await waitFor(() => expect(cardsIn("Backlog")).toEqual(["Alpha", "Bravo", "Charlie"]));
  });
});

describe("editing a card", () => {
  it("saves a changed title, priority and due date, leaving column and position alone", async () => {
    const { user } = await renderBoard(seed());
    await user.click(cardNamed("Alpha"));
    const dlg = dialog("Edit card");
    const name = within(dlg).getByLabelText("Name");
    await user.clear(name);
    await user.type(name, "Alpha v2");
    await user.selectOptions(within(dlg).getByLabelText("Priority"), "High");
    fireEvent.change(within(dlg).getByLabelText("Due Date (optional)"), { target: { value: "2026-11-30" } });
    await user.click(within(dlg).getByRole("button", { name: "Save" }));

    await waitFor(() => expect(fake.row("cards", "a")).toMatchObject({ title: "Alpha v2" }));
    expect(fake.row("cards", "a")).toMatchObject({
      priority: "High",
      due_date: "2026-11-30",
      column_id: "backlog",
      position: 1000,
    });
    expect(cardsIn("Backlog")).toEqual(["Alpha v2", "Bravo", "Charlie"]);
    await waitFor(() => expect(liveRegion()).toHaveTextContent("Saved “Alpha v2”"));
  });

  it("can clear the due date and assignee again", async () => {
    fake.seed("cards", [cardRow({ id: "x", title: "Dated", due_date: "2026-05-05", assignee: "Sam" })]);
    const { user } = await renderBoard([]);
    await user.click(cardNamed("Dated"));
    const dlg = dialog("Edit card");
    await user.clear(within(dlg).getByLabelText("Assignee (optional)"));
    fireEvent.change(within(dlg).getByLabelText("Due Date (optional)"), { target: { value: "" } });
    await user.click(within(dlg).getByRole("button", { name: "Save" }));
    await waitFor(() => expect(fake.row("cards", "x")).toMatchObject({ assignee: "", due_date: null }));
  });

  it("puts the card back as it was, with an error, if the database refuses the change", async () => {
    const { user } = await renderBoard(seed());
    fake.failNext("cards", "update", "Update refused");
    await user.click(cardNamed("Alpha"));
    const dlg = dialog("Edit card");
    const name = within(dlg).getByLabelText("Name");
    await user.clear(name);
    await user.type(name, "Nope");
    await user.click(within(dlg).getByRole("button", { name: "Save" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Update refused");
    await waitFor(() => expect(cardsIn("Backlog")).toEqual(["Alpha", "Bravo", "Charlie"]));
  });
});

describe("moving a card", () => {
  it("moves to another column from the Column dropdown, landing at the bottom", async () => {
    const { user } = await renderBoard(seed());
    await user.click(cardNamed("Alpha"));
    await user.selectOptions(within(dialog("Edit card")).getByLabelText("Column"), "Done");

    await waitFor(() => expect(fake.row("cards", "a")).toMatchObject({ column_id: "done", position: 2000 }));
    expect(cardsIn("Done")).toEqual(["Echo", "Alpha"]);
    expect(cardsIn("Backlog")).toEqual(["Bravo", "Charlie"]);
    // The dialog stays open so more moves are possible.
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("moves down one place with Move down (taking the midpoint of its new neighbours)", async () => {
    const { user } = await renderBoard(seed());
    await user.click(cardNamed("Alpha"));
    await user.click(within(dialog("Edit card")).getByRole("button", { name: "Move down" }));

    await waitFor(() => expect(position("a")).toBe(2500)); // between Bravo (2000) and Charlie (3000)
    expect(cardsIn("Backlog")).toEqual(["Bravo", "Alpha", "Charlie"]);
  });

  it("moves up one place with Move up, and to the very top when it goes first", async () => {
    const { user } = await renderBoard(seed());
    await user.click(cardNamed("Bravo"));
    await user.click(within(dialog("Edit card")).getByRole("button", { name: "Move up" }));

    await waitFor(() => expect(position("b")).toBe(0)); // 1000 above Alpha
    expect(cardsIn("Backlog")).toEqual(["Bravo", "Alpha", "Charlie"]);
  });

  it("disables Move up for the first card and Move down for the last", async () => {
    const { user } = await renderBoard(seed());
    await user.click(cardNamed("Alpha"));
    expect(within(dialog("Edit card")).getByRole("button", { name: "Move up" })).toBeDisabled();
    expect(within(dialog("Edit card")).getByRole("button", { name: "Move down" })).toBeEnabled();
    await user.click(within(dialog("Edit card")).getByRole("button", { name: "Close" }));

    await user.click(cardNamed("Charlie"));
    expect(within(dialog("Edit card")).getByRole("button", { name: "Move down" })).toBeDisabled();
  });

  it("announces a move to screen readers", async () => {
    const { user } = await renderBoard(seed());
    await user.click(cardNamed("Alpha"));
    await user.click(within(dialog("Edit card")).getByRole("button", { name: "Move down" }));
    await waitFor(() => expect(liveRegion()).toHaveTextContent("Moved “Alpha” to Backlog, position 2 of 3"));
  });

  describe("by dragging", () => {
    it("drops a card between two others, taking the midpoint position", async () => {
      mockCardLayout();
      await renderBoard(seed());
      dragCardTo(cardNamed("Charlie"), column("Backlog"), 90); // between Alpha and Bravo

      await waitFor(() => expect(position("c")).toBe(1500));
      expect(cardsIn("Backlog")).toEqual(["Alpha", "Charlie", "Bravo"]);
    });

    it("drops a card at the top of its column", async () => {
      mockCardLayout();
      await renderBoard(seed());
      dragCardTo(cardNamed("Bravo"), column("Backlog"), 10);
      await waitFor(() => expect(position("b")).toBe(0));
      expect(cardsIn("Backlog")).toEqual(["Bravo", "Alpha", "Charlie"]);
    });

    it("drops a card into another column, at the bottom", async () => {
      mockCardLayout();
      await renderBoard(seed());
      dragCardTo(cardNamed("Alpha"), column("In Progress"), 500);

      await waitFor(() => expect(fake.row("cards", "a")).toMatchObject({ column_id: "in-progress", position: 2000 }));
      expect(cardsIn("In Progress")).toEqual(["Delta", "Alpha"]);
      expect(cardsIn("Backlog")).toEqual(["Bravo", "Charlie"]);
    });

    it("drops a card into an empty column", async () => {
      mockCardLayout();
      await renderBoard([cardRow({ id: "a", title: "Alpha", position: 1000 })]);
      dragCardTo(cardNamed("Alpha"), column("In Review"), 0);
      await waitFor(() => expect(fake.row("cards", "a")).toMatchObject({ column_id: "in-review", position: 1000 }));
    });

    it("does not write anything when a card is dropped where it already is", async () => {
      mockCardLayout();
      await renderBoard(seed());
      dragCardTo(cardNamed("Bravo"), column("Backlog"), 150); // between Alpha and Charlie, where Bravo already is
      await new Promise((r) => setTimeout(r, 50));
      expect(fake.callsFor("cards", "update")).toHaveLength(0);
    });

    it("renumbers the column when two neighbours have no room left between them", async () => {
      mockCardLayout();
      await renderBoard([
        cardRow({ id: "a", title: "Alpha", position: 1000 }),
        cardRow({ id: "b", title: "Bravo", position: 1000.0001 }),
        cardRow({ id: "c", title: "Charlie", position: 2000 }),
      ]);
      dragCardTo(cardNamed("Charlie"), column("Backlog"), 90); // between Alpha and Bravo

      await waitFor(() => expect(fake.callsFor("cards", "update")).toHaveLength(3));
      expect([position("a"), position("c"), position("b")]).toEqual([1000, 2000, 3000]);
      expect(cardsIn("Backlog")).toEqual(["Alpha", "Charlie", "Bravo"]);
    });

    it("puts the card back, with an error, if saving the move fails", async () => {
      mockCardLayout();
      await renderBoard(seed());
      fake.failNext("cards", "update", "Move refused");
      dragCardTo(cardNamed("Charlie"), column("Backlog"), 90);
      expect(await screen.findByRole("alert")).toHaveTextContent("Move refused");
      await waitFor(() => expect(cardsIn("Backlog")).toEqual(["Alpha", "Bravo", "Charlie"]));
    });
  });
});

describe("deleting a card", () => {
  it("removes the card and deletes its row", async () => {
    const { user } = await renderBoard(seed());
    await user.click(cardNamed("Bravo"));
    await user.click(within(dialog("Edit card")).getByRole("button", { name: "Delete card" }));

    await waitFor(() => expect(fake.rows("cards").map((r) => r.id)).not.toContain("b"));
    expect(cardsIn("Backlog")).toEqual(["Alpha", "Charlie"]);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByText(/Deleted .*Bravo/)).toBeInTheDocument();
  });

  it("brings the card back, exactly as it was, when Undo is clicked", async () => {
    const { user } = await renderBoard(seed());
    const before = fake.row("cards", "b")!;

    await user.click(cardNamed("Bravo"));
    await user.click(within(dialog("Edit card")).getByRole("button", { name: "Delete card" }));
    await waitFor(() => expect(fake.row("cards", "b")).toBeUndefined());

    await user.click(screen.getByRole("button", { name: "Undo" }));
    await waitFor(() => expect(fake.row("cards", "b")).toBeDefined());
    expect(fake.row("cards", "b")).toEqual(before); // same id, title, position and created_at
    expect(cardsIn("Backlog")).toEqual(["Alpha", "Bravo", "Charlie"]); // back in its old spot
  });

  it("reports an error and restores the board if the delete fails", async () => {
    const { user } = await renderBoard(seed());
    fake.failNext("cards", "delete", "Delete refused");
    await user.click(cardNamed("Bravo"));
    await user.click(within(dialog("Edit card")).getByRole("button", { name: "Delete card" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Delete refused");
    await waitFor(() => expect(cardsIn("Backlog")).toEqual(["Alpha", "Bravo", "Charlie"]));
  });
});

describe("changes from another browser tab (live sync)", () => {
  it("shows a card added elsewhere", async () => {
    await renderBoard(seed());
    inAct(() =>
      fake.emit("cards", {
        eventType: "INSERT",
        new: cardRow({ id: "z", title: "From another tab", column_id: "done", position: 5000 }),
      })
    );
    expect(cardsIn("Done")).toEqual(["Echo", "From another tab"]);
  });

  it("moves a card that was moved elsewhere", async () => {
    await renderBoard(seed());
    inAct(() =>
      fake.emit("cards", {
        eventType: "UPDATE",
        new: cardRow({ id: "a", title: "Alpha", column_id: "done", position: 9000 }),
      })
    );
    expect(cardsIn("Backlog")).toEqual(["Bravo", "Charlie"]);
    expect(cardsIn("Done")).toEqual(["Echo", "Alpha"]);
  });

  it("removes a card that was deleted elsewhere", async () => {
    await renderBoard(seed());
    inAct(() => fake.emit("cards", { eventType: "DELETE", old: { id: "b" } }));
    expect(cardsIn("Backlog")).toEqual(["Alpha", "Charlie"]);
  });

  it("shows 'not found' if the board itself is deleted elsewhere", async () => {
    await renderBoard(seed());
    inAct(() => fake.emit("boards", { eventType: "DELETE", old: { id: BOARD_ID } }));
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Board not found");
  });
});

describe("renaming the board from its title", () => {
  it("saves the new name when Enter is pressed and announces it", async () => {
    const { user } = await renderBoard(seed());
    await user.click(screen.getByRole("button", { name: "Roadmap" }));
    const input = screen.getByLabelText("Board name");
    await user.clear(input);
    await user.type(input, "Launch plan{Enter}");

    await waitFor(() => expect(fake.row("boards", BOARD_ID)).toMatchObject({ name: "Launch plan" }));
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Launch plan");
    await waitFor(() => expect(liveRegion()).toHaveTextContent("Board renamed to Launch plan"));
  });

  it("cancels with Escape", async () => {
    const { user } = await renderBoard(seed());
    await user.click(screen.getByRole("button", { name: "Roadmap" }));
    await user.type(screen.getByLabelText("Board name"), " changed{Escape}");
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Roadmap");
    expect(fake.callsFor("boards", "update")).toHaveLength(0);
  });

  it("limits the name to 100 characters, matching the database", async () => {
    const { user } = await renderBoard(seed());
    await user.click(screen.getByRole("button", { name: "Roadmap" }));
    expect(screen.getByLabelText("Board name")).toHaveAttribute("maxlength", "100");
  });
});
