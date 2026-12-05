import { supabase } from "./supabase";
import type { Card, ColumnId, Priority } from "../types";

export interface CardRow {
  id: string;
  board_id: string;
  title: string;
  description: string;
  assignee: string;
  priority: Priority;
  due_date: string | null;
  column_id: ColumnId;
  created_at: string;
  position: number;
}

export function rowToCard(r: CardRow): Card {
  return {
    id: r.id,
    boardId: r.board_id,
    title: r.title,
    description: r.description,
    assignee: r.assignee,
    priority: r.priority,
    dueDate: r.due_date ?? "",
    column: r.column_id,
    createdAt: r.created_at,
    position: r.position,
  };
}

function cardToRow(c: Card): CardRow {
  return {
    id: c.id,
    board_id: c.boardId,
    title: c.title,
    description: c.description,
    assignee: c.assignee,
    priority: c.priority,
    due_date: c.dueDate || null,
    column_id: c.column,
    created_at: c.createdAt,
    position: c.position,
  };
}

/** Display order: by position within a column, oldest first when positions tie. */
export const byPosition = (a: Card, b: Card) => a.position - b.position || a.createdAt.localeCompare(b.createdAt);

export async function fetchCards(boardId: string): Promise<Card[]> {
  const { data, error } = await supabase
    .from("cards")
    .select("*")
    .eq("board_id", boardId)
    .order("position", { ascending: true })
    .order("created_at", { ascending: true });
  if (error) throw error;
  return (data as CardRow[]).map(rowToCard);
}

export async function insertCard(card: Card): Promise<void> {
  const { error } = await supabase.from("cards").insert(cardToRow(card));
  if (error) throw error;
}

export async function updateCardFields(
  id: string,
  fields: Partial<Pick<Card, "title" | "description" | "assignee" | "priority" | "dueDate" | "column" | "position">>
): Promise<void> {
  const patch: Partial<CardRow> = {};
  if (fields.title !== undefined) patch.title = fields.title;
  if (fields.description !== undefined) patch.description = fields.description;
  if (fields.assignee !== undefined) patch.assignee = fields.assignee;
  if (fields.priority !== undefined) patch.priority = fields.priority;
  if (fields.dueDate !== undefined) patch.due_date = fields.dueDate || null;
  if (fields.column !== undefined) patch.column_id = fields.column;
  if (fields.position !== undefined) patch.position = fields.position;
  const { error } = await supabase.from("cards").update(patch).eq("id", id);
  if (error) throw error;
}

export async function deleteCardById(id: string): Promise<void> {
  const { error } = await supabase.from("cards").delete().eq("id", id);
  if (error) throw error;
}
