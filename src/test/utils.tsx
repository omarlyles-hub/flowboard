import type { ReactElement } from "react";
import { act, createEvent, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import Board from "../components/Board/Board";
import type { Card } from "../types";
import { fake, TEST_USER } from "./fakeSupabase";

export const BOARD_ID = "00000000-0000-4000-8000-000000000001";

/**
 * Renders into a `<div id="root">`, as in the real page. The dialog marks that element `inert`
 * while open, so tests that check it need it to exist.
 */
export function renderInRoot(ui: ReactElement) {
  const root = document.createElement("div");
  root.id = "root";
  document.body.appendChild(root);
  return render(ui, { container: root });
}

/** A user-event session that works with fake timers when they are on. */
export function setupUser(fakeTimers = false) {
  return userEvent.setup(fakeTimers ? { advanceTimers: vi.advanceTimersByTime } : {});
}

let counter = 0;

/** A card row as stored in the database (snake_case), for seeding the fake. */
export function cardRow(overrides: Record<string, unknown> = {}) {
  counter += 1;
  return {
    id: `card-${counter}`,
    board_id: BOARD_ID,
    title: `Card ${counter}`,
    description: "",
    assignee: "",
    priority: "Medium",
    due_date: null,
    column_id: "backlog",
    position: counter * 1000,
    created_at: new Date(2026, 0, 1, 0, 0, counter).toISOString(),
    ...overrides,
  };
}

/** A card as the app uses it (camelCase), for rendering a single card. */
export function makeCard(overrides: Partial<Card> = {}): Card {
  counter += 1;
  return {
    id: `card-${counter}`,
    boardId: BOARD_ID,
    title: `Card ${counter}`,
    description: "",
    assignee: "",
    priority: "Medium",
    dueDate: "",
    column: "backlog",
    createdAt: new Date(2026, 0, 1, 0, 0, counter).toISOString(),
    position: counter * 1000,
    ...overrides,
  };
}

export function boardRow(overrides: Record<string, unknown> = {}) {
  counter += 1;
  return {
    id: BOARD_ID,
    name: "Roadmap",
    created_at: new Date(2026, 0, 1, 0, counter).toISOString(),
    user_id: TEST_USER.id,
    ...overrides,
  };
}

/** Local-calendar date `daysFromToday` away, as YYYY-MM-DD (the format card due dates use). */
export function dateFromToday(daysFromToday: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysFromToday);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

// ---------------------------------------------------------------------------------------------
// Board helpers
// ---------------------------------------------------------------------------------------------

/** Seed a board (and any cards), render it, and wait until it has loaded. Pass `null` for no board row. */
export async function renderBoard(cards: Record<string, unknown>[] = [], board: Record<string, unknown> | null = {}) {
  if (board !== null) fake.seed("boards", [boardRow(board)]);
  fake.seed("cards", cards);
  const user = setupUser();
  const view = renderInRoot(<Board boardId={BOARD_ID} />);
  await screen.findByRole("heading", { level: 1 });
  return { user, ...view };
}

export const column = (name: string) => screen.getByRole("region", { name });

/** Titles of the cards shown in a column, top to bottom. */
export const cardsIn = (name: string) =>
  within(column(name))
    .queryAllByRole("button")
    .filter((el) => el.classList.contains("task-card"))
    .map((el) => el.querySelector(".task-card__title")?.textContent ?? "");

export const cardNamed = (title: string) => screen.getByRole("button", { name: title });

/** The hidden region that screen readers are told about moves and saves through. */
export const liveRegion = () => document.body.querySelector<HTMLElement>('[aria-live="polite"].visually-hidden')!;

/**
 * jsdom does no layout, so every element reports a 0x0 box. Give each card an 80px-tall box,
 * 100px apart, in document order, so "dropped below the second card" means something.
 */
export function mockCardLayout() {
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
    const id = this.dataset?.cardId;
    if (!id) return { top: 0, bottom: 0, left: 0, right: 0, width: 0, height: 0, x: 0, y: 0, toJSON() {} } as DOMRect;
    const siblings = Array.from(this.parentElement!.querySelectorAll<HTMLElement>("[data-card-id]"));
    const top = siblings.indexOf(this) * 100;
    return { top, bottom: top + 80, left: 0, right: 300, width: 300, height: 80, x: 0, y: top, toJSON() {} } as DOMRect;
  });
}

function dataTransfer() {
  const data: Record<string, string> = {};
  return {
    data,
    effectAllowed: "all",
    dropEffect: "move",
    setData: (type: string, value: string) => {
      data[type] = value;
    },
    getData: (type: string) => data[type] ?? "",
  };
}

/** Drag a card and drop it on a column at a given pointer height (see mockCardLayout for the scale). */
export function dragCardTo(card: HTMLElement, targetColumn: HTMLElement, clientY: number) {
  const dt = dataTransfer();
  const withY = (type: "dragOver" | "drop") => {
    const event = createEvent[type](targetColumn, { dataTransfer: dt });
    Object.defineProperty(event, "clientY", { value: clientY });
    return event;
  };
  fireEvent.dragStart(card, { dataTransfer: dt });
  fireEvent(targetColumn, withY("dragOver"));
  fireEvent(targetColumn, withY("drop"));
  fireEvent.dragEnd(card, { dataTransfer: dt });
}

/** Run something that updates the screen outside a user event (such as a realtime message from the server). */
export const inAct = (fn: () => void) => act(fn);
