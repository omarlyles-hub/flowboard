import { describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import ToastStack, { TOAST_DURATION_MS } from "./Toast";

const toast = { id: "t1", message: "Deleted “Alpha”" };

function setup() {
  vi.useFakeTimers();
  const onDismiss = vi.fn();
  const onAction = vi.fn();
  render(<ToastStack toasts={[toast]} onAction={onAction} onDismiss={onDismiss} />);
  const el = screen.getByText(toast.message).closest(".ds-toast") as HTMLElement;
  return { onDismiss, onAction, el };
}
const wait = (ms: number) => act(() => void vi.advanceTimersByTime(ms));

describe("how long a toast lasts (accessibility regression: it used to vanish after 5 seconds)", () => {
  it("lasts 10 seconds", () => {
    expect(TOAST_DURATION_MS).toBe(10_000);
    const { onDismiss } = setup();
    wait(9_900);
    expect(onDismiss).not.toHaveBeenCalled();
    wait(200);
    expect(onDismiss).toHaveBeenCalledWith("t1");
  });

  it("stops counting while the pointer is over it, then resumes with the time that was left", () => {
    const { onDismiss, el } = setup();
    wait(4_000);
    fireEvent.mouseEnter(el);
    wait(60_000); // however long the pointer stays, it is not dismissed
    expect(onDismiss).not.toHaveBeenCalled();

    fireEvent.mouseLeave(el);
    wait(5_900); // 6 seconds were left
    expect(onDismiss).not.toHaveBeenCalled();
    wait(200);
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it("stops counting while keyboard focus is inside it", () => {
    const { onDismiss } = setup();
    const undo = screen.getByRole("button", { name: "Undo" });
    wait(2_000);
    fireEvent.focus(undo);
    wait(60_000);
    expect(onDismiss).not.toHaveBeenCalled();
    fireEvent.blur(undo);
    wait(8_100);
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});

describe("the toast", () => {
  it("runs the action (Undo) when it is clicked", () => {
    const { onAction } = setup();
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(onAction).toHaveBeenCalledWith("t1");
  });

  it("is announced once: the stack is the only live region", () => {
    setup();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(screen.getByText(toast.message).closest("[aria-live]")).toHaveAttribute("aria-live", "polite");
  });
});
