import type { ButtonHTMLAttributes } from "react";
import Icon from "./Icon";
import type { IconName } from "./Icon";
import "./IconButton.css";

interface Props extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> {
  icon: IconName;
  label: string; // accessible name (required: there is no visible text)
  size?: number;
}

export default function IconButton({ icon, label, size = 20, className, type = "button", ...rest }: Props) {
  return (
    <button
      type={type}
      className={["ds-icon-button", className].filter(Boolean).join(" ")}
      aria-label={label}
      title={label}
      {...rest}
    >
      <Icon name={icon} size={size} />
    </button>
  );
}
