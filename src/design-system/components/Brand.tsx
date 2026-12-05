import Icon from "./Icon";
import "./Brand.css";

/** App logo tile: primary-colored rounded square with the board icon. */
export function Logo({ size = 32 }: { size?: 32 | 48 }) {
  return (
    <span className={`ds-logo ds-logo--${size}`}>
      <Icon name="logo" size={size === 48 ? 24 : 20} />
    </span>
  );
}

/** Round avatar showing the first letter of a name/email. */
export function Avatar({ name, size = 24 }: { name: string; size?: number }) {
  const letter = (name.trim()[0] ?? "U").toUpperCase();
  return (
    <span className="ds-avatar" style={{ width: size, height: size }} aria-hidden="true">
      {letter}
    </span>
  );
}
