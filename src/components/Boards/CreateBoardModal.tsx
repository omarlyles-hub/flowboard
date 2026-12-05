import { useState } from "react";
import type { FormEvent } from "react";
import { Button, Input, Modal, ModalActions } from "../../design-system";

interface Props {
  /** Should reject on failure so the error can be shown inside the modal. */
  onCreate: (name: string) => Promise<void>;
  onClose: () => void;
  title?: string;
  submitLabel?: string;
  initialName?: string;
}

/** Name prompt used for both creating and renaming a board. */
export default function CreateBoardModal({
  onCreate,
  onClose,
  title = "Create board",
  submitLabel = "Create",
  initialName = "",
}: Props) {
  const [name, setName] = useState(initialName);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    setError(null);
    try {
      await onCreate(name.trim());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
      setBusy(false);
    }
  };

  return (
    <Modal title={title} onClose={onClose} width={448}>
      <form className="ds-modal__form" onSubmit={submit}>
        <Input
          label="Board name"
          autoFocus
          required
          maxLength={100}
          placeholder="e.g. Product Roadmap"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        {error && (
          <p className="banner banner--error" role="alert">
            {error}
          </p>
        )}
        <ModalActions>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={busy}>
            {submitLabel}
          </Button>
        </ModalActions>
      </form>
    </Modal>
  );
}
