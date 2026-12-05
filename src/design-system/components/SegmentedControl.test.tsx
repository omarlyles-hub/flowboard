import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import SegmentedControl from "./SegmentedControl";

const options = [
  { value: "signin", label: "Sign in" },
  { value: "signup", label: "Create account" },
  { value: "other", label: "Other" },
];

function setup(value = "signin") {
  const onChange = vi.fn();
  const user = userEvent.setup();
  render(<SegmentedControl label="Choose" options={options} value={value} onChange={onChange} />);
  return { user, onChange };
}

describe("SegmentedControl (accessibility regression: it was tabs with no panels or arrow keys)", () => {
  it("is a labelled radio group with one option checked", () => {
    setup("signup");
    expect(screen.getByRole("radiogroup", { name: "Choose" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Create account" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "Sign in" })).not.toBeChecked();
  });

  it("is a single Tab stop: only the checked option can be reached with Tab", () => {
    setup("signup");
    expect(screen.getByRole("radio", { name: "Create account" })).toHaveAttribute("tabindex", "0");
    expect(screen.getByRole("radio", { name: "Sign in" })).toHaveAttribute("tabindex", "-1");
  });

  it("selects an option when clicked", async () => {
    const { user, onChange } = setup();
    await user.click(screen.getByRole("radio", { name: "Create account" }));
    expect(onChange).toHaveBeenCalledWith("signup");
  });

  it("moves the selection and focus with the arrow keys, wrapping at the ends", async () => {
    const { user, onChange } = setup();
    screen.getByRole("radio", { name: "Sign in" }).focus();
    await user.keyboard("{ArrowRight}");
    expect(onChange).toHaveBeenLastCalledWith("signup");
    expect(screen.getByRole("radio", { name: "Create account" })).toHaveFocus();

    await user.keyboard("{ArrowLeft}{ArrowLeft}"); // up to the first, then wraps to the last
    expect(onChange).toHaveBeenLastCalledWith("other");
  });
});
