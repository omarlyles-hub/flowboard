import { useId } from "react";
import { Badge } from "../../design-system";
import type { Card as CardType } from "../../types";
import { dragState } from "./dnd";

interface Props {
  card: CardType;
  onOpen: (card: CardType) => void;
  /** Show the drop line above this card while another card is dragged over its column. */
  dropBefore?: boolean;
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
export default function Card({ card, onOpen, dropBefore }: Props) {
  const urgency = urgencyOf(card);
  const titleId = useId();
  const metaId = useId();
  return (
    <article
      className={`task-card${dropBefore ? " task-card--drop-before" : ""}`}
      data-card-id={card.id}
      draggable
      tabIndex={0}
      role="button"
      // Name = the title; description = priority, assignee, due date and the description marker,
      // so a screen reader announces them when the card takes focus.
      aria-labelledby={titleId}
      aria-describedby={metaId}
      onDragStart={(e) => {
        dragState.id = card.id;
        e.dataTransfer.setData("text/plain", card.id);
        e.dataTransfer.effectAllowed = "move";
      }}
      onDragEnd={() => {
        dragState.id = null;
      }}
      onClick={() => onOpen(card)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onOpen(card);
        }
      }}
    >
      <p id={titleId} className="task-card__title text-body-sm">
        {card.title}
      </p>
      <div id={metaId} className="task-card__meta text-caption text-muted">
        <Badge variant={card.priority.toLowerCase() as "high" | "medium" | "low"}>{card.priority}</Badge>
        <span>{card.assignee || "Unassigned"}</span>
        <span className={urgency === "none" ? undefined : `task-card__due--${urgency}`}>· {dueLabel(card, urgency)}</span>
        {card.description && (
          <span className="task-card__note" title="Has a description">
            <span aria-hidden="true">≡</span>
            <span className="visually-hidden">Has a description</span>
          </span>
        )}
      </div>
    </article>
  );
}
