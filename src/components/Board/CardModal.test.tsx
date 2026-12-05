import { describe, expect, it, vi } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
import CardModal from "./CardModal";
import { makeCard, renderInRoot, setupUser } from "../../test/utils";

function open(props: Partial<Parameters<typeof CardModal>[0]> = {}) {
  const onSave = vi.fn();
  const onClose = vi.fn();
  const user = setupUser();
  renderInRoot(<CardModal title="New card" onSave={onSave} onClose={onClose} {...props} />);
  return { user, onSave, onClose };
}

describe("saving", () => {
  it("saves with only a name: assignee and due date are optional", async () => {
    const { user, onSave } = open();
    await user.type(screen.getByLabelText("Name"), "  Just a name  ");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(onSave).toHaveBeenCalledWith({
      title: "Just a name", // trimmed
      description: "",
      assignee: "",
      priority: "Medium",
      dueDate: "",
    });
  });

  it("only the name is required", () => {
    open();
    expect(screen.getByLabelText("Name")).toBeRequired();
    expect(screen.getByLabelText("Assignee (optional)")).not.toBeRequired();
    expect(screen.getByLabelText("Due Date (optional)")).not.toBeRequired();
  });

  it("does not save without a name", async () => {
    const { user, onSave } = open();
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(onSave).not.toHaveBeenCalled();
  });

  it("starts from the card being edited", () => {
    open({ card: makeCard({ title: "Existing", assignee: "Pat", priority: "Low", dueDate: "2026-02-03" }) });
    expect(screen.getByLabelText("Name")).toHaveValue("Existing");
    expect(screen.getByLabelText("Assignee (optional)")).toHaveValue("Pat");
    expect(screen.getByLabelText("Priority")).toHaveValue("Low");
    expect(screen.getByLabelText("Due Date (optional)")).toHaveValue("2026-02-03");
  });
});

describe("text length limits (security regression: they match the database limits)", () => {
  it("limits name, description and assignee", () => {
    open();
    expect(screen.getByLabelText("Name")).toHaveAttribute("maxlength", "200");
    expect(screen.getByLabelText("Description")).toHaveAttribute("maxlength", "5000");
    expect(screen.getByLabelText("Assignee (optional)")).toHaveAttribute("maxlength", "100");
  });
});

describe("assignee suggestions", () => {
  it("offers the names already used on the board", () => {
    open({ assigneeOptions: ["Pat", "Sam"] });
    const input = screen.getByLabelText("Assignee (optional)");
    const list = document.getElementById(input.getAttribute("list")!)!;
    expect(Array.from(list.querySelectorAll("option")).map((o) => o.getAttribute("value"))).toEqual(["Pat", "Sam"]);
  });

  it("offers no list when there are no names yet", () => {
    open({ assigneeOptions: [] });
    expect(screen.getByLabelText("Assignee (optional)")).not.toHaveAttribute("list");
  });

  it("reuses the existing spelling, so 'sam' does not become a second person", async () => {
    const { user, onSave } = open({ assigneeOptions: ["Sam"] });
    await user.type(screen.getByLabelText("Name"), "Task");
    await user.type(screen.getByLabelText("Assignee (optional)"), "sam");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ assignee: "Sam" }));
  });

  it("keeps a new name as typed", async () => {
    const { user, onSave } = open({ assigneeOptions: ["Sam"] });
    await user.type(screen.getByLabelText("Name"), "Task");
    await user.type(screen.getByLabelText("Assignee (optional)"), "Riley");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ assignee: "Riley" }));
  });
});

describe("closing with unsaved changes", () => {
  it("closes straight away when nothing changed", async () => {
    const { user, onClose } = open({ card: makeCard({ title: "Same" }) });
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("asks before discarding changes (Cancel button)", async () => {
    const { user, onClose } = open({ card: makeCard({ title: "Same" }) });
    await user.type(screen.getByLabelText("Name"), " edited");
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Discard your unsaved changes?");
    expect(onClose).not.toHaveBeenCalled();
  });

  it("asks before discarding changes (Esc, and the × button)", async () => {
    const { user, onClose } = open();
    await user.type(screen.getByLabelText("Name"), "Draft");
    await user.keyboard("{Escape}");
    expect(screen.getByRole("alert")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Close" }));
    expect(onClose).not.toHaveBeenCalled();
  });

  it("'Keep editing' returns to the form with the typing intact", async () => {
    const { user, onClose } = open();
    await user.type(screen.getByLabelText("Name"), "Draft");
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    await user.click(screen.getByRole("button", { name: "Keep editing" }));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Name")).toHaveValue("Draft");
    expect(onClose).not.toHaveBeenCalled();
  });

  it("'Discard' closes", async () => {
    const { user, onClose } = open();
    await user.type(screen.getByLabelText("Name"), "Draft");
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    await user.click(screen.getByRole("button", { name: "Discard" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("moves focus to 'Keep editing', the safe choice", async () => {
    const { user } = open();
    await user.type(screen.getByLabelText("Name"), "Draft");
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.getByRole("button", { name: "Keep editing" })).toHaveFocus();
  });
});

describe("move controls", () => {
  const moveProps = () => ({
    card: makeCard({ title: "Movable" }),
    column: "backlog" as const,
    canMoveUp: true,
    canMoveDown: false,
    onMoveToColumn: vi.fn(),
    onShift: vi.fn(),
  });

  it("are not shown when creating a card", () => {
    open();
    expect(screen.queryByLabelText("Column")).not.toBeInTheDocument();
  });

  it("call back with the chosen column and direction", async () => {
    const props = moveProps();
    const { user } = open(props);
    await user.selectOptions(screen.getByLabelText("Column"), "In Review");
    expect(props.onMoveToColumn).toHaveBeenCalledWith("in-review");
    await user.click(screen.getByRole("button", { name: "Move up" }));
    expect(props.onShift).toHaveBeenCalledWith(-1);
  });

  it("disable Move down when the card is last", () => {
    open(moveProps());
    expect(screen.getByRole("button", { name: "Move down" })).toBeDisabled();
  });

  it("say they take effect right away (accessibility: no surprise change)", () => {
    open(moveProps());
    expect(screen.getByText(/take effect right away/)).toBeInTheDocument();
  });

  it("moving does not count as an unsaved change", async () => {
    const props = moveProps();
    const { user, onClose } = open(props);
    await user.click(screen.getByRole("button", { name: "Move up" }));
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe("deleting", () => {
  it("shows Delete only when editing, and calls back", async () => {
    const onDelete = vi.fn();
    const { user } = open({ card: makeCard(), onDelete });
    await user.click(screen.getByRole("button", { name: "Delete card" }));
    expect(onDelete).toHaveBeenCalled();
  });

  it("does not show Delete when creating", () => {
    open();
    expect(screen.queryByRole("button", { name: "Delete card" })).not.toBeInTheDocument();
  });

  it("a due date typed in is passed through", async () => {
    const { user, onSave } = open();
    await user.type(screen.getByLabelText("Name"), "Dated");
    fireEvent.change(screen.getByLabelText("Due Date (optional)"), { target: { value: "2026-09-09" } });
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ dueDate: "2026-09-09" }));
  });
});
