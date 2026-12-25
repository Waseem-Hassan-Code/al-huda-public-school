"use client";

// Refresh the current page's data without reloading the whole window.
// The top bar's refresh button (and F5 / Ctrl+R) sends "app:refresh"; MainLayout
// remounts the page so every fetch in it runs again, and the router refreshes
// anything the server rendered.

import { useEffect, useState } from "react";

export const PAGE_REFRESH_EVENT = "app:refresh";

export function refreshPage() {
  window.dispatchEvent(new Event(PAGE_REFRESH_EVENT));
}

/** A number that goes up on each refresh: use it as the page's key. */
export function usePageRefreshKey(onRefresh?: () => void) {
  const [key, setKey] = useState(0);
  useEffect(() => {
    const bump = () => {
      setKey((k) => k + 1);
      onRefresh?.();
    };
    const keys = (e: KeyboardEvent) => {
      if (e.key === "F5" || ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === "r")) {
        e.preventDefault();
        refreshPage();
      }
    };
    window.addEventListener(PAGE_REFRESH_EVENT, bump);
    window.addEventListener("keydown", keys);
    return () => {
      window.removeEventListener(PAGE_REFRESH_EVENT, bump);
      window.removeEventListener("keydown", keys);
    };
  }, [onRefresh]);
  return key;
}
