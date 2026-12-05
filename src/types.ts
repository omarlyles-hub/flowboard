export type ColumnId = "backlog" | "in-progress" | "in-review" | "done";
export type Priority = "High" | "Medium" | "Low";

export interface Board {
  id: string;
  name: string;
  createdAt: string; // ISO timestamp
}

export interface Card {
  id: string;
  boardId: string;
  title: string;
  description: string;
  assignee: string;
  priority: Priority;
  dueDate: string; // YYYY-MM-DD
  column: ColumnId;
  createdAt: string; // ISO timestamp
  position: number; // order within the column (lower = higher up); fractional so cards can be inserted between others
}

export type CardDraft = Pick<Card, "title" | "description" | "assignee" | "priority" | "dueDate">;

export const COLUMNS: { id: ColumnId; label: string }[] = [
  { id: "backlog", label: "Backlog" },
  { id: "in-progress", label: "In Progress" },
  { id: "in-review", label: "In Review" },
  { id: "done", label: "Done" },
];

export const PRIORITIES: Priority[] = ["High", "Medium", "Low"];
