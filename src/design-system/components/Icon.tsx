import type { CSSProperties } from "react";
import plus from "../../assets/icons/plus-16.svg";
import upload from "../../assets/icons/upload-24.svg";
import logo from "../../assets/icons/logo-24.svg";
import more from "../../assets/icons/more-24.svg";
import xSlash from "../../assets/icons/x-slash.svg";
import xBackslash from "../../assets/icons/x-backslash.svg";
import "./Icon.css";

// Icons are the SVGs exported from Figma, painted through a CSS mask so they
// take the current text color (works in light and dark themes).
const ICONS = {
  plus: { images: [plus], scale: "100%" },
  upload: { images: [upload], scale: "100%" },
  logo: { images: [logo], scale: "100%" },
  more: { images: [more], scale: "100%" },
  // Figma draws the close icon as two diagonal vectors inset 25% in a 20px box.
  x: { images: [xSlash, xBackslash], scale: "58.33%" },
} as const;

export type IconName = keyof typeof ICONS;

interface Props {
  name: IconName;
  size?: number;
  className?: string;
}

export default function Icon({ name, size = 16, className }: Props) {
  const { images, scale } = ICONS[name];
  const mask = images.map((src) => `url("${src}")`).join(", ");
  const style: CSSProperties = {
    width: size,
    height: size,
    maskImage: mask,
    WebkitMaskImage: mask,
    maskSize: scale,
    WebkitMaskSize: scale,
  };
  return <span className={["ds-icon", className].filter(Boolean).join(" ")} style={style} aria-hidden="true" />;
}
