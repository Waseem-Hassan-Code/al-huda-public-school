"use client";

// "What's new": shown once per person after the app updates (see lib/whats-new.ts
// for the notes). Closing it, or opening one of its pages, marks it as seen.
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { Box, Button, Chip, Dialog, IconButton, Typography } from "@mui/material";
import { alpha, keyframes } from "@mui/material/styles";
import {
  AutoAwesome as SparkIcon,
  CheckCircle as FixIcon,
  Close as CloseIcon,
  Dashboard as DashboardIcon,
  FamilyRestroom as FamilyIcon,
  History as HistoryIcon,
  LockClock as LockIcon,
  MarkEmailUnread as MailIcon,
  NotificationsActive as BadgeIcon,
  PersonAdd as PersonIcon,
  SystemUpdateAlt as UpdateIcon,
  Tune as SettingsIcon,
  ArrowForward as OpenIcon,
} from "@mui/icons-material";
import { hasPermission } from "@/lib/permissions";
import { isDesktopApp, markReleasesSeen, unseenReleases, type Release, type ReleaseFeature } from "@/lib/whats-new";

const ICONS: Record<ReleaseFeature["icon"], { icon: React.ReactNode; color: string }> = {
  mail: { icon: <MailIcon />, color: "#2563eb" },
  badge: { icon: <BadgeIcon />, color: "#dc2626" },
  family: { icon: <FamilyIcon />, color: "#7c3aed" },
  person: { icon: <PersonIcon />, color: "#0891b2" },
  settings: { icon: <SettingsIcon />, color: "#475569" },
  history: { icon: <HistoryIcon />, color: "#b45309" },
  dashboard: { icon: <DashboardIcon />, color: "#059669" },
  lock: { icon: <LockIcon />, color: "#0f766e" },
  update: { icon: <UpdateIcon />, color: "#4f46e5" },
};

const rise = keyframes`
  from { opacity: 0; transform: translateY(8px); }
  to   { opacity: 1; transform: none; }
`;

type U = { id?: string; role?: string; permissions?: string[] };

