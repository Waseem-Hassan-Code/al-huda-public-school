"use client";
// School App: everything the office does for the Campusly mobile app on one screen,
// with no page changes for small jobs. Overview (who is on the app, quick actions,
// latest notices, what is coming up, what the feed needs), Notices, Calendar and
// Feed are tabs; every form opens in a glass dialog over the screen.
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Badge, Box, Button, Skeleton, Stack, Typography } from "@mui/material";
import {
  Add as AddIcon,
  Campaign as NoticeIcon,
  CalendarMonth as CalendarIcon,
  ChevronRight as GoIcon,
  Dashboard as OverviewIcon,
  DynamicFeed as FeedIcon,
  Event as EventIcon,
  FactCheck as ReviewIcon,
  Flag as FlagIcon,
  PhoneIphone as AppIcon,
  Public as NetworkIcon,
  VerifiedUser as AccessIcon,
} from "@mui/icons-material";
import MainLayout from "@/components/layout/MainLayout";
import AppServiceError from "@/components/AppServiceError";
import CountUp from "@/components/ui/CountUp";
import { enter, pulse } from "@/components/ui/motion";
import { GlassBackdrop, glass, glassHover, label } from "@/components/school-app/glass";
import NoticesPanel, { CreateNoticeCard } from "@/components/school-app/NoticesPanel";
import NoticeComposer from "@/components/school-app/NoticeComposer";
import CalendarPanel, { EventRow } from "@/components/school-app/CalendarPanel";
import EventComposer from "@/components/school-app/EventComposer";
import FeedPanel, { type FeedCounts } from "@/components/school-app/FeedPanel";
import { ago, pkToday, type NoticesData } from "@/components/school-app/types";

type Tab = "overview" | "notices" | "calendar" | "feed";
const TABS: { key: Tab; label: string; icon: React.ReactNode }[] = [
  { key: "overview", label: "Overview", icon: <OverviewIcon fontSize="small" /> },
  { key: "notices", label: "Notices", icon: <NoticeIcon fontSize="small" /> },
  { key: "calendar", label: "Calendar", icon: <CalendarIcon fontSize="small" /> },
  { key: "feed", label: "Feed", icon: <FeedIcon fontSize="small" /> },
];

