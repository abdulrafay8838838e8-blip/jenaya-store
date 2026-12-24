"use client";

import { X } from "lucide-react";
import { useEffect, useRef } from "react";

/** Native dialog: focus is trapped, Escape closes it, and the page behind is inert. */
export function Dialog({
  open,
  onClose,
  label,
  side,
  children,
}: {
  open: boolean;
  onClose: () => void;
  label: string;
  side?: "left" | "right";
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
    document.documentElement.style.overflow = open ? "hidden" : "";
    return () => {
      document.documentElement.style.overflow = "";
    };
  }, [open]);
  const place = side
    ? `h-dvh w-[min(100vw,27rem)] ${side === "right" ? "ml-auto" : "mr-auto"}`
    : "m-auto max-h-[92dvh] w-[min(94vw,58rem)] rounded-tile";
  return (
    <dialog
      ref={ref}
      aria-label={label}
      onClose={onClose}
      onMouseDown={(e) => e.target === ref.current && onClose()}
      className={open ? `flex flex-col overflow-hidden bg-ivory ${side ? "panel-in" : "pop-in"} ${place}` : "hidden"}
    >
      {open && (
        <>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="absolute top-3 right-3 z-10 grid size-11 place-items-center rounded-full bg-paper/90 hover:bg-mist"
          >
            <X aria-hidden className="size-5" />
          </button>
          {children}
        </>
      )}
    </dialog>
  );
}
