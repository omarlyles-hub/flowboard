import { beforeEach, describe, expect, it } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import BoardsDashboard from "./BoardsDashboard";
import { fake } from "../../test/fakeSupabase";
import { boardRow, liveRegion, renderInRoot, setupUser } from "../../test/utils";

beforeEach(() => {
  window.location.hash = "";
});

const seedBoards = () =>
  fake.seed("boards", [
    boardRow({ id: "old", name: "Old plan", created_at: "2026-01-05T12:00:00.000Z" }),
    boardRow({ id: "new", name: "New plan", created_at: "2026-03-05T12:00:00.000Z" }),
  ]);

async function renderDashboard() {
  const user = setupUser();
  renderInRoot(<BoardsDashboard />);
  await screen.findByRole("heading", { name: "My Boards" });
  return user;
}

describe("the boards list", () => {
  it("lists boards newest first, with their creation date", async () => {
    seedBoards();
    await renderDashboard();
    const tiles = screen.getAllByRole("button", { name: /plan/ }).filter((b) => b.classList.contains("ds-tile"));
    expect(tiles.map((t) => t.textContent)).toEqual([expect.stringContaining("New plan"), expect.stringContaining("Old plan")]);
    expect(screen.getAllByText(/Created /)).toHaveLength(2);
  });

  it("invites you to make the first board when there are none", async () => {
    const user = await renderDashboard();
    expect(screen.getByText("You don’t have any boards yet.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Create your first board" }));
    expect(screen.getByRole("dialog", { name: "Create board" })).toBeInTheDocument();
  });

  it("sets the page title and puts focus on the heading (accessibility regression)", async () => {
    await renderDashboard();
    await waitFor(() => expect(document.title).toBe("My Boards – Flowboard"));
    await waitFor(() => expect(screen.getByRole("heading", { name: "My Boards" })).toHaveFocus());
  });

  it("shows the database error when the list cannot load", async () => {
    fake.failNext("boards", "select", "Cannot load");
    renderInRoot(<BoardsDashboard />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Cannot load");
  });

  it("shows a board created in another tab", async () => {
    await renderDashboard();
    fake.seed("boards", [boardRow({ id: "z", name: "From elsewhere" })]);
    const { inAct } = await import("../../test/utils");
    inAct(() => fake.emit("boards", { eventType: "INSERT", new: fake.row("boards", "z")! }));
    expect(await screen.findByText("From elsewhere")).toBeInTheDocument();
  });
});

describe("creating a board", () => {
  it("creates it, opens it, and sends only the name", async () => {
    const user = await renderDashboard();
    await user.click(screen.getByRole("button", { name: "New Board" }));
    const dlg = screen.getByRole("dialog", { name: "Create board" });
    await user.type(within(dlg).getByLabelText("Board name"), "Q3 roadmap");
    await user.click(within(dlg).getByRole("button", { name: "Create" }));

    await waitFor(() => expect(fake.rows("boards")).toHaveLength(1));
    expect(fake.callsFor("boards", "insert")[0].payload).toEqual({ name: "Q3 roadmap" });
    await waitFor(() => expect(window.location.hash).toBe(`#/boards/${fake.rows("boards")[0].id}`));
  });

  it("limits the name to 100 characters", async () => {
    const user = await renderDashboard();
    await user.click(screen.getByRole("button", { name: "New Board" }));
    expect(screen.getByLabelText("Board name")).toHaveAttribute("maxlength", "100");
  });

  it("keeps the dialog open and shows the error inside it when creating fails", async () => {
    fake.failNext("boards", "insert", "Name rejected");
    const user = await renderDashboard();
    await user.click(screen.getByRole("button", { name: "New Board" }));
    const dlg = screen.getByRole("dialog", { name: "Create board" });
    await user.type(within(dlg).getByLabelText("Board name"), "X");
    await user.click(within(dlg).getByRole("button", { name: "Create" }));
    expect(await within(dlg).findByRole("alert")).toHaveTextContent("Name rejected");
    expect(within(dlg).getByLabelText("Board name")).toHaveValue("X"); // typing is not lost
  });
});

describe("renaming a board", () => {
  it("renames it from the ⋯ menu, with the current name filled in", async () => {
    seedBoards();
    const user = await renderDashboard();
    await user.click(screen.getByRole("button", { name: "Options for Old plan" }));
    await user.click(screen.getByRole("menuitem", { name: "Rename" }));

    const dlg = screen.getByRole("dialog", { name: "Rename board" });
    const input = within(dlg).getByLabelText("Board name");
    expect(input).toHaveValue("Old plan");
    await user.clear(input);
    await user.type(input, "Older plan");
    await user.click(within(dlg).getByRole("button", { name: "Save" }));

    await waitFor(() => expect(fake.row("boards", "old")).toMatchObject({ name: "Older plan" }));
    expect(fake.row("boards", "new")).toMatchObject({ name: "New plan" });
    await waitFor(() => expect(liveRegion()).toHaveTextContent("Board renamed to Older plan"));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("returns focus to the ⋯ button when the dialog closes (accessibility regression)", async () => {
    seedBoards();
    const user = await renderDashboard();
    const trigger = screen.getByRole("button", { name: "Options for Old plan" });
    await user.click(trigger);
    await user.click(screen.getByRole("menuitem", { name: "Rename" }));
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });
});

describe("deleting a board", () => {
  it("asks first, naming the board, then deletes it", async () => {
    seedBoards();
    const user = await renderDashboard();
    await user.click(screen.getByRole("button", { name: "Options for Old plan" }));
    await user.click(screen.getByRole("menuitem", { name: "Delete" }));

    const dlg = screen.getByRole("dialog", { name: "Delete board?" });
    expect(dlg).toHaveTextContent("“Old plan” and all of its cards will be permanently deleted");
    expect(fake.rows("boards")).toHaveLength(2); // nothing deleted until confirmed
    await user.click(within(dlg).getByRole("button", { name: "Delete board" }));

    await waitFor(() => expect(fake.rows("boards").map((b) => b.id)).toEqual(["new"]));
    await waitFor(() => expect(liveRegion()).toHaveTextContent("Deleted board “Old plan”"));
  });

  it("does nothing when cancelled", async () => {
    seedBoards();
    const user = await renderDashboard();
    await user.click(screen.getByRole("button", { name: "Options for Old plan" }));
    await user.click(screen.getByRole("menuitem", { name: "Delete" }));
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Cancel" }));
    expect(fake.rows("boards")).toHaveLength(2);
  });

  it("shows the error inside the dialog if deleting fails", async () => {
    seedBoards();
    fake.failNext("boards", "delete", "Delete blocked");
    const user = await renderDashboard();
    await user.click(screen.getByRole("button", { name: "Options for Old plan" }));
    await user.click(screen.getByRole("menuitem", { name: "Delete" }));
    const dlg = screen.getByRole("dialog", { name: "Delete board?" });
    await user.click(within(dlg).getByRole("button", { name: "Delete board" }));
    expect(await within(dlg).findByRole("alert")).toHaveTextContent("Delete blocked");
    expect(fake.rows("boards")).toHaveLength(2);
  });
});