export default function SchoolAppPage() {
  const router = useRouter();
  const [tab, setTabState] = useState<Tab>("overview");
  const [data, setData] = useState<NoticesData | null>(null);
  const [feed, setFeed] = useState<FeedCounts | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [composer, setComposer] = useState(false);
  const [eventDate, setEventDate] = useState<string | null>(null);

  // The tab lives in the address (?tab=feed), so links and the back button work
  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get("tab") as Tab | null;
    if (t && TABS.some((x) => x.key === t)) setTabState(t);
  }, []);
  const setTab = (t: Tab) => {
    setTabState(t);
    const u = new URL(window.location.href);
    if (t === "overview") u.searchParams.delete("tab");
    else u.searchParams.set("tab", t);
    window.history.replaceState(null, "", u);
  };

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/app-notices");
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Could not load");
      setData(d);
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);
  // The feed's numbers for the overview (the Feed tab keeps them fresh once open)
  const loadFeed = useCallback(async () => {
    try {
      const res = await fetch("/api/app-feed");
      const d = await res.json();
      if (!res.ok) return;
      const r = (d.recent ?? []) as { status: string; likeCount: number; commentCount: number }[];
      setFeed({
        live: r.filter((p) => p.status === "PUBLISHED").length,
        likes: r.reduce((n, p) => n + p.likeCount, 0),
        comments: r.reduce((n, p) => n + p.commentCount, 0),
        pending: d.counts?.pending ?? 0,
        reports: d.counts?.reports ?? 0,
        enabled: !!d.settings?.enabled,
      });
    } catch {}
  }, []);
  useEffect(() => {
    void load();
    void loadFeed();
  }, [load, loadFeed]);
  const onFeedCounts = useCallback((c: FeedCounts) => setFeed(c), []);

  const reach = data?.stats ?? {};
  const today = pkToday();
  const upcoming = useMemo(() => (data?.events ?? []).filter((e) => e.endDate.slice(0, 10) >= today).sort((a, b) => a.startDate.localeCompare(b.startDate)), [data, today]);
  const attention = (feed?.pending ?? 0) + (feed?.reports ?? 0);

  const heroStats: [string, number][] = [
    ["Parents", reach.PARENT ?? 0],
    ["Students", reach.STUDENT ?? 0],
    ["Teachers", reach.TEACHER ?? 0],
    ["Notices", data?.notices.length ?? 0],
    ["Coming up", upcoming.length],
  ];

  return (
    <MainLayout>
      <Box sx={{ position: "relative", p: { xs: 2, md: 3 }, minHeight: "calc(100vh - 80px)" }}>
        <GlassBackdrop />
        <Box sx={{ position: "relative", zIndex: 1 }}>
          {/* Banner */}
          <Box
            sx={{
              ...enter(0),
              position: "relative",
              overflow: "hidden",
              p: { xs: 2.5, md: 3 },
              borderRadius: "26px",
              color: "white",
              background: "linear-gradient(120deg, var(--hero-from) 0%, var(--hero-mid) 55%, var(--hero-to) 100%)",
              boxShadow: "0 20px 44px rgba(13,42,92,0.22)",
              "&::after": { content: '""', position: "absolute", right: -100, top: -140, width: 380, height: 380, borderRadius: "50%", background: "radial-gradient(circle, rgba(255,255,255,.18), transparent 70%)", pointerEvents: "none" },
            }}
          >
            <Box sx={{ position: "relative", display: "grid", gap: 2.5, alignItems: "center", gridTemplateColumns: { xs: "1fr", xl: "minmax(0,1fr) auto" } }}>
              <Stack direction="row" spacing={2} alignItems="center" sx={{ minWidth: 0 }}>
                <Box sx={{ width: 58, height: 58, flexShrink: 0, borderRadius: "18px", display: "grid", placeItems: "center", bgcolor: "rgba(255,255,255,0.16)", border: "1px solid rgba(255,255,255,0.3)", backdropFilter: "blur(6px)" }}>
                  <AppIcon />
                </Box>
                <Box sx={{ minWidth: 0 }}>
                  <Typography sx={{ fontSize: "1.75rem", fontWeight: 800, letterSpacing: "-0.4px", lineHeight: 1.2 }}>School App</Typography>
                  <Stack direction="row" spacing={1} alignItems="center" sx={{ mt: 0.5, opacity: 0.92 }}>
                    <Box sx={{ width: 9, height: 9, borderRadius: "50%", bgcolor: "#4ade80", animation: `${pulse} 2s infinite`, flexShrink: 0 }} />
                    <Typography sx={{ fontSize: 14 }}>Notices, calendar and feed of the Campusly app, all in one place</Typography>
                  </Stack>
                </Box>
              </Stack>
              <Box sx={{ display: "grid", gap: 1.25, gridTemplateColumns: { xs: "repeat(3, 1fr)", sm: "repeat(5, minmax(96px, 1fr))" } }}>
                {heroStats.map(([l, n], i) => (
                  <Box key={l} sx={{ ...enter(i + 1, 60), px: 1.75, py: 1.25, height: 76, borderRadius: "16px", bgcolor: "rgba(255,255,255,0.12)", border: "1px solid rgba(255,255,255,0.22)", backdropFilter: "blur(8px)", display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
                    <Typography noWrap sx={{ fontSize: 10.5, fontWeight: 800, letterSpacing: ".8px", opacity: 0.85 }}>
                      {l.toUpperCase()}
                    </Typography>
                    <Typography sx={{ fontSize: 26, fontWeight: 800, lineHeight: 1 }}>{data ? <CountUp value={n} /> : "·"}</Typography>
                  </Box>
                ))}
              </Box>
            </Box>
          </Box>

          {/* Glass tab bar, sticky under the top bar */}
          <Box sx={{ position: "sticky", top: { xs: 64, md: 72 }, zIndex: 5, mt: -2.5, mb: 3, display: "flex", justifyContent: "center" }}>
            <Box sx={{ ...glass, ...enter(1), display: "flex", gap: 0.5, p: 0.6, borderRadius: "18px", bgcolor: "rgba(255,255,255,.78)", overflowX: "auto", maxWidth: "100%" }}>
              {TABS.map((t) => {
                const on = tab === t.key;
                const badge = t.key === "feed" ? attention : 0;
                return (
                  <Box
                    key={t.key}
                    component="button"
                    onClick={() => setTab(t.key)}
                    sx={{
                      border: 0,
                      cursor: "pointer",
                      fontFamily: "inherit",
                      display: "flex",
                      alignItems: "center",
                      gap: 0.9,
                      px: { xs: 1.5, md: 2.25 },
                      height: 42,
                      borderRadius: "13px",
                      fontWeight: 800,
                      fontSize: 14,
                      whiteSpace: "nowrap",
                      color: on ? "white" : "#475569",
                      background: on ? "linear-gradient(120deg, var(--hero-mid), var(--hero-to))" : "transparent",
                      boxShadow: on ? "0 8px 20px rgba(26,79,176,.3)" : "none",
                      transition: "all .25s cubic-bezier(.2,.7,.2,1)",
                      "&:hover": { color: on ? "white" : "#0d2a5c", bgcolor: on ? undefined : "rgba(13,42,92,.05)" },
                    }}
                  >
                    {t.icon}
                    {t.label}
                    {badge > 0 && <Box sx={{ minWidth: 20, height: 20, px: 0.6, borderRadius: "10px", bgcolor: on ? "white" : "#f59e0b", color: on ? "#b45309" : "white", fontSize: 11.5, lineHeight: "20px" }}>{badge}</Box>}
                  </Box>
                );
              })}
            </Box>
          </Box>

          {error && <AppServiceError error={error} onRetry={() => void load()} />}

          {!data && !error && (
            <Box sx={{ display: "grid", gap: 2.5, gridTemplateColumns: { xs: "1fr", md: "repeat(4, 1fr)" } }}>
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} variant="rounded" height={120} sx={{ borderRadius: "22px" }} />
              ))}
            </Box>
          )}

          {data && (
            <Box key={tab}>
              {tab === "overview" && (
                <Stack spacing={3}>
                  {/* Quick actions: each opens its form right here */}
                  <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr", lg: "repeat(4, 1fr)" } }}>
                    {[
                      { icon: <NoticeIcon />, title: "Create a notice", text: "With a push notification", color: "#1a4fb0", run: () => setComposer(true) },
                      { icon: <EventIcon />, title: "Add a holiday or event", text: "On the app's calendar", color: "#15803d", run: () => setEventDate(today) },
                      { icon: <ReviewIcon />, title: "Review posts", text: feed?.pending ? `${feed.pending} waiting for approval` : "Nothing waiting", color: "#b45309", run: () => setTab("feed"), badge: feed?.pending },
                      { icon: <FlagIcon />, title: "Reports", text: feed?.reports ? `${feed.reports} to look at` : "Nothing reported", color: "#b91c1c", run: () => setTab("feed"), badge: feed?.reports },
                    ].map((a, i) => (
                      <Box key={a.title} onClick={a.run} sx={{ ...glass, ...glassHover, ...enter(i + 1, 60), p: 2.25, cursor: "pointer", display: "flex", alignItems: "center", gap: 1.75 }}>
                        <Badge color="error" badgeContent={a.badge || 0} overlap="circular">
                          <Box sx={{ width: 48, height: 48, borderRadius: "15px", display: "grid", placeItems: "center", color: "white", background: `linear-gradient(135deg, ${a.color}, ${a.color}bb)`, boxShadow: `0 10px 20px ${a.color}40` }}>{a.icon}</Box>
                        </Badge>
                        <Box sx={{ flex: 1, minWidth: 0 }}>
                          <Typography sx={{ fontWeight: 800, fontSize: 15.5 }}>{a.title}</Typography>
                          <Typography noWrap variant="body2" color="text.secondary">
                            {a.text}
                          </Typography>
                        </Box>
                        <GoIcon sx={{ color: "#94a3b8" }} />
                      </Box>
                    ))}
                  </Box>

                  <Box sx={{ display: "grid", gap: 2.5, gridTemplateColumns: { xs: "1fr", lg: "minmax(0,1.25fr) minmax(0,1fr)" }, alignItems: "start" }}>
                    <Stack spacing={2.5}>
                    {/* Latest notices */}
                    <Box sx={{ ...glass, ...enter(5), p: 2.5 }}>
                      <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 1.5 }}>
                        <Typography sx={label}>Latest notices</Typography>
                        <Button size="small" endIcon={<GoIcon />} onClick={() => setTab("notices")} sx={{ borderRadius: "10px" }}>
                          All notices
                        </Button>
                      </Stack>
                      {data.notices.length === 0 ? (
                        <CreateNoticeCard compact onClick={() => setComposer(true)} />
                      ) : (
                        <Stack spacing={1}>
                          {data.notices.slice(0, 4).map((n, i) => (
                            <Box key={n.id} onClick={() => setTab("notices")} sx={{ ...enter(i + 5, 40), display: "flex", gap: 1.5, alignItems: "center", p: 1.25, borderRadius: "16px", cursor: "pointer", bgcolor: "rgba(255,255,255,.6)", border: "1px solid rgba(255,255,255,.8)", transition: "background .15s", "&:hover": { bgcolor: "rgba(255,255,255,.95)" } }}>
                              <Box sx={{ width: 40, height: 40, flexShrink: 0, borderRadius: "12px", display: "grid", placeItems: "center", bgcolor: "rgba(26,79,176,.1)", color: "primary.main" }}>
                                <NoticeIcon fontSize="small" />
                              </Box>
                              <Box sx={{ flex: 1, minWidth: 0 }}>
                                <Typography noWrap sx={{ fontWeight: 800, fontSize: 14.5 }}>
                                  {n.title}
                                </Typography>
                                <Typography noWrap variant="caption" color="text.secondary" component="div">
                                  {n.audienceLabel} · {n.body}
                                </Typography>
                              </Box>
                              <Typography variant="caption" color="text.secondary" sx={{ whiteSpace: "nowrap" }}>
                                {ago(n.createdAt)}
                              </Typography>
                            </Box>
                          ))}
                        </Stack>
                      )}
                    </Box>

                      {/* Feed */}
                      <Box onClick={() => setTab("feed")} sx={{ ...glass, ...glassHover, ...enter(7), p: 2.5, cursor: "pointer" }}>
                        <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 1.5 }}>
                          <Typography sx={label}>Feed</Typography>
                          <Box sx={{ px: 1, height: 22, borderRadius: "11px", fontSize: 11.5, fontWeight: 800, lineHeight: "22px", bgcolor: feed?.enabled ? "#dcfce7" : "#e2e8f0", color: feed?.enabled ? "#15803d" : "#475569" }}>{feed?.enabled ? "On" : "Off"}</Box>
                        </Stack>
                        <Box sx={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 1 }}>
                          {(
                            [
                              ["Live posts", feed?.live ?? 0],
                              ["Likes", feed?.likes ?? 0],
                              ["Comments", feed?.comments ?? 0],
                            ] as const
                          ).map(([l, n]) => (
                            <Box key={l} sx={{ p: 1.25, borderRadius: "14px", bgcolor: "rgba(255,255,255,.6)", textAlign: "center" }}>
                              <Typography sx={{ fontSize: 22, fontWeight: 800 }}>
                                <CountUp value={n} />
                              </Typography>
                              <Typography variant="caption" color="text.secondary">
                                {l}
                              </Typography>
                            </Box>
                          ))}
                        </Box>
                        {attention > 0 && (
                          <Typography variant="body2" sx={{ mt: 1.5, color: "#b45309", fontWeight: 700 }}>
                            {[feed?.pending ? `${feed.pending} waiting` : null, feed?.reports ? `${feed.reports} reported` : null].filter(Boolean).join(" · ")}: review now
                          </Typography>
                        )}
                      </Box>

                    </Stack>

                    <Stack spacing={2.5}>
                      {/* Coming up */}
                      <Box sx={{ ...glass, ...enter(6), p: 2.5 }}>
                        <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 1.5 }}>
                          <Typography sx={label}>Coming up</Typography>
                          <Button size="small" endIcon={<GoIcon />} onClick={() => setTab("calendar")} sx={{ borderRadius: "10px" }}>
                            Calendar
                          </Button>
                        </Stack>
                        {upcoming.length === 0 ? (
                          <Stack direction="row" spacing={1.5} alignItems="center" sx={{ p: 1.5, borderRadius: "16px", border: "1.5px dashed rgba(13,42,92,.15)" }}>
                            <Typography variant="body2" color="text.secondary" sx={{ flex: 1 }}>
                              Nothing on the calendar yet.
                            </Typography>
                            <Button size="small" startIcon={<AddIcon />} onClick={() => setEventDate(today)} sx={{ borderRadius: "10px", fontWeight: 700 }}>
                              Add
                            </Button>
                          </Stack>
                        ) : (
                          <Stack spacing={1}>
                            {upcoming.slice(0, 4).map((e, i) => (
                              <EventRow key={e.id} e={e} i={i + 6} />
                            ))}
                          </Stack>
                        )}
                      </Box>

                      {/* The rest of the app's office pages */}
                      <Box sx={{ ...glass, ...enter(8), p: 1, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 0.5 }}>
                        {[
                          { icon: <AccessIcon fontSize="small" />, text: "App access", path: "/app-access" },
                          { icon: <NetworkIcon fontSize="small" />, text: "Other schools", path: "/app-network" },
                        ].map((l) => (
                          <Button key={l.path} startIcon={l.icon} onClick={() => router.push(l.path)} sx={{ justifyContent: "flex-start", borderRadius: "14px", py: 1.25, fontWeight: 700, color: "#334155" }}>
                            {l.text}
                          </Button>
                        ))}
                      </Box>
                    </Stack>
                  </Box>
                </Stack>
              )}
              {tab === "notices" && <NoticesPanel data={data} onChanged={() => void load()} onCreate={() => setComposer(true)} />}
              {tab === "calendar" && <CalendarPanel data={data} onChanged={() => void load()} onAdd={(d) => setEventDate(d)} />}
            </Box>
          )}
          {/* The feed loads on its own, so it is kept mounted once opened */}
          {tab === "feed" && <FeedPanel onCounts={onFeedCounts} />}
        </Box>
      </Box>

      {data && <NoticeComposer open={composer} onClose={() => setComposer(false)} onSent={() => void load()} classes={data.classes} reach={reach} />}
      <EventComposer open={!!eventDate} date={eventDate ?? today} onClose={() => setEventDate(null)} onSaved={() => void load()} />
    </MainLayout>
  );
}
