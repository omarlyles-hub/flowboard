import { useState } from "react";
import type { DragEvent } from "react";
import { Badge, Icon } from "../../design-system";
import type { Card as CardType, ColumnId } from "../../types";
import Card from "./Card";

interface Props {
  id: ColumnId;
  label: string;
  cards: CardType[];
  onDropCard: (cardId: string, column: ColumnId) => void;
  onOpenCard: (card: CardType) => void;
  onAddCard: (column: ColumnId) => void;
}

/** Figma "Status Column": header + count, cards (or dashed empty state), "Add card". */
export default function Column({ id, label, cards, onDropCard, onOpenCard, onAddCard }: Props) {
  const [over, setOver] = useState(false);

  const handleDrop = (e: DragEvent) => {
    e.preventDefault();
    setOver(false);
    const cardId = e.dataTransfer.getData("text/plain");
    if (cardId) onDropCard(cardId, id);
  };

  return (
    <section
      className={`status-column${over ? " is-drag-over" : ""}`}
      data-testid={`column-${id}`}
      aria-label={label}
      onDragOver={(e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
        setOver(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false);
      }}
      onDrop={handleDrop}
    >
      <div className="status-column__header">
        <h2 className="text-body-sm-strong">{label}</h2>
        <Badge>{cards.length}</Badge>
      </div>
      <div className="status-column__cards">
        {cards.length === 0 ? (
          <div className="status-column__empty text-body-sm text-muted">
            <Icon name="upload" size={24} />
            <span>Drop a card here or add one below</span>
          </div>
        ) : (
          cards.map((card) => <Card key={card.id} card={card} onOpen={onOpenCard} />)
        )}
      </div>
      <button type="button" className="status-column__add text-body-sm-strong" onClick={() => onAddCard(id)}>
        <Icon name="plus" size={16} />
        Add card
      </button>
    </section>
  );
}
