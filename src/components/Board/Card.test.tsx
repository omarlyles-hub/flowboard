import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Card from "./Card";
import { dateFromToday, makeCard } from "../../test/utils";

const renderCard = (overrides = {}, props = {}) => {
  const onOpen = vi.fn();
  const card = makeCard({ title: "Write docs", ...overrides });
  render(<Card card={card} onOpen={onOpen} {...props} />);
  return { card, onOpen, button: screen.getByRole("button", { name: "Write docs" }) };
};

describe("what a card shows", () => {
  it("shows the title, priority, assignee and due date", () => {
    renderCard({ priority: "High", assignee: "Sam", dueDate: "2030-03-04" });
    expect(screen.getByText("High")).toBeInTheDocument();
    expect(screen.getByText("Sam")).toBeInTheDocument();
    expect(screen.getByText(/Mar 4, 2030/)).toBeInTheDocument();
  });

  it("says 'Unassigned' and 'No due date' when those are left empty (both are optional)", () => {
    renderCard({ assignee: "", dueDate: "" });
    expect(screen.getByText("Unassigned")).toBeInTheDocument();
    expect(screen.getByText(/No due date/)).toBeInTheDocument();
  });

  it("marks a card that has a description", () => {
    renderCard({ description: "Details" });
    expect(screen.getByText("Has a description")).toBeInTheDocument();
  });

  it("shows no marker when there is no description", () => {
    renderCard({ description: "" });
    expect(screen.queryByText("Has a description")).not.toBeInTheDocument();
  });
});

describe("due-date urgency", () => {
  /** The due-date span: the one that starts with the "·" separator. */
  const dueSpan = () =>
    Array.from(document.querySelectorAll<HTMLElement>(".task-card__meta span")).find((s) => s.textContent?.startsWith("·"))!;

  it("flags a past due date as overdue", () => {
    renderCard({ dueDate: dateFromToday(-1) });
    expect(dueSpan()).toHaveClass("task-card__due--overdue");
    expect(dueSpan()).toHaveTextContent(/Overdue ·/);
  });

  it.each([
    [0, "Due today"],
    [1, "Due tomorrow"],
    [2, "Due "],
  ])("flags a date %i days away as due soon", (days, text) => {
    renderCard({ dueDate: dateFromToday(days) });
    expect(dueSpan()).toHaveClass("task-card__due--soon");
    expect(dueSpan()).toHaveTextContent(text);
  });

  it("does not flag a date three or more days away", () => {
    renderCard({ dueDate: dateFromToday(3) });
    expect(dueSpan().className).toBe("");
  });

  it("never flags a card in Done, even with a past due date", () => {
    renderCard({ dueDate: dateFromToday(-10), column: "done" });
    expect(screen.queryByText(/Overdue/)).not.toBeInTheDocument();
    expect(document.querySelector(".task-card__due--overdue")).toBeNull();
  });
});

describe("opening and dragging", () => {
  it("opens when clicked", async () => {
    const { onOpen, card, button } = renderCard();
    await userEvent.click(button);
    expect(onOpen).toHaveBeenCalledWith(card);
  });

  it("opens with Enter and with Space from the keyboard", async () => {
    const { onOpen, button } = renderCard();
    button.focus();
    await userEvent.keyboard("{Enter}");
    await userEvent.keyboard(" ");
    expect(onOpen).toHaveBeenCalledTimes(2);
  });

  it("can be dragged", () => {
    const { button } = renderCard();
    expect(button).toHaveAttribute("draggable", "true");
  });

  it("shows the drop line when told it is the drop target", () => {
    const { button } = renderCard({}, { dropBefore: true });
    expect(button).toHaveClass("task-card--drop-before");
  });
});

describe("screen reader description (accessibility regression)", () => {
  it("is a button named by its title, and described by its details", () => {
    const { button } = renderCard({ priority: "High", assignee: "Sam", dueDate: dateFromToday(-1), description: "x" });
    expect(button).toHaveAccessibleName("Write docs");
    // Previously the card was announced as only "title, open to edit": priority, assignee and
    // due date were never spoken when it took focus.
    const description = button.getAttribute("aria-describedby");
    expect(description).toBeTruthy();
    const text = document.getElementById(description!)!.textContent!;
    expect(text).toContain("High");
    expect(text).toContain("Sam");
    expect(text).toContain("Overdue");
    expect(text).toContain("Has a description");
  });
});
