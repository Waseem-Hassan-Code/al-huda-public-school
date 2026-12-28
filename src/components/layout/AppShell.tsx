"use client";

// Keeps the sidebar and top bar on screen while moving between pages.
// Every page still wraps itself in <MainLayout>; MainLayout tells this shell it
// is there, and the shell (which lives in the root layout and is never rebuilt
// on navigation) draws the sidebar and top bar. So the menu keeps its scroll
// position and open sections, and only the page content changes.

import React, { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Box } from "@mui/material";
import { useAppDispatch, useAppSelector } from "@/store";
import { setSidebarCollapsed } from "@/store/uiSlice";
import Sidebar from "./Sidebar";
import Topbar from "./Topbar";
import LicenseGate from "./LicenseGate";
import PauseWatch from "./PauseWatch";
import WhatsNew from "./WhatsNew";

const drawerWidth = 280;
const collapsedDrawerWidth = 72;

const ShellContext = createContext<{ register: () => () => void } | null>(null);

/** Shows the shared sidebar and top bar while `active`. Returns false when there is no shell (MainLayout then draws its own). */
export function useAppShell(active: boolean): boolean {
  const ctx = useContext(ShellContext);
  useLayoutEffect(() => {
    if (!ctx || !active) return;
    return ctx.register();
  }, [ctx, active]);
  return ctx !== null;
}

export default function AppShell({ children }: { children: React.ReactNode }) {
  // How many MainLayouts are on screen (one page leaving and the next arriving overlap)
  const [count, setCount] = useState(0);
  const register = useCallback(() => {
    setCount((c) => c + 1);
    return () => setCount((c) => c - 1);
  }, []);
  const value = useMemo(() => ({ register }), [register]);
  const { sidebarOpen, sidebarCollapsed } = useAppSelector((state) => state.ui as { sidebarOpen: boolean; sidebarCollapsed: boolean });
  const show = count > 0;
  const width = sidebarCollapsed ? collapsedDrawerWidth : drawerWidth;

  // Narrow window (a laptop, or the window made smaller): the menu folds to icons
  // by itself, and opens again when there is room. A choice made with the menu
  // button stays until the window size crosses the line again.
  const dispatch = useAppDispatch();
  const narrowRef = useRef<boolean | null>(null);
  useEffect(() => {
    const check = () => {
      const narrow = window.innerWidth < 1200;
      if (narrowRef.current === narrow) return;
      narrowRef.current = narrow;
      dispatch(setSidebarCollapsed(narrow));
    };
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, [dispatch]);

  // The same elements in the same places whether or not the menu shows, so pages are never rebuilt
  return (
    <ShellContext.Provider value={value}>
      <Box sx={show ? { display: "flex", minHeight: "100vh", backgroundColor: "var(--page-bg)" } : undefined}>
        {show ? <Sidebar /> : null}
        {show ? <Topbar /> : null}
        {/* Once after each update: what changed (lib/whats-new.ts) */}
        {show ? <WhatsNew /> : null}
        <Box
          sx={
            show
              ? {
                  flexGrow: 1,
                  // Sides and bottom only: a responsive "p" would override the room under the top bar
                  px: { xs: 2, lg: 3 },
                  pb: { xs: 2, lg: 3 },
                  pt: { xs: 10, md: 11 },
                  ml: sidebarOpen ? 0 : `-${width}px`,
                  width: sidebarOpen ? `calc(100% - ${width}px)` : "100%",
                  minWidth: 0,
                  transition: "all .3s cubic-bezier(.2,.8,.2,1)",
                  minHeight: "100vh",
                }
              : undefined
          }
        >
          <LicenseGate active={show}>{children}</LicenseGate>
          {show ? <PauseWatch /> : null}
        </Box>
      </Box>
    </ShellContext.Provider>
  );
}
