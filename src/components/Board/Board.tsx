import { useCallback, useEffect, useRef, useState } from "react";
import { SubNavbar, ToastStack } from "../../design-system";
import type { ToastItem } from "../../design-system";
import { COLUMNS } from "../../types";
import type { Board as BoardType, Card, CardDraft, ColumnId } from "../../types";
import { supabase } from "../../lib/supabase";
import { announce } from "../../lib/announce";
import { usePageTitle } from "../../lib/usePageTitle";
import { fetchBoard, renameBoard, rowToBoard } from "../../lib/boards";
import type { BoardRow } from "../../lib/boards";
import {
  byPosition,
  deleteCardById,
  fetchCards,
  insertCard,
  rowToCard,
  updateCardFields,
} from "../../lib/cards";
import type { CardRow } from "../../lib/cards";
import Column from "./Column";
import CardModal from "./CardModal";
import FilterBar, { NO_FILTERS, UNASSIGNED, isFiltering } from "./FilterBar";
import type { Filters } from "./FilterBar";

// Cards are ordered by a numeric position. New cards go GAP below the last one; a dropped card
// takes the midpoint of its neighbours. If two neighbours get closer than MIN_GAP the column is renumbered.
const GAP = 1000;
const MIN_GAP = 0.001;

type ModalState =
  | { mode: "closed" }
  | { mode: "new"; column: ColumnId }
  | { mode: "edit"; card: Card };

const upsertLocal = (cs: Card[], card: Card) => [...cs.filter((c) => c.id !== card.id), card].sort(byPosition);

