import { useEffect, useRef, useState } from "react";
import type { KeyboardEvent, ReactNode } from "react";
import IconButton from "./IconButton";
import type { IconName } from "./Icon";
import "./Menu.css";

export interface MenuItem {
  label: string;
  onSelect: () => void;
  danger?: boolean;
}

interface Props {
  label: string; // accessible name for the trigger
  items: MenuItem[];
  icon?: IconName; // icon-button trigger (default ⋯)
  trigger?: ReactNode; // custom trigger content (such as an avatar), used instead of the icon
  header?: ReactNode; // non-interactive text shown above the items, such as who is signed in
  className?: string;
}

/**
 * Popover menu opened from a button. Keyboard: opens with focus on the first item; Up/Down/Home/End
 * move between items; Esc or Tab closes it and returns focus to the button. Choosing an item also
 * returns focus to the button first, so a dialog opened by the item can hand focus back to it.
 */
export default function Menu({ label, items, icon = "more", trigger, header, className }: Props) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const triggerEl = () => ref.current?.querySelector<HTMLElement>("[data-menu-trigger]") ?? null;
  const itemEls = () => Array.from(ref.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []);
  const close = (returnFocus: boolean) => {
    setOpen(false);
    if (returnFocus) triggerEl()?.focus();
  };

  useEffect(() => {
    if (!open) return;
    itemEls()[0]?.focus();
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        close(true);
      }
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey, true);
    };
  }, [open]);

  const onMenuKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const els = itemEls();
    const i = els.indexOf(document.activeElement as HTMLElement);
    let next = -1;
    if (e.key === "ArrowDown") next = (i + 1) % els.length;
    else if (e.key === "ArrowUp") next = (i - 1 + els.length) % els.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = els.length - 1;
    else if (e.key === "Tab") close(true); // focus returns to the button, then Tab moves on from there
    if (next >= 0) {
      e.preventDefault();
      els[next].focus();
    }
  };

  return (
    <div ref={ref} className={["ds-menu", className].filter(Boolean).join(" ")}>
      {trigger ? (
        <button
          type="button"
          data-menu-trigger
          className="ds-menu__trigger"
          aria-label={label}
          aria-haspopup="menu"
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
        >
          {trigger}
        </button>
      ) : (
        <IconButton
          data-menu-trigger
          icon={icon}
          label={label}
          aria-haspopup="menu"
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
        />
      )}
      {open && (
        <div className="ds-menu__list">
          {header && <div className="ds-menu__header">{header}</div>}
          <div role="menu" aria-label={label} className="ds-menu__items" onKeyDown={onMenuKeyDown}>
            {items.map((item) => (
              <button
                key={item.label}
                type="button"
                role="menuitem"
                tabIndex={-1}
                className={`ds-menu__item text-body-sm${item.danger ? " ds-menu__item--danger" : ""}`}
                onClick={() => {
                  close(true);
                  item.onSelect();
                }}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
