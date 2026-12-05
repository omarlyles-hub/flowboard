import { useCallback, useEffect, useState } from "react";
import { SubNavbar, ToastStack } from "../../design-system";
import type { ToastItem } from "../../design-system";
import { COLUMNS } from "../../types";
import type { Board as BoardType, Card, CardDraft, ColumnId } from "../../types";
import { supabase } from "../../lib/supabase";
import { fetchBoard } from "../../lib/boards";
import {
  byCreatedAt,
  deleteCardById,
  fetchCards,
  insertCard,
  rowToCard,
  updateCardFields,
} from "../../lib/cards";
import type { CardRow } from "../../lib/cards";
import Column from "./Column";
import CardModal from "./CardModal";

type ModalState =
  | { mode: "closed" }
  | { mode: "new"; column: ColumnId }
  | { mode: "edit"; card: Card };

const upsertLocal = (cs: Card[], card: Card) => [...cs.filter((c) => c.id !== card.id), card].sort(byCreatedAt);

export default function Board({ boardId }: { boardId: string }) {
  const [board, setBoard] = useState<BoardType | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [cards, setCards] = useState<Card[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [modal, setModal] = useState<ModalState>({ mode: "closed" });
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [deleted, setDeleted] = useState<Record<string, Card>>({});

  const reload = useCallback(async () => {
    setCards(await fetchCards(boardId));
  }, [boardId]);

  // Load the board + its cards and subscribe to live changes for this board.
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setNotFound(false);
    setCards([]);

    (async () => {
      try {
        const [b, loaded] = await Promise.all([fetchBoard(boardId), fetchCards(boardId)]);
        if (cancelled) return;
        if (!b) setNotFound(true);
        setBoard(b);
        setCards(loaded);
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : "Failed to load board");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    const channel = supabase
      .channel(`cards-${boardId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "cards", filter: `board_id=eq.${boardId}` },
        (payload) => {
          if (payload.eventType === "DELETE") {
            const id = (payload.old as { id?: string }).id;
            if (id) setCards((cs) => cs.filter((c) => c.id !== id));
          } else {
            setCards((cs) => upsertLocal(cs, rowToCard(payload.new as CardRow)));
          }
        }
      )
      .subscribe();

    return () => {
      cancelled = true;
      supabase.removeChannel(channel);
    };
  }, [boardId]);

  // Run a server write; on failure show the error and resync from the database.
  const run = async (op: () => Promise<void>) => {
    try {
      await op();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
      try {
        await reload();
      } catch {
        /* keep the error banner */
      }
    }
  };

  const saveCard = (draft: CardDraft) => {
    if (modal.mode === "edit") {
      const id = modal.card.id;
      setCards((cs) => cs.map((c) => (c.id === id ? { ...c, ...draft } : c)));
      void run(() => updateCardFields(id, draft));
    } else if (modal.mode === "new") {
      const card: Card = {
        ...draft,
        id: crypto.randomUUID(),
        boardId,
        column: modal.column,
        createdAt: new Date().toISOString(),
      };
      setCards((cs) => upsertLocal(cs, card));
      void run(() => insertCard(card));
    }
    setModal({ mode: "closed" });
  };

  const dismissToast = useCallback((toastId: string) => {
    setToasts((ts) => ts.filter((t) => t.id !== toastId));
    setDeleted((d) => {
      const { [toastId]: _removed, ...rest } = d;
      return rest;
    });
  }, []);

  const deleteCard = (id: string) => {
    const card = cards.find((c) => c.id === id);
    if (!card) return;
    setCards((cs) => cs.filter((c) => c.id !== id));
    setModal({ mode: "closed" });
    void run(() => deleteCardById(id));
    const toastId = crypto.randomUUID();
    setDeleted((d) => ({ ...d, [toastId]: card }));
    setToasts((ts) => [...ts, { id: toastId, message: `Deleted "${card.title}"` }]);
  };

  const undoDelete = (toastId: string) => {
    const card = deleted[toastId];
    if (card) {
      // Re-insert with the original id and created_at so it returns to its old spot.
      setCards((cs) => upsertLocal(cs, card));
      void run(() => insertCard(card));
    }
    dismissToast(toastId);
  };

  const moveCard = (id: string, column: ColumnId) => {
    const card = cards.find((c) => c.id === id);
    if (!card || card.column === column) return;
    setCards((cs) => cs.map((c) => (c.id === id ? { ...c, column } : c)));
    void run(() => updateCardFields(id, { column }));
  };

  return (
    <>
      <SubNavbar>
        <a className="crumb-link text-body-md-strong text-muted" href="#/boards">
          Boards
        </a>
        <span className="text-body-md text-muted" aria-hidden="true">
          /
        </span>
        <h1 className="text-heading-xl">{notFound ? "Board not found" : (board?.name ?? "")}</h1>
        {board && <span className="text-body-sm text-muted">{COLUMNS.length} columns</span>}
      </SubNavbar>
      {error && (
        <div className="banner banner--error" role="alert">
          <span>{error}</span>
          <button type="button" className="banner__dismiss" onClick={() => setError(null)}>
            Dismiss
          </button>
        </div>
      )}
      {loading ? (
        <p className="board-message text-body-sm text-muted">Loading board…</p>
      ) : notFound ? (
        <p className="board-message text-body-sm text-muted">
          This board doesn’t exist or was deleted. <a href="#/boards">Back to boards</a>
        </p>
      ) : (
        <main className="board-columns">
          {COLUMNS.map((col) => (
            <Column
              key={col.id}
              id={col.id}
              label={col.label}
              cards={cards.filter((c) => c.column === col.id)}
              onDropCard={moveCard}
              onOpenCard={(card) => setModal({ mode: "edit", card })}
              onAddCard={(column) => setModal({ mode: "new", column })}
            />
          ))}
        </main>
      )}
      <ToastStack toasts={toasts} onAction={undoDelete} onDismiss={dismissToast} />
      {modal.mode !== "closed" && (
        <CardModal
          card={modal.mode === "edit" ? modal.card : undefined}
          onSave={saveCard}
          onDelete={modal.mode === "edit" ? () => deleteCard(modal.card.id) : undefined}
          onClose={() => setModal({ mode: "closed" })}
        />
      )}
    </>
  );
}