export default function Board({ boardId }: { boardId: string }) {
  const [board, setBoard] = useState<BoardType | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [cards, setCards] = useState<Card[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [modal, setModal] = useState<ModalState>({ mode: "closed" });
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [deleted, setDeleted] = useState<Record<string, Card>>({});
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState("");
  const cancelRename = useRef(false);
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const wasFiltering = useRef(false);

  usePageTitle(notFound ? "Board not found" : (board?.name ?? "Board"));
  // After the board loads, move focus to its heading so screen readers announce the new page.
  useEffect(() => {
    if (!loading) headingRef.current?.focus({ preventScroll: true });
  }, [loading, boardId]);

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

    // Follow renames, and notice if this board is deleted from another tab. Deletes can't be
    // filtered server-side, so match on the id in the payload instead.
    const boardChannel = supabase
      .channel(`board-${boardId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "boards" }, (payload) => {
        if (payload.eventType === "DELETE") {
          if ((payload.old as { id?: string }).id === boardId) setNotFound(true);
        } else if ((payload.new as BoardRow).id === boardId) {
          setBoard(rowToBoard(payload.new as BoardRow));
        }
      })
      .subscribe();

    return () => {
      cancelled = true;
      supabase.removeChannel(channel);
      supabase.removeChannel(boardChannel);
    };
  }, [boardId]);

  const startRename = () => {
    if (!board) return;
    cancelRename.current = false;
    setNameDraft(board.name);
    setEditingName(true);
  };

  const commitRename = () => {
    setEditingName(false);
    const name = nameDraft.trim();
    if (cancelRename.current || !board || !name || name === board.name) return;
    const previous = board.name;
    setBoard({ ...board, name });
    announce(`Board renamed to ${name}`);
    renameBoard(board.id, name).catch((e) => {
      setBoard((b) => (b ? { ...b, name: previous } : b));
      setError(e instanceof Error ? e.message : "Could not rename the board");
    });
  };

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
      announce(`Saved “${draft.title}”`);
    } else if (modal.mode === "new") {
      const card: Card = {
        ...draft,
        id: crypto.randomUUID(),
        boardId,
        column: modal.column,
        createdAt: new Date().toISOString(),
        position: Math.max(0, ...fullColumn(modal.column).map((c) => c.position)) + GAP,
      };
      setCards((cs) => upsertLocal(cs, card));
      void run(() => insertCard(card));
      announce(`Added “${card.title}” to ${COLUMNS.find((c) => c.id === card.column)?.label}`);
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

  // --- Filtering ---
  const filtering = isFiltering(filters);
  const matches = (c: Card) => {
    const q = filters.query.trim().toLowerCase();
    if (q && !`${c.title} ${c.description} ${c.assignee}`.toLowerCase().includes(q)) return false;
    if (filters.assignee === UNASSIGNED && c.assignee) return false;
    if (filters.assignee && filters.assignee !== UNASSIGNED && c.assignee.toLowerCase() !== filters.assignee.toLowerCase())
      return false;
    if (filters.priority && c.priority !== filters.priority) return false;
    return true;
  };
  const shownCards = cards.filter(matches);
  // One entry per person, ignoring capitalization. The spelling on the oldest card wins, so the list
  // doesn't change when cards are reordered.
  const assignees = (() => {
    const byName = new Map<string, string>();
    for (const c of [...cards].sort((a, b) => a.createdAt.localeCompare(b.createdAt))) {
      const key = c.assignee.toLowerCase();
      if (c.assignee && !byName.has(key)) byName.set(key, c.assignee);
    }
    return [...byName.values()].sort((a, b) => a.localeCompare(b));
  })();

  // Tell screen readers how many cards a search or filter left (settles 0.5s after typing stops).
  useEffect(() => {
    const t = setTimeout(() => {
      if (filtering) announce(`Showing ${shownCards.length} of ${cards.length} cards`);
      else if (wasFiltering.current) announce(`Filters cleared. ${cards.length} cards`);
      wasFiltering.current = filtering;
    }, 500);
    return () => clearTimeout(t);
  }, [filtering, shownCards.length, cards.length]);

  // --- Ordering ---
  const announceMove = (card: Card, column: ColumnId, index: number, total: number) =>
    announce(`Moved “${card.title}” to ${COLUMNS.find((c) => c.id === column)?.label}, position ${index + 1} of ${total}`);
  const fullColumn = (column: ColumnId) => cards.filter((c) => c.column === column); // always sorted by position

  // Renumber a whole column (rare: only when two neighbours have run out of room between them).
  const renumberColumn = (card: Card, column: ColumnId, afterId: string | undefined) => {
    const rest = fullColumn(column).filter((c) => c.id !== card.id);
    const at = afterId ? rest.findIndex((c) => c.id === afterId) + 1 : 0;
    const ordered = [...rest.slice(0, at), { ...card, column }, ...rest.slice(at)].map((c, i) => ({
      ...c,
      position: (i + 1) * GAP,
    }));
    setCards((cs) => ordered.reduce(upsertLocal, cs));
    void run(async () => {
      await Promise.all(ordered.map((c) => updateCardFields(c.id, { column: c.column, position: c.position })));
    });
  };

  // Put a card at `index` among `list` (the cards it can be placed between, excluding the card itself).
  const placeCard = (id: string, column: ColumnId, index: number, list: Card[]) => {
    const card = cards.find((c) => c.id === id);
    if (!card) return;
    const others = list.filter((c) => c.id !== id);
    const i = Math.max(0, Math.min(index, others.length));
    const before = others[i - 1];
    const after = others[i];
    // Already sitting between those neighbours: nothing to save.
    if (
      card.column === column &&
      (!before || before.position < card.position) &&
      (!after || card.position < after.position)
    )
      return;
    announceMove(card, column, i, others.length + 1);
    if (before && after && after.position - before.position < MIN_GAP) {
      renumberColumn(card, column, before.id);
      return;
    }
    const position =
      before && after ? (before.position + after.position) / 2 : before ? before.position + GAP : after ? after.position - GAP : GAP;
    setCards((cs) => upsertLocal(cs, { ...card, column, position }));
    void run(() => updateCardFields(id, { column, position }));
  };

  // Drag and drop: the drop spot is among the cards currently shown in that column.
  const dropCard = (id: string, column: ColumnId, index: number) =>
    placeCard(id, column, index, shownCards.filter((c) => c.column === column));
  // The Move controls in the card dialog work on the whole column, ignoring filters.
  const moveToColumn = (id: string, column: ColumnId) => placeCard(id, column, Number.MAX_SAFE_INTEGER, fullColumn(column));
  const shiftCard = (id: string, direction: -1 | 1) => {
    const card = cards.find((c) => c.id === id);
    if (!card) return;
    const list = fullColumn(card.column);
    const target = list.findIndex((c) => c.id === id) + direction;
    if (target >= 0 && target < list.length) placeCard(id, card.column, target, list);
  };

  const editingCard = modal.mode === "edit" ? (cards.find((c) => c.id === modal.card.id) ?? modal.card) : undefined;
  const editingList = editingCard ? fullColumn(editingCard.column) : [];
  const editingIndex = editingCard ? editingList.findIndex((c) => c.id === editingCard.id) : -1;

  return (
    <>
      <main className="board-page">
      <SubNavbar>
        <nav className="breadcrumb" aria-label="Breadcrumb">
          <a className="crumb-link text-body-md-strong text-muted" href="#/boards">
            Boards
          </a>
          <span className="text-body-md text-muted" aria-hidden="true">
            /
          </span>
        </nav>
        {editingName ? (
          <input
            className="board-title-input text-heading-xl"
            aria-label="Board name"
            maxLength={100}
            autoFocus
            value={nameDraft}
            onChange={(e) => setNameDraft(e.target.value)}
            onFocus={(e) => e.currentTarget.select()}
            onBlur={commitRename}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.currentTarget.blur();
              if (e.key === "Escape") {
                cancelRename.current = true;
                e.currentTarget.blur();
              }
            }}
          />
        ) : (
          <h1 ref={headingRef} tabIndex={-1} className="text-heading-xl">
            {notFound || !board ? (
              notFound ? "Board not found" : ""
            ) : (
              <button type="button" className="board-title" title="Click to rename" onClick={startRename}>
                {board.name}
              </button>
            )}
          </h1>
        )}
        {board && !notFound && (
          <span className="text-body-sm text-muted">
            {filtering
              ? `Showing ${shownCards.length} of ${cards.length} cards`
              : `${cards.length} ${cards.length === 1 ? "card" : "cards"} · ${cards.filter((c) => c.column === "done").length} done`}
          </span>
        )}
      </SubNavbar>
      {!loading && !notFound && <FilterBar filters={filters} assignees={assignees} onChange={setFilters} />}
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
        <div className="board-columns">
          {COLUMNS.map((col) => (
            <Column
              key={col.id}
              id={col.id}
              label={col.label}
              cards={shownCards.filter((c) => c.column === col.id)}
              totalCount={fullColumn(col.id).length}
              filtering={filtering}
              onDropCard={dropCard}
              onOpenCard={(card) => setModal({ mode: "edit", card })}
              onAddCard={(column) => setModal({ mode: "new", column })}
            />
          ))}
        </div>
      )}
      </main>
      <ToastStack toasts={toasts} onAction={undoDelete} onDismiss={dismissToast} />
      {modal.mode !== "closed" && (
        <CardModal
          title={
            modal.mode === "edit"
              ? "Edit card"
              : `New card in ${COLUMNS.find((c) => c.id === modal.column)?.label ?? "board"}`
          }
          card={modal.mode === "edit" ? modal.card : undefined}
          assigneeOptions={assignees}
          column={editingCard?.column}
          canMoveUp={editingIndex > 0}
          canMoveDown={editingIndex >= 0 && editingIndex < editingList.length - 1}
          onMoveToColumn={editingCard ? (column) => moveToColumn(editingCard.id, column) : undefined}
          onShift={editingCard ? (direction) => shiftCard(editingCard.id, direction) : undefined}
          onSave={saveCard}
          onDelete={modal.mode === "edit" ? () => deleteCard(modal.card.id) : undefined}
          onClose={() => setModal({ mode: "closed" })}
        />
      )}
    </>
  );
}
