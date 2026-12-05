import { useEffect, useId } from "react";
import type { ReactNode } from "react";
import IconButton from "./IconButton";
import "./Modal.css";

interface Props {
  title: string;
  onClose: () => void;
  width?: number;
  children: ReactNode;
}

/** Centered dialog on a dimmed overlay. Closes on Esc, overlay click, or the close button. */
export default function Modal({ title, onClose, width = 512, children }: Props) {
  const titleId = useId();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="ds-modal-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        className="ds-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        style={{ maxWidth: width }}
      >
        <div className="ds-modal__header">
          <h2 id={titleId} className="text-heading-lg">
            {title}
          </h2>
          <IconButton icon="x" label="Close" onClick={onClose} />
        </div>
        {children}
      </div>
    </div>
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
