import { useEffect, useRef, useState } from "react";
import "./Toast.css";

// WCAG 2.2.1: people need time to find and use the action, so the toast lasts 10s and
// stops counting down while the pointer is over it or focus is inside it.
export const TOAST_DURATION_MS = 10000;

export interface ToastItem {
  id: string;
  message: string;
}

interface ToastProps {
  toast: ToastItem;
  actionLabel: string;
  onAction: (id: string) => void;
  onDismiss: (id: string) => void;
}

function Toast({ toast, actionLabel, onAction, onDismiss }: ToastProps) {
  const [paused, setPaused] = useState(false);
  const remaining = useRef(TOAST_DURATION_MS);

  useEffect(() => {
    if (paused) return;
    const startedAt = Date.now();
    const t = setTimeout(() => onDismiss(toast.id), remaining.current);
    return () => {
      clearTimeout(t);
      remaining.current -= Date.now() - startedAt;
    };
  }, [paused, toast.id, onDismiss]);

  return (
    <div
      className="ds-toast"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <span>{toast.message}</span>
      <button type="button" className="ds-toast__action" onClick={() => onAction(toast.id)}>
        {actionLabel}
      </button>
      <div className="ds-toast__bar" style={{ animationDuration: `${TOAST_DURATION_MS}ms` }} />
    </div>
  );
}

interface StackProps {
  toasts: ToastItem[];
  actionLabel?: string;
  onAction: (id: string) => void;
  onDismiss: (id: string) => void;
}

/**
 * Bottom-center stack. Each toast lives 10s (paused on hover or focus), fades out over its last
 * 300ms, and shows a decay bar. The stack is the single live region, so messages are announced once.
 */
export default function ToastStack({ toasts, actionLabel = "Undo", onAction, onDismiss }: StackProps) {
  return (
    <div className="ds-toast-stack" aria-live="polite">
      {toasts.map((t) => (
        <Toast key={t.id} toast={t} actionLabel={actionLabel} onAction={onAction} onDismiss={onDismiss} />
      ))}
    </div>
  );
}
