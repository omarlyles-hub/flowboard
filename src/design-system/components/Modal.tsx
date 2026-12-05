import { useEffect, useId, useRef, useState } from "react";
import type { KeyboardEvent, ReactNode } from "react";
import { createPortal } from "react-dom";
import IconButton from "./IconButton";
import "./Modal.css";

interface Props {
  title: string;
  onClose: () => void;
  width?: number;
  children: ReactNode;
}

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Centered dialog on a dimmed overlay. Closes on Esc, overlay click, or the close button.
 * While open: focus moves into the dialog and stays there (Tab wraps), the rest of the app is
 * made inert so assistive tech can't reach it, and focus returns to what opened the dialog.
 */
export default function Modal({ title, onClose, width = 512, children }: Props) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  // Captured during the first render, before any autoFocus inside the dialog takes focus.
  const [opener] = useState(() => document.activeElement as HTMLElement | null);

  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  useEffect(() => {
    const app = document.getElementById("root");
    app?.setAttribute("inert", "");
    const dialog = dialogRef.current;
    // A field with autoFocus already holds focus; otherwise land on the dialog itself.
    if (dialog && !dialog.contains(document.activeElement)) dialog.focus();
    return () => {
      app?.removeAttribute("inert");
      if (opener?.isConnected) opener.focus();
    };
  }, [opener]);

  const trapTab = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "Tab") return;
    const dialog = dialogRef.current;
    if (!dialog) return;
    const items = Array.from(dialog.querySelectorAll<HTMLElement>(FOCUSABLE));
    if (items.length === 0) {
      e.preventDefault();
      return;
    }
    const first = items[0];
    const last = items[items.length - 1];
    const active = document.activeElement;
    if (e.shiftKey && (active === first || active === dialog)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && active === last) {
      e.preventDefault();
      first.focus();
    }
  };

  // Rendered in <body> (outside #root) so making #root inert doesn't disable the dialog.
  return createPortal(
    <div className="ds-modal-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        ref={dialogRef}
        className="ds-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        style={{ maxWidth: width }}
        onKeyDown={trapTab}
      >
        <div className="ds-modal__header">
          <h2 id={titleId} className="text-heading-lg">
            {title}
          </h2>
          <IconButton icon="x" label="Close" onClick={onClose} />
        </div>
        {children}
      </div>
    </div>,
    document.body
  );
}

/** Footer row used by modals: optional destructive action on the left, actions on the right. */
export function ModalActions({ start, children }: { start?: ReactNode; children: ReactNode }) {
  return (
    <div className="ds-modal__actions">
      <div>{start}</div>
      <div className="ds-modal__actions-end">{children}</div>
    </div>
  );
}
