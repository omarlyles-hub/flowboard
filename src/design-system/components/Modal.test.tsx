import { useState } from "react";
import { describe, expect, it } from "vitest";
import { screen } from "@testing-library/react";
import Modal from "./Modal";
import { renderInRoot, setupUser } from "../../test/utils";

function Harness() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)}>Open dialog</button>
      {open && (
        <Modal title="Demo dialog" onClose={() => setOpen(false)}>
          <input aria-label="First field" />
          <button>Last button</button>
        </Modal>
      )}
    </>
  );
}

async function openDialog() {
  const user = setupUser();
  renderInRoot(<Harness />);
  const opener = screen.getByRole("button", { name: "Open dialog" });
  await user.click(opener);
  return { user, opener, dialog: screen.getByRole("dialog", { name: "Demo dialog" }) };
}

describe("opening", () => {
  it("is a labelled modal dialog, rendered outside the app root", async () => {
    const { dialog } = await openDialog();
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(dialog.closest("#root")).toBeNull(); // so making #root inert doesn't disable it
  });

  it("moves focus into the dialog", async () => {
    const { dialog } = await openDialog();
    expect(dialog).toHaveFocus();
  });

  it("hides the rest of the app from keyboard and screen readers while open (accessibility regression)", async () => {
    const { user } = await openDialog();
    expect(document.getElementById("root")).toHaveAttribute("inert");
    await user.keyboard("{Escape}");
    expect(document.getElementById("root")).not.toHaveAttribute("inert");
  });
});

describe("closing", () => {
  it("closes with Esc and returns focus to what opened it", async () => {
    const { user, opener } = await openDialog();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(opener).toHaveFocus();
  });

  it("closes with the × button and returns focus", async () => {
    const { user, opener } = await openDialog();
    await user.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(opener).toHaveFocus();
  });

  it("closes when the dimmed background is clicked, but not when the dialog itself is", async () => {
    const { user, dialog } = await openDialog();
    await user.click(dialog);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    await user.click(dialog.parentElement!); // the overlay
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});

describe("keyboard focus stays inside (accessibility regression)", () => {
  it("wraps from the last control to the first on Tab", async () => {
    const { user, dialog } = await openDialog();
    const last = screen.getByRole("button", { name: "Last button" });
    last.focus();
    await user.tab();
    expect(screen.getByRole("button", { name: "Close" })).toHaveFocus();
    expect(dialog).toContainElement(document.activeElement as HTMLElement);
  });

  it("wraps from the first control to the last on Shift+Tab", async () => {
    const { user } = await openDialog();
    screen.getByRole("button", { name: "Close" }).focus();
    await user.tab({ shift: true });
    expect(screen.getByRole("button", { name: "Last button" })).toHaveFocus();
  });

  it("goes to the last control on Shift+Tab from the dialog itself", async () => {
    const { user } = await openDialog();
    await user.tab({ shift: true });
    expect(screen.getByRole("button", { name: "Last button" })).toHaveFocus();
  });
});
