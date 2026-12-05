import "./SegmentedControl.css";

interface Option<T extends string> {
  value: T;
  label: string;
}

interface Props<T extends string> {
  options: Option<T>[];
  value: T;
  onChange: (value: T) => void;
  label: string;
}

/** Pill-style tab switcher (Figma "Toggle" + "Toggle Controls"). */
export default function SegmentedControl<T extends string>({ options, value, onChange, label }: Props<T>) {
  return (
    <div className="ds-segmented" role="tablist" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="tab"
          aria-selected={o.value === value}
          className={`ds-segmented__item${o.value === value ? " is-active" : ""}`}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
