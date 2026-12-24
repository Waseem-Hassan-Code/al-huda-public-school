"use client";

// Keeps the sidebar and top bar on screen while moving between pages.
// Every page still wraps itself in <MainLayout>; MainLayout tells this shell it
// is there, and the shell (which lives in the root layout and is never rebuilt
// on navigation) draws the sidebar and top bar. So the menu keeps its scroll
// position and open sections, and only the page content changes.

import React, { createContext, useCallback, useContext, useLayoutEffect, useMemo, useState } from "react";
import { Box } from "@mui/material";
import { useAppSelector } from "@/store";
import Sidebar from "./Sidebar";
import Topbar from "./Topbar";
import LicenseGate from "./LicenseGate";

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

  // The same elements in the same places whether or not the menu shows, so pages are never rebuilt
  return (
    <ShellContext.Provider value={value}>
      <Box sx={show ? { display: "flex", minHeight: "100vh", backgroundColor: "#f5f7fa" } : undefined}>
        {show ? <Sidebar /> : null}
        {show ? <Topbar /> : null}
        <Box
          sx={
            show
              ? {
                  flexGrow: 1,
                  p: 3,
                  pt: 10,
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
        </Box>
      </Box>
    </ShellContext.Provider>
  );
}
