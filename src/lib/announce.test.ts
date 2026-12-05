import { describe, expect, it, vi } from "vitest";
import { announce } from "./announce";

const region = () => document.body.querySelector<HTMLElement>('[aria-live="polite"].visually-hidden')!;

describe("announce (accessibility regression: status changes were never spoken)", () => {
  it("has a polite, atomic live region ready before the first message, outside the app root", () => {
    expect(region()).toBeInTheDocument();
    expect(region()).toHaveAttribute("aria-atomic", "true");
    expect(region().parentElement).toBe(document.body);
  });

  it("speaks a message shortly after it is announced", () => {
    vi.useFakeTimers();
    announce("Moved “Alpha” to Done");
    expect(region()).toHaveTextContent(""); // cleared first
    vi.advanceTimersByTime(60);
    expect(region()).toHaveTextContent("Moved “Alpha” to Done");
  });

  it("speaks the same message again if it is repeated", () => {
    vi.useFakeTimers();
    announce("Saved");
    vi.advanceTimersByTime(60);
    announce("Saved");
    expect(region()).toHaveTextContent(""); // cleared, so assistive tech sees a fresh change
    vi.advanceTimersByTime(60);
    expect(region()).toHaveTextContent("Saved");
  });
});
