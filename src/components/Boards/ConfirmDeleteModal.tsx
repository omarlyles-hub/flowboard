import { useState } from "react";
import { Button, Modal, ModalActions } from "../../design-system";

interface Props {
  boardName: string;
  /** Should reject on failure so the error can be shown inside the modal. */
  onConfirm: () => Promise<void>;
  onClose: () => void;
}

export default function ConfirmDeleteModal({ boardName, onConfirm, onClose }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const confirm = async () => {
    setBusy(true);
    setError(null);
    try {
      await onConfirm();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete the board");
      setBusy(false);
    }
  };

  return (
    <Modal title="Delete board?" onClose={onClose} width={448}>
      <div className="ds-modal__form">
        <p className="text-body-sm">
          “{boardName}” and all of its cards will be permanently deleted. This can’t be undone.
        </p>
        {error && (
          <p className="banner banner--error" role="alert">
            {error}
          </p>
        )}
        <ModalActions>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="danger-text" onClick={confirm} disabled={busy}>
            {busy ? "Deleting…" : "Delete board"}
          </Button>
        </ModalActions>
      </div>
    </Modal>
  );
}
