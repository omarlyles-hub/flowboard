import type { ButtonHTMLAttributes } from "react";
import Icon from "./Icon";
import type { IconName } from "./Icon";
import "./Button.css";

export type ButtonVariant = "primary" | "accent" | "secondary" | "ghost" | "danger-text";

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  icon?: IconName;
  fullWidth?: boolean;
}

export default function Button({
  variant = "primary",
  icon,
  fullWidth,
  className,
  children,
  type = "button",
  ...rest
}: Props) {
  const cls = ["ds-button", `ds-button--${variant}`, fullWidth && "ds-button--full", className]
    .filter(Boolean)
    .join(" ");
  return (
    <button type={type} className={cls} {...rest}>
      {icon && <Icon name={icon} size={18} />}
      {children}
    </button>
  );
}
