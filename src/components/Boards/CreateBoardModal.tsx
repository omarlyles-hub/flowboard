import { useState } from "react";
import type { FormEvent } from "react";
import { Button, Input, Modal, ModalActions } from "../../design-system";

interface Props {
  onCreate: (name: string) => Promise<void> | void;
  onClose: () => void;
}

export default function CreateBoardModal({ onCreate, onClose }: Props) {
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    await onCreate(name.trim());
    setBusy(false);
  };

  return (
    <Modal title="Create board" onClose={onClose} width={448}>
      <form className="ds-modal__form" onSubmit={submit}>
        <Input
          label="Board name"
          autoFocus
          required
          placeholder="e.g. Product Roadmap"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <ModalActions>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={busy}>
            Create
          </Button>
        </ModalActions>
      </form>
    </Modal>
  );
}
