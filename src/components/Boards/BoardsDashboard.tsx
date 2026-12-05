import { useEffect, useRef, useState } from "react";
import { announce } from "../../lib/announce";
import { usePageTitle } from "../../lib/usePageTitle";
import { Button, Menu, Tile } from "../../design-system";
import { supabase } from "../../lib/supabase";
import { byNewest, createBoard, deleteBoard, fetchBoards, renameBoard, rowToBoard } from "../../lib/boards";
import type { BoardRow } from "../../lib/boards";
import { navigate } from "../../lib/router";
import type { Board } from "../../types";
import CreateBoardModal from "./CreateBoardModal";
import ConfirmDeleteModal from "./ConfirmDeleteModal";

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });

export default function BoardsDashboard() {
  const [boards, setBoards] = useState<Board[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [renaming, setRenaming] = useState<Board | null>(null);
  const [deleting, setDeleting] = useState<Board | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  usePageTitle("My Boards");
  // Move focus to the heading on arrival so screen readers announce the new page.
  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetchBoards()
      .then((b) => !cancelled && setBoards(b))
      .catch((e) => !cancelled && setError(e instanceof Error ? e.message : "Failed to load boards"))
      .finally(() => !cancelled && setLoading(false));

    const channel = supabase
      .channel("boards-changes")
      .on("postgres_changes", { event: "*", schema: "public", table: "boards" }, (payload) => {
        if (payload.eventType === "DELETE") {
          const id = (payload.old as { id?: string }).id;
          if (id) setBoards((bs) => bs.filter((b) => b.id !== id));
        } else {
          const board = rowToBoard(payload.new as BoardRow);
          setBoards((bs) => [...bs.filter((b) => b.id !== board.id), board].sort(byNewest));
        }
      })
      .subscribe();

    return () => {
      cancelled = true;
      supabase.removeChannel(channel);
    };
  }, []);

  // The modals catch a rejection and show it inline, so these just let errors propagate.
  const handleCreate = async (name: string) => {
    const board = await createBoard(name);
    setBoards((bs) => [...bs.filter((b) => b.id !== board.id), board].sort(byNewest));
    setCreating(false);
    navigate(`/boards/${board.id}`);
  };

  const handleRename = async (name: string) => {
    if (!renaming) return;
    await renameBoard(renaming.id, name);
    setBoards((bs) => bs.map((b) => (b.id === renaming.id ? { ...b, name } : b)));
    setRenaming(null);
    announce(`Board renamed to ${name}`);
  };

  const handleDelete = async () => {
    if (!deleting) return;
    await deleteBoard(deleting.id);
    setBoards((bs) => bs.filter((b) => b.id !== deleting.id));
    setDeleting(null);
    announce(`Deleted board “${deleting.name}”`);
  };

  return (
    <main className="page-container">
      <div className="page-header">
        <h1 ref={headingRef} tabIndex={-1} className="text-heading-xl">
          My Boards
        </h1>
        <Button variant="accent" icon="plus" onClick={() => setCreating(true)}>
          New Board
        </Button>
      </div>
      {error && (
        <p className="banner banner--error" role="alert">
          {error}
        </p>
      )}
      {loading ? (
        <p className="text-body-sm text-muted">Loading boards…</p>
      ) : boards.length === 0 ? (
        <div className="empty-state">
          <p className="text-body-md">You don’t have any boards yet.</p>
          <p className="text-body-sm text-muted">A board holds your cards across Backlog, In Progress, In Review and Done.</p>
          <Button variant="accent" icon="plus" onClick={() => setCreating(true)}>
            Create your first board
          </Button>
        </div>
      ) : (
        <div className="tile-grid">
          {boards.map((b) => (
            <div key={b.id} className="tile-wrap">
              <Tile title={b.name} meta={`Created ${formatDate(b.createdAt)}`} onClick={() => navigate(`/boards/${b.id}`)} />
              <Menu
                className="tile-wrap__menu"
                label={`Options for ${b.name}`}
                items={[
                  { label: "Rename", onSelect: () => setRenaming(b) },
                  { label: "Delete", danger: true, onSelect: () => setDeleting(b) },
                ]}
              />
            </div>
          ))}
        </div>
      )}
      {creating && <CreateBoardModal onCreate={handleCreate} onClose={() => setCreating(false)} />}
      {renaming && (
        <CreateBoardModal
          title="Rename board"
          submitLabel="Save"
          initialName={renaming.name}
          onCreate={handleRename}
          onClose={() => setRenaming(null)}
        />
      )}
      {deleting && <ConfirmDeleteModal boardName={deleting.name} onConfirm={handleDelete} onClose={() => setDeleting(null)} />}
    </main>
  );
}
