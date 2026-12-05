import { describe, expect, it } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import { cardRow, cardsIn, column, liveRegion, renderBoard } from "../../test/utils";

const seed = () => [
  cardRow({ id: "a", title: "Fix login bug", assignee: "Sam", priority: "High", position: 1000 }),
  cardRow({
    id: "b",
    title: "Write docs",
    assignee: "sam", // same person, different capitalization
    priority: "Low",
    description: "for onboarding",
    position: 2000,
  }),
  cardRow({ id: "c", title: "Plan launch", assignee: "", priority: "Medium", column_id: "in-progress", position: 1000 }),
  cardRow({ id: "d", title: "Review PR", assignee: "Pat", priority: "High", column_id: "done", position: 1000 }),
];

const search = () => screen.getByRole("searchbox", { name: "Search cards" });
const assigneeFilter = () => screen.getByRole("combobox", { name: "Filter by assignee" });
const priorityFilter = () => screen.getByRole("combobox", { name: "Filter by priority" });

describe("search", () => {
  it("matches the title, the description and the assignee, ignoring capitalization", async () => {
    const { user } = await renderBoard(seed());

    await user.type(search(), "DOCS");
    expect(cardsIn("Backlog")).toEqual(["Write docs"]);

    await user.clear(search());
    await user.type(search(), "onboarding"); // only in a description
    expect(cardsIn("Backlog")).toEqual(["Write docs"]);

    await user.clear(search());
    await user.type(search(), "pat"); // only an assignee
    expect(cardsIn("Done")).toEqual(["Review PR"]);
    expect(cardsIn("Backlog")).toEqual([]);
  });

  it("shows how many cards match, in the header and on each column", async () => {
    const { user } = await renderBoard(seed());
    expect(screen.getByText("4 cards · 1 done")).toBeInTheDocument();

    await user.type(search(), "docs");
    expect(screen.getByText("Showing 1 of 4 cards")).toBeInTheDocument();
    expect(within(column("Backlog")).getByText("1 of 2")).toBeInTheDocument();
  });

  it("says 'No matching cards' in a column the filter emptied (but not in a column that was empty already)", async () => {
    const { user } = await renderBoard(seed());
    await user.type(search(), "docs");
    expect(within(column("In Progress")).getByText("No matching cards")).toBeInTheDocument();
    // "In Review" has no cards at all, so it keeps its usual hint.
    expect(within(column("In Review")).getByText("Drop a card here or add one below")).toBeInTheDocument();
  });
});

describe("assignee and priority filters", () => {
  it("lists each assignee once, whatever the capitalization, plus Unassigned", async () => {
    await renderBoard(seed());
    const options = within(assigneeFilter()).getAllByRole("option").map((o) => o.textContent);
    expect(options).toEqual(["All assignees", "Unassigned", "Pat", "Sam"]);
  });

  it("filters by assignee, treating 'Sam' and 'sam' as the same person", async () => {
    const { user } = await renderBoard(seed());
    await user.selectOptions(assigneeFilter(), "Sam");
    expect(cardsIn("Backlog")).toEqual(["Fix login bug", "Write docs"]);
    expect(cardsIn("In Progress")).toEqual([]);
  });

  it("filters to unassigned cards", async () => {
    const { user } = await renderBoard(seed());
    await user.selectOptions(assigneeFilter(), "Unassigned");
    expect(cardsIn("In Progress")).toEqual(["Plan launch"]);
    expect(cardsIn("Backlog")).toEqual([]);
  });

  it("filters by priority", async () => {
    const { user } = await renderBoard(seed());
    await user.selectOptions(priorityFilter(), "High");
    expect(cardsIn("Backlog")).toEqual(["Fix login bug"]);
    expect(cardsIn("Done")).toEqual(["Review PR"]);
  });

  it("combines filters", async () => {
    const { user } = await renderBoard(seed());
    await user.selectOptions(assigneeFilter(), "Sam");
    await user.selectOptions(priorityFilter(), "Low");
    expect(cardsIn("Backlog")).toEqual(["Write docs"]);
    expect(screen.getByText("Showing 1 of 4 cards")).toBeInTheDocument();
  });
});

describe("clearing filters", () => {
  it("shows Clear only while a filter is on, and restores everything", async () => {
    const { user } = await renderBoard(seed());
    expect(screen.queryByRole("button", { name: "Clear filters" })).not.toBeInTheDocument();

    await user.type(search(), "docs");
    await user.selectOptions(priorityFilter(), "Low");
    await user.click(screen.getByRole("button", { name: "Clear filters" }));

    expect(search()).toHaveValue("");
    expect(priorityFilter()).toHaveValue("");
    expect(cardsIn("Backlog")).toEqual(["Fix login bug", "Write docs"]);
    expect(screen.queryByRole("button", { name: "Clear filters" })).not.toBeInTheDocument();
    expect(screen.getByText("4 cards · 1 done")).toBeInTheDocument();
  });
});

describe("screen reader announcements (accessibility regression)", () => {
  it("announces how many cards match once typing settles, and when filters are cleared", async () => {
    const { user } = await renderBoard(seed());
    await user.type(search(), "docs");
    await waitFor(() => expect(liveRegion()).toHaveTextContent("Showing 1 of 4 cards"), { timeout: 3000 });

    await user.click(screen.getByRole("button", { name: "Clear filters" }));
    await waitFor(() => expect(liveRegion()).toHaveTextContent("Filters cleared. 4 cards"), { timeout: 3000 });
  });
});

describe("the dropdown labels", () => {
  it("are available to screen readers (no visible label, so each has an accessible name)", async () => {
    await renderBoard(seed());
    expect(search()).toBeInTheDocument();
    expect(assigneeFilter()).toBeInTheDocument();
    expect(priorityFilter()).toBeInTheDocument();
  });
});
