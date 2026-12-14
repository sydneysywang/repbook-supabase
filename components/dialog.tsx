"use client";

import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

import { Button } from "@/components/ui/button";

/**
 * A simple modal panel: a sheet from the bottom on a phone, centred on a
 * laptop. Escape or ✕ closes it; focus returns to whatever opened it.
 * Rendered only while open, so its content's state starts fresh each time.
 * Portaled to <body>: a dialog opened from inside a form (the exercise picker
 * in the template form) must not nest its own <form> in that one, or the
 * browser submits the page natively ("Leave site?"). React still bubbles
 * portal events up the component tree, so the panel stops `submit` there,
 * or the outer form would take it as its own Save.
 * The opener resets `open` when its page is hidden (AGENTS.md → Hidden pages).
 */
export function Dialog({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}) {
  if (!open) return null;
  return (
    <DialogPanel onClose={onClose} title={title}>
      {children}
    </DialogPanel>
  );
}

function DialogPanel({
  onClose,
  title,
  children,
}: {
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    // Focus the first field (e.g. search) unless something inside already has focus.
    if (!panelRef.current?.contains(document.activeElement)) {
      const first = panelRef.current?.querySelector<HTMLElement>(
        "input, select, textarea",
      );
      (first ?? panelRef.current)?.focus();
    }
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      // Escape in an open ⋯ menu closes only the menu.
      if (event.key !== "Escape" || event.defaultPrevented) return;
      if (!document.querySelector('[role="menu"]')) {
        onCloseRef.current();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
      opener?.focus?.();
    };
  }, []);

  return createPortal(
    <div
      onSubmit={(event) => event.stopPropagation()}
      className="fixed inset-0 z-[60] flex items-end justify-center md:items-center md:p-6">
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-foreground/30 backdrop-blur-[2px]"
        onClick={onClose}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="relative flex max-h-[calc(100svh-3rem)] w-full flex-col rounded-t border border-foreground/15 bg-background shadow-xl focus:outline-none md:max-h-[80svh] md:max-w-lg md:rounded"
      >
        <div className="flex items-center justify-between gap-4 border-b border-foreground/15 py-2 pl-5 pr-2">
          <h2 id={titleId} className="truncate text-lg font-bold tracking-tight">
            {title}
          </h2>
          <Button
            variant="ghost"
            size="icon"
            onClick={onClose}
            aria-label="Close"
          >
            <X aria-hidden="true" strokeWidth={1.75} />
          </Button>
        </div>
        <div className="flex-1 overflow-y-auto overscroll-contain px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-4">
          {children}
        </div>
      </div>
    </div>,
    document.body,
  );
}
