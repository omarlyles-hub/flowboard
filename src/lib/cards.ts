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
  };
}

export const byCreatedAt = (a: Card, b: Card) => a.createdAt.localeCompare(b.createdAt);

export async function fetchCards(boardId: string): Promise<Card[]> {
  const { data, error } = await supabase
    .from("cards")
    .select("*")
    .eq("board_id", boardId)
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
  fields: Partial<Pick<Card, "title" | "description" | "assignee" | "priority" | "dueDate" | "column">>
): Promise<void> {
  const patch: Partial<CardRow> = {};
  if (fields.title !== undefined) patch.title = fields.title;
  if (fields.description !== undefined) patch.description = fields.description;
  if (fields.assignee !== undefined) patch.assignee = fields.assignee;
  if (fields.priority !== undefined) patch.priority = fields.priority;
  if (fields.dueDate !== undefined) patch.due_date = fields.dueDate || null;
  if (fields.column !== undefined) patch.column_id = fields.column;
  const { error } = await supabase.from("cards").update(patch).eq("id", id);
  if (error) throw error;
}

export async function deleteCardById(id: string): Promise<void> {
  const { error } = await supabase.from("cards").delete().eq("id", id);
  if (error) throw error;
}
