import { useState } from "react";
import type { FormEvent } from "react";
import { Button, Input, Modal, ModalActions, Select, Textarea } from "../../design-system";
import { PRIORITIES } from "../../types";
import type { Card, CardDraft, Priority } from "../../types";

interface Props {
  title?: string; // modal heading, e.g. "New card in Backlog"
  card?: Card; // present when editing
  onSave: (draft: CardDraft) => void;
  onDelete?: () => void;
  onClose: () => void;
}

/** Figma "AddCardModal": Name, Description, Priority, Due Date, plus Assignee. */
export default function CardModal({ title: heading = "Card", card, onSave, onDelete, onClose }: Props) {
  const [title, setTitle] = useState(card?.title ?? "");
  const [description, setDescription] = useState(card?.description ?? "");
  const [assignee, setAssignee] = useState(card?.assignee ?? "");
  const [priority, setPriority] = useState<Priority>(card?.priority ?? "Medium");
  const [dueDate, setDueDate] = useState(card?.dueDate ?? "");

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onSave({ title: title.trim(), description: description.trim(), assignee: assignee.trim(), priority, dueDate });
  };

  return (
    <Modal title={heading} onClose={onClose}>
      <form className="ds-modal__form" onSubmit={submit}>
        <Input
          label="Name"
          autoFocus
          required
          maxLength={200}
          placeholder="Enter card name..."
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        <Textarea
          label="Description"
          labelStyle="caps"
          maxLength={5000}
          placeholder="Add a description..."
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
        <Input
          label="Assignee (optional)"
          labelStyle="caps"
          maxLength={100}
          placeholder="Who is responsible?"
          value={assignee}
          onChange={(e) => setAssignee(e.target.value)}
        />
        <div className="ds-modal__row">
          <Select
            label="Priority"
            labelStyle="caps"
            value={priority}
            onChange={(e) => setPriority(e.target.value as Priority)}
          >
            {PRIORITIES.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </Select>
          <Input
            label="Due Date (optional)"
            labelStyle="caps"
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
          />
        </div>
        <ModalActions
          start={
            onDelete && (
              <Button variant="danger-text" onClick={onDelete}>
                Delete card
              </Button>
            )
          }
        >
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit">Save</Button>
        </ModalActions>
      </form>
    </Modal>
  );
}
