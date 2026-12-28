"use client";

// Menu pages with a NEW tag (from the last "What's new"): the tag goes once the
// person has opened that page. Kept on this computer, per signed-in person.
import { useEffect, useRef, useState } from "react";
import { newPages, visitedPage } from "@/lib/whats-new";

export function useNewPages(userId: string | undefined, pathname: string): Set<string> {
  const [pages, setPages] = useState<Set<string>>(new Set());
  const here = useRef(pathname);
  here.current = pathname;

  useEffect(() => {
    if (!userId) return;
    // The page open right now counts as opened (also when its tag only just appeared)
    const load = () => {
      if (here.current) visitedPage(userId, here.current);
      setPages(newPages(userId));
    };
    load();
    const onStorage = (e: StorageEvent) => {
      if (e.key?.startsWith("whats-new:")) load();
    };
    window.addEventListener("campusly:whats-new", load);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("campusly:whats-new", load);
      window.removeEventListener("storage", onStorage);
    };
  }, [userId]);

  useEffect(() => {
    if (userId && pathname) visitedPage(userId, pathname);
  }, [userId, pathname]);

  return pages;
}
