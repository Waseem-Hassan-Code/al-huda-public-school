"use client";

// Cloud Sync: send this web app's data to the school's cloud copy and keep the
// two in step, so the desktop app and the mobile app see the same school.

import { useCallback, useEffect, useState } from "react";
import { Alert, Avatar, Box, Button, Chip, CircularProgress, LinearProgress, Paper, TextField, Typography } from "@mui/material";
import { CloudUpload as CloudIcon, Sync as SyncIcon } from "@mui/icons-material";
import { toast } from "sonner";
import MainLayout from "@/components/layout/MainLayout";

interface Status {
  linked: boolean;
  uploaded: boolean;
  serverUrl: string | null;
  schoolCode: string | null;
  schoolName: string | null;
  lastSyncAt: string | null;
  lastError: string | null;
  pending: number;
  issues: { id: number; at: string; kind: string; message: string }[];
  progress: { phase: string; message: string; done?: number; total?: number };
  busy: boolean;
  syncMinutes: number;
}

const card = { p: 2.5, borderRadius: "18px", border: "1px solid rgba(13,42,92,0.08)", boxShadow: "0 8px 30px rgba(13,42,92,0.05)" };
const when = (d: string | null) => (d ? new Date(d).toLocaleString("en-PK", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }) : "Never");
const KIND: Record<string, { label: string; color: string; bg: string }> = {
  conflict: { label: "Kept cloud version", color: "#b45309", bg: "#fef3c7" },
  error: { label: "Not sent", color: "#b91c1c", bg: "#fee2e2" },
  notice: { label: "Note", color: "#1d4ed8", bg: "#dbeafe" },
};