export default function WhatsNew() {
  const { data: session } = useSession();
  const router = useRouter();
  const user = session?.user as U | undefined;
  const [releases, setReleases] = useState<Release[]>([]);
  const [open, setOpen] = useState(false);
  const [version, setVersion] = useState<string | null>(null);

  // A moment after the app opens, so the page has settled
  useEffect(() => {
    if (!user?.id) return;
    const t = setTimeout(() => {
      const list = unseenReleases(user.id!);
      if (!list.length) return;
      setReleases(list);
      setOpen(true);
      // Remembered at once: the NEW tags appear in the menu, and a reload does not show it again
      markReleasesSeen(user.id!, list);
    }, 1200);
    const v = (window as Window & { __campuslyUpdate?: { current?: string } }).__campuslyUpdate?.current;
    if (v) setVersion(v);
    return () => clearTimeout(t);
  }, [user?.id]);

  const desktop = useMemo(() => isDesktopApp(), []);
  const can = (f: ReleaseFeature) =>
    (!f.desktopOnly || desktop) && (!f.permission || (!!user?.role && hasPermission(user.role, f.permission, user.permissions)));

  const visible = releases
    .map((r) => ({ ...r, features: r.features.filter(can), fixes: r.fixes.filter((x) => !x.desktopOnly || desktop) }))
    .filter((r) => r.features.length || r.fixes.length);
  if (!visible.length) return null;
  const latest = visible[0];

  const close = () => setOpen(false);
  const go = (path: string) => {
    close();
    router.push(path);
  };

  let n = 0;
  const stagger = () => ({ animation: `${rise} .45s cubic-bezier(.2,.8,.2,1) both`, animationDelay: `${120 + n++ * 45}ms` });

  return (
    <Dialog
      open={open}
      onClose={close}
      maxWidth={false}
      slotProps={{
        paper: {
          sx: {
            width: "min(640px, calc(100vw - 32px))",
            maxHeight: "min(780px, calc(100vh - 48px))",
            borderRadius: "24px",
            overflow: "hidden",
            display: "flex",
            flexDirection: "column",
            boxShadow: "0 30px 80px rgba(8, 20, 48, 0.35)",
          },
        },
        backdrop: { sx: { backdropFilter: "blur(4px)", backgroundColor: "rgba(8, 20, 48, 0.45)" } },
      }}
    >
      {/* Header in the school's theme colours */}
      <Box
        sx={{
          position: "relative",
          px: { xs: 3, sm: 4 },
          pt: 3.5,
          pb: 3,
          color: "#fff",
          background: "linear-gradient(135deg, var(--hero-from, #0d2f73) 0%, var(--hero-mid, #1a4fb0) 55%, var(--hero-to, #5e8ff0) 100%)",
          overflow: "hidden",
          flexShrink: 0,
        }}
      >
        <Box sx={{ position: "absolute", right: -70, top: -90, width: 260, height: 260, borderRadius: "50%", background: "radial-gradient(circle, rgba(255,255,255,.2), transparent 70%)" }} />
        <IconButton onClick={close} aria-label="Close" sx={{ position: "absolute", right: 14, top: 14, color: "rgba(255,255,255,.85)", "&:hover": { bgcolor: "rgba(255,255,255,.12)" } }}>
          <CloseIcon />
        </IconButton>
        <Box sx={{ position: "relative", display: "flex", alignItems: "center", gap: 1, mb: 1.5 }}>
          <Box sx={{ width: 34, height: 34, borderRadius: "11px", display: "grid", placeItems: "center", bgcolor: "rgba(255,255,255,.16)", border: "1px solid rgba(255,255,255,.25)" }}>
            <SparkIcon sx={{ fontSize: 19 }} />
          </Box>
          <Typography sx={{ fontSize: 13, fontWeight: 700, letterSpacing: ".4px", opacity: 0.9 }}>
            {version ? `Version ${version}` : "Update"} · {latest.date}
          </Typography>
        </Box>
        <Typography sx={{ position: "relative", fontSize: { xs: 24, sm: 28 }, fontWeight: 800, letterSpacing: "-0.5px", lineHeight: 1.15 }}>What&apos;s new</Typography>
        <Typography sx={{ position: "relative", mt: 0.5, fontSize: 16, fontWeight: 600, opacity: 0.95 }}>{latest.title}</Typography>
        <Typography sx={{ position: "relative", mt: 1, fontSize: 14, lineHeight: 1.55, opacity: 0.82, maxWidth: 520 }}>{latest.intro}</Typography>
      </Box>

      {/* The notes */}
      <Box sx={{ overflowY: "auto", px: { xs: 2.5, sm: 3.5 }, py: 2.5, bgcolor: "var(--page-bg, #f6f8fc)" }}>
        {visible.map((r, ri) => (
          <Box key={r.id} sx={{ mt: ri ? 3 : 0 }}>
            {ri > 0 && (
              <Typography sx={{ fontSize: 13, fontWeight: 800, color: "text.secondary", mb: 1.25 }}>
                {r.title} · {r.date}
              </Typography>
            )}
            {r.features.length > 0 && (
              <>
                <SectionLabel text="New features" />
                <Box sx={{ display: "grid", gap: 1.25 }}>
                  {r.features.map((f) => {
                    const ic = ICONS[f.icon];
                    return (
                      <Box
                        key={f.title}
                        sx={{
                          ...stagger(),
                          display: "flex",
                          gap: 1.75,
                          p: 1.75,
                          borderRadius: "16px",
                          bgcolor: "background.paper",
                          border: "1px solid",
                          borderColor: "divider",
                          boxShadow: "0 1px 2px rgba(16,24,40,.04)",
                        }}
                      >
                        <Box sx={{ width: 42, height: 42, flexShrink: 0, borderRadius: "13px", display: "grid", placeItems: "center", color: ic.color, bgcolor: alpha(ic.color, 0.1), "& svg": { fontSize: 22 } }}>{ic.icon}</Box>
                        <Box sx={{ flex: 1, minWidth: 0 }}>
                          <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap" }}>
                            <Typography sx={{ fontWeight: 800, fontSize: 15, letterSpacing: "-0.1px" }}>{f.title}</Typography>
                            {f.path && <Chip label="NEW" size="small" sx={{ height: 19, fontSize: 10.5, fontWeight: 800, letterSpacing: ".6px", color: "#fff", background: "linear-gradient(135deg, #f59e0b, #f97316)" }} />}
                          </Box>
                          <Typography sx={{ mt: 0.4, fontSize: 13.5, lineHeight: 1.55, color: "text.secondary" }}>{f.text}</Typography>
                          {f.path && (
                            <Button
                              size="small"
                              endIcon={<OpenIcon sx={{ fontSize: "16px !important" }} />}
                              onClick={() => go(f.path!)}
                              sx={{ mt: 0.75, ml: -0.75, px: 0.75, textTransform: "none", fontWeight: 700, borderRadius: "8px" }}
                            >
                              Open
                            </Button>
                          )}
                        </Box>
                      </Box>
                    );
                  })}
                </Box>
              </>
            )}
            {r.fixes.length > 0 && (
              <>
                <SectionLabel text="Fixes and improvements" top={r.features.length > 0} />
                <Box sx={{ ...stagger(), p: 1.75, borderRadius: "16px", bgcolor: "background.paper", border: "1px solid", borderColor: "divider", display: "grid", gap: 1.1 }}>
                  {r.fixes.map((x) => (
                    <Box key={x.text} sx={{ display: "flex", gap: 1.25, alignItems: "flex-start" }}>
                      <FixIcon sx={{ fontSize: 19, color: "#16a34a", mt: "1px", flexShrink: 0 }} />
                      <Typography sx={{ fontSize: 13.5, lineHeight: 1.55 }}>{x.text}</Typography>
                    </Box>
                  ))}
                </Box>
              </>
            )}
          </Box>
        ))}
      </Box>

      {/* Footer */}
      <Box sx={{ flexShrink: 0, px: { xs: 2.5, sm: 3.5 }, py: 2, display: "flex", alignItems: "center", gap: 2, borderTop: "1px solid", borderColor: "divider", bgcolor: "background.paper" }}>
        <Typography sx={{ flex: 1, fontSize: 12.5, color: "text.secondary" }}>Shown once after each update.</Typography>
        <Button variant="contained" onClick={close} sx={{ borderRadius: "12px", px: 3.5, py: 1, fontWeight: 800, textTransform: "none", boxShadow: "none" }}>
          Got it
        </Button>
      </Box>
    </Dialog>
  );
}

function SectionLabel({ text, top }: { text: string; top?: boolean }) {
  return (
    <Typography sx={{ mt: top ? 2.5 : 0, mb: 1.25, fontSize: 11.5, fontWeight: 800, letterSpacing: "1.2px", textTransform: "uppercase", color: "text.secondary" }}>
      {text}
    </Typography>
  );
}
