"use client";

import { type ReactNode, useEffect, useId, useRef } from "react";
import { PixelIcon } from "./PixelIcon";

/** The browser's own dialog: it handles focus, Escape and the backdrop. */
export function Dialog({ open, title, onClose, children }: { open: boolean; title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current!;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className="panel m-auto w-[min(34rem,calc(100vw-2rem))] p-0 text-text backdrop:bg-black/65 max-sm:mb-4"
    >
      <div className="panel-head">
        <h2 id={titleId} className="font-pixel text-xl">{title}</h2>
        <button type="button" onClick={onClose} aria-label="Close" className="btn btn-quiet btn-icon">
          <PixelIcon name="cross" />
        </button>
      </div>
      <div className="max-h-[70dvh] overflow-y-auto p-4 sm:p-5">{children}</div>
    </dialog>
  );
}
