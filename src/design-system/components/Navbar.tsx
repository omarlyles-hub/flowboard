import type { ReactNode } from "react";
import "./Navbar.css";

/** Primary top bar: content on the left (brand + links), actions on the right. */
export function Navbar({ start, end }: { start: ReactNode; end?: ReactNode }) {
  return (
    <header className="ds-navbar">
      <div className="ds-navbar__group">{start}</div>
      <div className="ds-navbar__group">{end}</div>
    </header>
  );
}

/** Secondary bar under the navbar: breadcrumb / page context. */
export function SubNavbar({ children }: { children: ReactNode }) {
  return <div className="ds-subnavbar">{children}</div>;
}
