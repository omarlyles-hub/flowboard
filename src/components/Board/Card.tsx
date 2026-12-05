import { Badge } from "../../design-system";
import type { Card as CardType } from "../../types";

interface Props {
  card: CardType;
  onOpen: (card: CardType) => void;
}

function parseLocalDate(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function formatDate(iso: string): string {
  return parseLocalDate(iso).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

type Urgency = "overdue" | "soon" | "none";

/** Whole calendar days from today until the due date (negative = past), in local time. */
function daysUntil(iso: string): number {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((parseLocalDate(iso).getTime() - today.getTime()) / 86_400_000);
}

/** Finished cards are never flagged: a past due date on a Done card is just history. */
function urgencyOf(card: CardType): Urgency {
  if (!card.dueDate || card.column === "done") return "none";
  const days = daysUntil(card.dueDate);
  if (days < 0) return "overdue";
  if (days <= 2) return "soon";
  return "none";
}

function dueLabel(card: CardType, urgency: Urgency): string {
  if (!card.dueDate) return "No due date";
  const date = formatDate(card.dueDate);
  if (urgency === "overdue") return `Overdue · ${date}`;
  if (urgency === "soon") {
    const days = daysUntil(card.dueDate);
    return days === 0 ? "Due today" : days === 1 ? "Due tomorrow" : `Due ${date}`;
  }
  return date;
}

/** Figma "TaskCard", extended with priority, assignee and due date. */
export default function Card({ card, onOpen }: Props) {
  const urgency = urgencyOf(card);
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
        <span className={urgency === "none" ? undefined : `task-card__due--${urgency}`}>· {dueLabel(card, urgency)}</span>
        {card.description && (
          <span className="task-card__note" title="Has a description" aria-label="Has a description">
            ≡
          </span>
        )}
      </div>
    </article>
  );
}