export default function CloudSyncPage() {
  const [s, setS] = useState<Status | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({ serverUrl: "https://", schoolCode: "", linkCode: "" });

  const load = useCallback(async () => {
    const res = await fetch("/api/cloud-sync", { cache: "no-store" });
    const d = await res.json();
    if (!res.ok) return setError(d.error || "Could not load");
    setError(null);
    setS(d);
  }, []);
  useEffect(() => {
    load();
  }, [load]);
  useEffect(() => {
    const t = setInterval(load, s?.busy ? 1500 : 20_000);
    return () => clearInterval(t);
  }, [s?.busy, load]);

  const act = async (body: object, ok?: string) => {
    const res = await fetch("/api/cloud-sync", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) return toast.error(d.error || "Could not do that");
    if (ok) toast.success(ok);
    setTimeout(load, 500);
  };

  const p = s?.progress;
  const pct = p?.total ? Math.round(((p.done ?? 0) / p.total) * 100) : undefined;

  return (
    <MainLayout>
      <Box sx={{ p: { xs: 2, md: 3 } }}>
        <Paper elevation={0} sx={{ p: { xs: 2.5, md: 3 }, mb: 3, borderRadius: "22px", color: "white", background: "linear-gradient(120deg, var(--hero-from) 0%, var(--hero-mid) 55%, var(--hero-to) 100%)" }}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 2, flexWrap: "wrap" }}>
            <Avatar sx={{ width: 52, height: 52, bgcolor: "rgba(255,255,255,0.15)" }}>
              <CloudIcon />
            </Avatar>
            <Box sx={{ flex: 1, minWidth: 220 }}>
              <Typography sx={{ fontSize: "1.6rem", fontWeight: 800 }}>Cloud Sync</Typography>
              <Typography sx={{ opacity: 0.85, fontSize: 14 }}>
                Keeps a copy of this school&apos;s data in the cloud, so the Campusly desktop app and mobile app use the same students, fees and results.
              </Typography>
            </Box>
            {s?.linked && (
              <>
                {[
                  ["WAITING TO SEND", String(s.pending)],
                  ["LAST SYNC", when(s.lastSyncAt)],
                ].map(([l, v]) => (
                  <Box key={l} sx={{ px: 1.75, py: 1, borderRadius: "14px", bgcolor: "rgba(255,255,255,0.12)", border: "1px solid rgba(255,255,255,0.2)", minWidth: 110 }}>
                    <Typography sx={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.8px", opacity: 0.8 }}>{l}</Typography>
                    <Typography sx={{ fontSize: l === "LAST SYNC" ? 15 : 22, fontWeight: 800, mt: l === "LAST SYNC" ? 0.5 : 0 }}>{v}</Typography>
                  </Box>
                ))}
              </>
            )}
          </Box>
        </Paper>

        {error && <Alert severity="error" sx={{ mb: 2, borderRadius: "14px" }}>{error}</Alert>}
        {!s && !error && (
          <Box sx={{ display: "flex", justifyContent: "center", py: 6 }}>
            <CircularProgress />
          </Box>
        )}

        {s && (
          <Box sx={{ display: "grid", gap: 3, gridTemplateColumns: { xs: "1fr", lg: "420px 1fr" }, alignItems: "start" }}>
            <Paper elevation={0} sx={card}>
              {s.busy ? (
                <Box>
                  <Typography sx={{ fontWeight: 800, mb: 1 }}>{p?.message || "Working"}</Typography>
                  <LinearProgress variant={pct === undefined ? "indeterminate" : "determinate"} value={pct ?? 0} sx={{ height: 10, borderRadius: 5 }} />
                  <Typography variant="caption" color="text.secondary" component="div" sx={{ mt: 1 }}>
                    {pct !== undefined ? `${pct}% · ` : ""}You can keep working; this page updates by itself.
                  </Typography>
                </Box>
              ) : !s.linked ? (
                <Box
                  component="form"
                  onSubmit={(e) => {
                    e.preventDefault();
                    act({ action: "link", ...form });
                  }}
                >
                  <Typography sx={{ fontWeight: 800, color: "#0d2a5c", mb: 1 }}>Link to the cloud</Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                    Ask Campusly for your school code and a link code. All of this web app&apos;s data is then sent to the cloud once (this can take a few
                    minutes), and after that only the changes, every few minutes.
                  </Typography>
                  {p?.phase === "error" && <Alert severity="error" sx={{ mb: 2, borderRadius: "12px" }}>{p.message}</Alert>}
                  <TextField fullWidth size="small" required label="Cloud address" placeholder="https://api.example.com" value={form.serverUrl} onChange={(e) => setForm({ ...form, serverUrl: e.target.value })} sx={{ mb: 1.5 }} />
                  <TextField fullWidth size="small" required label="School code" value={form.schoolCode} onChange={(e) => setForm({ ...form, schoolCode: e.target.value.toUpperCase() })} sx={{ mb: 1.5 }} />
                  <TextField fullWidth size="small" required label="Link code" placeholder="ABCD-1234" value={form.linkCode} onChange={(e) => setForm({ ...form, linkCode: e.target.value.toUpperCase() })} sx={{ mb: 2 }} />
                  <Button fullWidth type="submit" variant="contained" startIcon={<CloudIcon />} sx={{ borderRadius: "10px", fontWeight: 700 }}>
                    Link and send our data
                  </Button>
                </Box>
              ) : (
                <Box>
                  <Typography sx={{ fontWeight: 800, color: "#0d2a5c", mb: 1 }}>
                    Linked to {s.schoolName} ({s.schoolCode})
                  </Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ wordBreak: "break-all" }}>
                    {s.serverUrl}
                  </Typography>
                  {!s.uploaded ? (
                    <>
                      <Alert severity="warning" sx={{ my: 2, borderRadius: "12px" }}>
                        Sending the data stopped before it finished{s.lastError ? `: ${s.lastError}` : "."}
                      </Alert>
                      <Button fullWidth variant="contained" onClick={() => act({ action: "resume" })} sx={{ borderRadius: "10px", fontWeight: 700 }}>
                        Send the data again
                      </Button>
                    </>
                  ) : (
                    <>
                      {s.lastError ? (
                        <Alert severity="warning" sx={{ my: 2, borderRadius: "12px" }}>
                          Last try did not work: {s.lastError}. Nothing is lost; it tries again every {s.syncMinutes} minutes.
                        </Alert>
                      ) : (
                        <Alert severity="success" sx={{ my: 2, borderRadius: "12px" }}>
                          {p?.phase === "done" ? p.message : `Syncs by itself every ${s.syncMinutes} minutes.`}
                        </Alert>
                      )}
                      <Button fullWidth variant="contained" startIcon={<SyncIcon />} onClick={() => act({ action: "sync" }, "Sync started")} sx={{ borderRadius: "10px", fontWeight: 700 }}>
                        Sync now
                      </Button>
                    </>
                  )}
                  <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
                    To use the Windows desktop app too: install Campusly Desktop and sign in on its setup page with this school code and your admin username and
                    password. It downloads everything from the cloud.
                  </Typography>
                  <Button
                    fullWidth
                    color="error"
                    size="small"
                    sx={{ mt: 1.5 }}
                    onClick={() => {
                      if (window.confirm("Stop syncing with the cloud? The data stays in both places, but changes no longer travel.")) act({ action: "unlink" }, "Unlinked");
                    }}
                  >
                    Unlink from the cloud
                  </Button>
                </Box>
              )}
            </Paper>

            <Paper elevation={0} sx={card}>
              <Box sx={{ display: "flex", alignItems: "center", mb: 1 }}>
                <Typography sx={{ fontWeight: 800, color: "#0d2a5c", flex: 1 }}>Things to check ({s.issues.length})</Typography>
                {s.issues.length > 0 && (
                  <Button size="small" onClick={() => act({ action: "clear-issues" })}>
                    Clear list
                  </Button>
                )}
              </Box>
              {s.issues.length === 0 && <Typography color="text.secondary">Nothing to check.</Typography>}
              {s.issues.map((i) => {
                const k = KIND[i.kind] ?? KIND.notice;
                return (
                  <Box key={i.id} sx={{ display: "flex", gap: 1.5, alignItems: "flex-start", py: 1, borderBottom: "1px solid rgba(13,42,92,0.06)" }}>
                    <Chip size="small" label={k.label} sx={{ fontWeight: 800, bgcolor: k.bg, color: k.color, flexShrink: 0 }} />
                    <Box>
                      <Typography variant="body2">{i.message}</Typography>
                      <Typography variant="caption" color="text.secondary">
                        {when(i.at)}
                      </Typography>
                    </Box>
                  </Box>
                );
              })}
            </Paper>
          </Box>
        )}
      </Box>
    </MainLayout>
  );
}
