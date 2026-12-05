import type { ReactNode } from "react";
import "./Badge.css";

export type BadgeVariant = "count" | "high" | "medium" | "low";

export default function Badge({ variant = "count", children }: { variant?: BadgeVariant; children: ReactNode }) {
  return <span className={`ds-badge ds-badge--${variant}`}>{children}</span>;
}
