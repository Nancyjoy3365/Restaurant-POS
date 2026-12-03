"use client";

import { useCallback, useSyncExternalStore } from "react";

// A from/to date pair ("YYYY-MM-DD") kept in sessionStorage, so a page's
// picked dates survive a refresh but reset to `today` once the tab closes.
// useSyncExternalStore renders `today` on the server and switches to the
// stored range right after hydration, without a hydration mismatch.

const listeners = new Set<() => void>();

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  window.addEventListener("storage", onChange);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onChange);
  };
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function useStoredDateRange(
  key: string,
  today: string
): [from: string, to: string, setRange: (from: string, to: string) => void] {
  const storageKey = `pos:dateRange:${key}`;

  const raw = useSyncExternalStore(
    subscribe,
    () => {
      try {
        return window.sessionStorage.getItem(storageKey);
      } catch {
        return null;
      }
    },
    () => null
  );

  let from = today;
  let to = today;
  if (raw) {
    const [f, t] = raw.split("|");
    // Ignore anything malformed; ordering is left to each page, which
    // already copes with "to" landing before "from" mid-edit.
    if (DATE_RE.test(f ?? "") && DATE_RE.test(t ?? "")) {
      from = f;
      to = t;
    }
  }

  const setRange = useCallback(
    (f: string, t: string) => {
      try {
        window.sessionStorage.setItem(storageKey, `${f}|${t}`);
      } catch {
        // Storage unavailable (e.g. private mode quota) — nothing to persist.
      }
      listeners.forEach((l) => l());
    },
    [storageKey]
  );

  return [from, to, setRange];
}
