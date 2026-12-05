import { useRef, useState } from "react";
import type { DragEvent } from "react";
import { Badge, Icon } from "../../design-system";
import type { Card as CardType, ColumnId } from "../../types";
import Card from "./Card";
import { dragState } from "./dnd";

interface Props {
  id: ColumnId;
  label: string;
  cards: CardType[]; // the cards to show (already filtered)
  totalCount: number; // all cards in this column, ignoring filters
  filtering: boolean;
  /** `index` is the drop spot among this column's shown cards, not counting the dragged card. */
  onDropCard: (cardId: string, column: ColumnId, index: number) => void;
  onOpenCard: (card: CardType) => void;
  onAddCard: (column: ColumnId) => void;
}

/** Figma "Status Column": header + count, cards (or dashed empty state), "Add card". */
export default function Column({
  id,
  label,
  cards,
  totalCount,
  filtering,
  onDropCard,
  onOpenCard,
  onAddCard,
}: Props) {
  const [over, setOver] = useState(false);
  const [dropIndex, setDropIndex] = useState<number | null>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // Where would a card dropped at this pointer height land among the other cards?
  const indexAt = (clientY: number) => {
    const nodes = Array.from(listRef.current?.querySelectorAll<HTMLElement>("[data-card-id]") ?? []).filter(
      (n) => n.dataset.cardId !== dragState.id
    );
    const i = nodes.findIndex((n) => {
      const r = n.getBoundingClientRect();
      return clientY < r.top + r.height / 2;
    });
    return i === -1 ? nodes.length : i;
  };

  const reset = () => {
    setOver(false);
    setDropIndex(null);
  };

  const handleDrop = (e: DragEvent) => {
    e.preventDefault();
    const index = indexAt(e.clientY);
    reset();
    const cardId = e.dataTransfer.getData("text/plain");
    if (cardId) onDropCard(cardId, id, index);
  };

  const others = cards.filter((c) => c.id !== dragState.id);
  const lineBeforeId = dropIndex !== null ? others[dropIndex]?.id : undefined;
  const lineAtEnd = dropIndex !== null && dropIndex >= others.length && others.length > 0;

  return (
    <section
      className={`status-column${over ? " is-drag-over" : ""}`}
      data-testid={`column-${id}`}
      aria-label={label}
      onDragOver={(e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
        setOver(true);
        setDropIndex(indexAt(e.clientY));
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) reset();
      }}
      onDrop={handleDrop}
    >
      <div className="status-column__header">
        <h2 className="text-body-sm-strong">{label}</h2>
        <Badge>{filtering ? `${cards.length} of ${totalCount}` : cards.length}</Badge>
      </div>
      <div ref={listRef} className={`status-column__cards${lineAtEnd ? " is-drop-end" : ""}`}>
        {cards.length === 0 ? (
          <div className="status-column__empty text-body-sm text-muted">
            {filtering && totalCount > 0 ? (
              <span>No matching cards</span>
            ) : (
              <>
                <Icon name="plus" size={24} />
                <span>Drop a card here or add one below</span>
              </>
            )}
          </div>
        ) : (
          cards.map((card) => (
            <Card key={card.id} card={card} onOpen={onOpenCard} dropBefore={card.id === lineBeforeId} />
          ))
        )}
      </div>
      <button type="button" className="status-column__add text-body-sm-strong" onClick={() => onAddCard(id)}>
        <Icon name="plus" size={16} />
        Add card
      </button>
    </section>
  );
}
