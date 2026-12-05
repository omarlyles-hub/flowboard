import { supabase } from "./supabase";
import type { Board } from "../types";

export interface BoardRow {
  id: string;
  name: string;
  created_at: string;
}

export const rowToBoard = (r: BoardRow): Board => ({ id: r.id, name: r.name, createdAt: r.created_at });

export const byNewest = (a: Board, b: Board) => b.createdAt.localeCompare(a.createdAt);

export async function fetchBoards(): Promise<Board[]> {
  const { data, error } = await supabase.from("boards").select("*").order("created_at", { ascending: false });
  if (error) throw error;
  return (data as BoardRow[]).map(rowToBoard);
}

export async function fetchBoard(id: string): Promise<Board | null> {
  const { data, error } = await supabase.from("boards").select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  return data ? rowToBoard(data as BoardRow) : null;
}

export async function createBoard(name: string): Promise<Board> {
  const { data, error } = await supabase.from("boards").insert({ name }).select().single();
  if (error) throw error;
  return rowToBoard(data as BoardRow);
}

export async function renameBoard(id: string, name: string): Promise<void> {
  const { error } = await supabase.from("boards").update({ name }).eq("id", id);
  if (error) throw error;
}

export async function deleteBoard(id: string): Promise<void> {
  const { error } = await supabase.from("boards").delete().eq("id", id);
  if (error) throw error;
}
