import { useEffect } from "react";
import "./Toast.css";

export const TOAST_DURATION_MS = 5000;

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
  useEffect(() => {
    const t = setTimeout(() => onDismiss(toast.id), TOAST_DURATION_MS);
    return () => clearTimeout(t);
  }, [toast.id, onDismiss]);

  return (
    <div className="ds-toast" role="status">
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

/** Bottom-center stack. Each toast lives 5s, fades out over its last 300ms, and shows a decay bar. */
export default function ToastStack({ toasts, actionLabel = "Undo", onAction, onDismiss }: StackProps) {
  return (
    <div className="ds-toast-stack" aria-live="polite">
      {toasts.map((t) => (
        <Toast key={t.id} toast={t} actionLabel={actionLabel} onAction={onAction} onDismiss={onDismiss} />
      ))}
    </div>
  );
}
