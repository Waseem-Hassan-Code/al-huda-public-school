"use client";

import React, { useEffect, useCallback } from "react";
import { Box, CircularProgress } from "@mui/material";
import { keyframes } from "@mui/material/styles";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useAppDispatch, useAppSelector } from "@/store";
import { setUser } from "@/store/authSlice";
import Sidebar from "./Sidebar";
import Topbar from "./Topbar";
import SessionBanner from "./SessionBanner";
import { useAppShell } from "./AppShell";
import { usePageRefreshKey } from "@/lib/page-refresh";

const drawerWidth = 280;

// Each page fades up gently when it opens
const pageIn = keyframes`
  from { opacity: 0; transform: translateY(10px); }
  to   { opacity: 1; transform: none; }
`;
const collapsedDrawerWidth = 72;

interface MainLayoutProps {
  children: React.ReactNode;
}

interface UIState {
  sidebarOpen: boolean;
  sidebarCollapsed: boolean;
}

export default function MainLayout({ children }: MainLayoutProps) {
  const { data: session, status } = useSession();
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { sidebarOpen, sidebarCollapsed } = useAppSelector(
    (state) => state.ui as UIState
  );

  // The sidebar and top bar come from the shared shell, so they stay put between pages
  const inShell = useAppShell(status === "authenticated");
  // The refresh button remounts the page so its data loads again
  const refreshRouter = useCallback(() => router.refresh(), [router]);
  const refreshKey = usePageRefreshKey(refreshRouter);

  useEffect(() => {
    if (status === "unauthenticated") {
      router.replace("/login");
    }
  }, [status, router]);

  // Fetch latest user profile to get current avatar
  const fetchUserProfile = useCallback(async () => {
    try {
      const response = await fetch("/api/profile");
      if (response.ok) {
        const data = await response.json();
        return data.data;
      }
    } catch (error) {
      console.error("Failed to fetch user profile:", error);
    }
    return null;
  }, []);

  useEffect(() => {
    if (session?.user) {
      // First set user from session
      const sessionUser = {
        id: (session.user as any).id,
        email: session.user.email || "",
        name: session.user.name || "",
        role: (session.user as any).role || "VIEWER",
        avatar: (session.user as any).avatar,
        teacherId: (session.user as any).teacherId,
        permissions: (session.user as any).permissions,
      };

      // Then fetch latest profile to get updated avatar
      fetchUserProfile().then((profile) => {
        if (profile) {
          dispatch(
            setUser({
              ...sessionUser,
              avatar: profile.avatar || sessionUser.avatar,
              name: profile.name || sessionUser.name,
            })
          );
        } else {
          dispatch(setUser(sessionUser));
        }
      });
    }
  }, [session, dispatch, fetchUserProfile]);

  // Show loading state while checking authentication
  if (status === "loading") {
    return (
      <Box
        sx={{
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          height: "100vh",
          backgroundColor: "var(--page-bg)",
        }}
      >
        <CircularProgress size={50} sx={{ color: "#1a237e" }} />
      </Box>
    );
  }

  if (status === "unauthenticated") {
    return null;
  }

  const page = (
    <React.Fragment key={refreshKey}>
      <SessionBanner />
      <Box sx={{ animation: `${pageIn} .4s cubic-bezier(.2,.8,.2,1) both` }}>{children}</Box>
    </React.Fragment>
  );
  if (inShell) return page;

  const currentDrawerWidth = sidebarCollapsed
    ? collapsedDrawerWidth
    : drawerWidth;

  return (
    <Box
      sx={{ display: "flex", minHeight: "100vh", backgroundColor: "var(--page-bg)" }}
    >
      <Sidebar />
      <Topbar />
      <Box
        component="main"
        sx={{
          flexGrow: 1,
          p: 3,
          pt: 10,
          ml: sidebarOpen ? 0 : `-${currentDrawerWidth}px`,
          width: sidebarOpen ? `calc(100% - ${currentDrawerWidth}px)` : "100%",
          transition: "all .3s cubic-bezier(.2,.8,.2,1)",
          minHeight: "100vh",
        }}
      >
        {/* Soft colour glows in the theme's colours behind the page: the glass cards blur them */}
        <Box
          aria-hidden
          sx={{
            position: "fixed",
            inset: 0,
            zIndex: 0,
            pointerEvents: "none",
            "@media print": { display: "none" },
            background: [
              "radial-gradient(38% 42% at 18% 22%, color-mix(in srgb, var(--hero-to) 20%, transparent), transparent 70%)",
              "radial-gradient(34% 40% at 88% 30%, color-mix(in srgb, var(--hero-mid) 14%, transparent), transparent 70%)",
              "radial-gradient(40% 40% at 60% 92%, color-mix(in srgb, var(--accent-2, #22c55e) 12%, transparent), transparent 70%)",
            ].join(", "),
          }}
        />
        <Box sx={{ position: "relative", zIndex: 1 }}>{page}</Box>
      </Box>
    </Box>
  );
}
