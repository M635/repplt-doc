'use client';

import { ReactNode, useState } from 'react';

export interface DropdownItem {
  label: string;
  onClick: () => void;
  danger?: boolean;
}

export default function Dropdown({
  label,
  title,
  items,
  children,
}: {
  label: ReactNode;
  title?: string;
  items: DropdownItem[];
  children?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div
      className="space-menu"
      style={{ position: 'relative', display: 'inline-flex' }}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        className="head-action"
        title={title}
        onClick={() => setOpen((o) => !o)}
      >
        {label}
      </button>
      {open && (
        <div className="space-menu-pop" style={{ display: 'block' }}>
          {items.map((it, idx) => (
            <div
              key={idx}
              className={
                'space-menu-item' + (it.danger ? ' danger' : '')
              }
              onClick={() => {
                setOpen(false);
                it.onClick();
              }}
            >
              {it.label}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
