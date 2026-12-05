import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Menu from "./Menu";

function setup(props = {}) {
  const user = userEvent.setup();
  const onRename = vi.fn();
  const onDelete = vi.fn();
  render(
    <>
      <button>Before</button>
      <Menu
        label="Options"
        items={[
          { label: "Rename", onSelect: onRename },
          { label: "Duplicate", onSelect: () => {} },
          { label: "Delete", onSelect: onDelete, danger: true },
        ]}
        {...props}
      />
      <button>After</button>
    </>
  );
  return { user, onRename, onDelete, trigger: screen.getByRole("button", { name: "Options" }) };
}

describe("opening", () => {
  it("opens on click and puts focus on the first item", async () => {
    const { user, trigger } = setup();
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    await user.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("menuitem", { name: "Rename" })).toHaveFocus();
  });

  it("shows a header (such as who is signed in) outside the list of items", async () => {
    const { user, trigger } = setup({ header: <span>Signed in as sam@example.com</span> });
    await user.click(trigger);
    const header = screen.getByText("Signed in as sam@example.com");
    expect(header.closest('[role="menu"]')).toBeNull();
  });

  it("can use custom content such as an avatar as its button", () => {
    render(<Menu label="Account menu" trigger={<span>S</span>} items={[{ label: "Sign out", onSelect: () => {} }]} />);
    expect(screen.getByRole("button", { name: "Account menu" })).toHaveTextContent("S");
  });
});

describe("keyboard (accessibility regression: it used to have no arrow-key support)", () => {
  it("moves with the arrow keys, wrapping at both ends", async () => {
    const { user, trigger } = setup();
    await user.click(trigger);
    await user.keyboard("{ArrowDown}");
    expect(screen.getByRole("menuitem", { name: "Duplicate" })).toHaveFocus();
    await user.keyboard("{ArrowDown}{ArrowDown}");
    expect(screen.getByRole("menuitem", { name: "Rename" })).toHaveFocus(); // wrapped to the top
    await user.keyboard("{ArrowUp}");
    expect(screen.getByRole("menuitem", { name: "Delete" })).toHaveFocus(); // wrapped to the bottom
  });

  it("jumps to the first and last item with Home and End", async () => {
    const { user, trigger } = setup();
    await user.click(trigger);
    await user.keyboard("{End}");
    expect(screen.getByRole("menuitem", { name: "Delete" })).toHaveFocus();
    await user.keyboard("{Home}");
    expect(screen.getByRole("menuitem", { name: "Rename" })).toHaveFocus();
  });

  it("closes with Esc and returns focus to its button", async () => {
    const { user, trigger } = setup();
    await user.click(trigger);
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it("closes with Tab and carries on to the next control after its button (focus is not lost)", async () => {
    const { user, trigger } = setup();
    await user.click(trigger);
    await user.keyboard("{Tab}");
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "After" })).toHaveFocus();
  });

  it("closes when you click elsewhere", async () => {
    const { user, trigger } = setup();
    await user.click(trigger);
    await user.click(screen.getByRole("button", { name: "Before" }));
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });
});

describe("choosing an item", () => {
  it("runs it, and the menu closes", async () => {
    const { user, trigger, onDelete } = setup();
    await user.click(trigger);
    await user.click(screen.getByRole("menuitem", { name: "Delete" }));
    expect(onDelete).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  it("works from the keyboard with Enter", async () => {
    const { user, trigger, onRename } = setup();
    await user.click(trigger);
    await user.keyboard("{Enter}");
    expect(onRename).toHaveBeenCalledTimes(1);
  });

  it("returns focus to the button BEFORE running the item, so a dialog it opens can hand focus back (accessibility regression)", async () => {
    const user = userEvent.setup();
    let focusedWhenRun: Element | null = null;
    render(
      <Menu
        label="Options"
        items={[
          {
            label: "Open dialog",
            onSelect: () => {
              focusedWhenRun = document.activeElement;
            },
          },
        ]}
      />
    );
    const trigger = screen.getByRole("button", { name: "Options" });
    await user.click(trigger);
    await user.click(screen.getByRole("menuitem", { name: "Open dialog" }));
    expect(focusedWhenRun).toBe(trigger);
  });
});
