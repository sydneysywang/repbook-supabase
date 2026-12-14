"use client";

import { useSyncExternalStore } from "react";

/**
 * Today's local date as text; changes at local midnight (and is checked
 * again when the tab is shown). Calling it re-renders the component on a
 * new day, so week and month counts roll over even if the page stays open.
 */
export function useToday(): string {
  return useSyncExternalStore(subscribeToDate, todayKey, () => "");
}

function todayKey(): string {
  return new Date().toDateString();
}

function subscribeToDate(onChange: () => void): () => void {
  let timer: ReturnType<typeof setTimeout>;
  const schedule = () => {
    const now = new Date();
    const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    // A second past midnight, so the new date has surely begun.
    timer = setTimeout(() => {
      onChange();
      schedule();
    }, midnight.getTime() - now.getTime() + 1000);
  };
  schedule();
  // Timers sleep with the device: check again when the tab comes back.
  document.addEventListener("visibilitychange", onChange);
  return () => {
    clearTimeout(timer);
    document.removeEventListener("visibilitychange", onChange);
  };
}
