import "./Tile.css";

interface Props {
  title: string;
  meta?: string;
  onClick?: () => void;
}

/** Selectable card used for the "Project Board" tiles on the dashboard. */
export default function Tile({ title, meta, onClick }: Props) {
  return (
    <button type="button" className="ds-tile" onClick={onClick}>
      <span className="text-heading-lg ds-tile__title">{title}</span>
      {meta && <span className="text-body-sm-strong text-muted">{meta}</span>}
    </button>
  );
}
