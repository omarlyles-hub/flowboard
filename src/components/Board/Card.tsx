import { Badge } from "../../design-system";
import type { Card as CardType } from "../../types";

interface Props {
  card: CardType;
  onOpen: (card: CardType) => void;
}

function formatDate(iso: string): string {
  if (!iso) return "No due date";
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

/** Figma "TaskCard", extended with priority, assignee and due date. */
export default function Card({ card, onOpen }: Props) {
  return (
    <article
      className="task-card"
      draggable
      tabIndex={0}
      aria-label={`${card.title}, open to edit`}
      onDragStart={(e) => {
        e.dataTransfer.setData("text/plain", card.id);
        e.dataTransfer.effectAllowed = "move";
      }}
      onClick={() => onOpen(card)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onOpen(card);
        }
      }}
    >
      <p className="task-card__title text-body-sm">{card.title}</p>
      <div className="task-card__meta text-caption text-muted">
        <Badge variant={card.priority.toLowerCase() as "high" | "medium" | "low"}>{card.priority}</Badge>
        <span>{card.assignee || "Unassigned"}</span>
        <span>· {formatDate(card.dueDate)}</span>
      </div>
    </article>
  );
}
