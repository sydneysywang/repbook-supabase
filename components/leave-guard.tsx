"use client";

import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

import { Dialog } from "@/components/dialog";
import { Button } from "@/components/ui/button";

/**
 * "Discard your changes?" for an edit form with unsaved edits (template,
 * past workout; never the active workout). Asks before:
 * - any in-app link: the tabs, Back, About, the wordmark,
 * - a button marked `data-leave-guard` (Sign out): after Discard it's
 *   clicked again, this time without asking,
 * - the form's own Cancel (call `requestLeave(href)`, or `requestDiscard(then)`
 *   for an in-place edit that stays on the page),
 * - a reload or closing the tab (the browser's own prompt).
 * Keep editing stays put with the edits intact; Discard calls `onDiscard`
 * (end the draft), then goes.
 */
export function useLeaveGuard({
  dirty,
  onDiscard,
}: {
  dirty: boolean;
  onDiscard: () => void;
}) {
  const router = useRouter();
  /**
   * Where the user was going: a link's address, a guarded button, or what to
   * do after Discard (an in-place Cancel).
   */
  const [pending, setPending] = useState<
    | { href: string }
    | { button: HTMLElement }
    | { then: () => void }
    | null
  >(null);
  /** Set while re-clicking a guarded button after Discard. */
  const bypassRef = useRef(false);

  const dirtyRef = useRef(dirty);
  useEffect(() => {
    dirtyRef.current = dirty;
  });

  // Effects only run while the page is shown, so a hidden form never asks.
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (bypassRef.current) {
        bypassRef.current = false;
        return;
      }
      if (!dirtyRef.current || event.defaultPrevented || event.button !== 0) {
        return;
      }
      const target = event.target as Element | null;
      const button = target?.closest?.("[data-leave-guard]");
      if (button instanceof HTMLElement && button.tagName !== "A") {
        event.preventDefault();
        event.stopPropagation();
        setPending({ button });
        return;
      }
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
        return; // Opens a new tab: nothing is lost here.
      }
      const link = target?.closest?.("a[href]");
      if (!(link instanceof HTMLAnchorElement)) return;
      if (link.target && link.target !== "_self") return; // New tab.
      const url = new URL(link.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      // A link to this same page (e.g. its own tab) doesn't leave it.
      if (url.pathname === window.location.pathname) return;
      // Capture phase on document runs before Next's <Link> handler.
      event.preventDefault();
      event.stopPropagation();
      setPending({ href: url.pathname + url.search + url.hash });
    };
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (!dirtyRef.current) return;
      event.preventDefault();
      event.returnValue = "";
    };
    document.addEventListener("click", onClick, true);
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => {
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("beforeunload", onBeforeUnload);
    };
  }, []);

  // An open question is short-lived UI: close it when the page is hidden.
  useLayoutEffect(() => () => setPending(null), []);

  /** Leave for `href`, asking first when there are unsaved edits. */
  const requestLeave = (href: string) => {
    if (dirty) setPending({ href });
    else router.push(href);
  };

  /** Ends an in-place edit: asks first when there are unsaved edits. */
  const requestDiscard = (then: () => void) => {
    if (dirty) {
      setPending({ then });
    } else {
      onDiscard();
      then();
    }
  };

  const dialog = (
    <Dialog
      open={pending !== null}
      onClose={() => setPending(null)}
      title="Discard your changes?"
    >
      <div className="flex flex-col gap-5">
        <p className="text-muted-foreground">
          Your unsaved edits will be lost.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="destructive"
            onClick={() => {
              if (!pending) return;
              setPending(null);
              onDiscard();
              if ("href" in pending) {
                router.push(pending.href);
              } else if ("then" in pending) {
                pending.then();
              } else {
                bypassRef.current = true;
                pending.button.click();
              }
            }}
          >
            Discard
          </Button>
          <Button variant="outline" onClick={() => setPending(null)}>
            Keep editing
          </Button>
        </div>
      </div>
    </Dialog>
  );

  return { requestLeave, requestDiscard, dialog };
}
