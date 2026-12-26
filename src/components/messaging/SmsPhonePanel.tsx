"use client";

// SMS on the Messaging page: the school's own phone (Campusly SMS app) sends the SMS
// from its SIM, automatically. Shows whether the phone is connected, its battery and
// SIM, how many SMS are waiting and how today went; links a new phone with a code.

import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, Box, Button, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, LinearProgress, Paper, Stack, Tooltip, Typography } from "@mui/material";
import {
  AddLink as LinkIcon,
  BatteryChargingFull as ChargingIcon,
  BatteryStd as BatteryIcon,
  DeleteOutline as RemoveIcon,
  Download as DownloadIcon,
  FolderOpen as FolderIcon,
  PhoneAndroid as PhoneIcon,
  StopCircle as StopIcon,
} from "@mui/icons-material";
import { toast } from "sonner";

type Phone = {
  id: string;
  name: string;
  model: string | null;
  sim: string | null;
  battery: number | null;
  charging: boolean | null;
  online: boolean;
  lastSeenAt: string | null;
  sentToday: number;
  dailyLimit: number;
};
type Download = { state: "idle" | "downloading" | "done" | "error"; received: number; total: number | null; file: string | null; error: string | null };
const mb = (n: number) => (n / 1_048_576).toFixed(1);
type AppInfo = { available: boolean; version: string | null; sizeMb: number | null; publishedAt: string | null; url: string; qrSvg?: string };
type Status = { phones: Phone[]; waiting: number; sending: number; today: Record<string, number>; updated?: number };

const ago = (d: string | null) => {
  if (!d) return "never";
  const m = Math.round((Date.now() - new Date(d).getTime()) / 60_000);
  return m < 1 ? "just now" : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : new Date(d).toLocaleDateString("en-PK");
};

export default function SmsPhonePanel({ onUpdated }: { onUpdated?: () => void }) {
  const [status, setStatus] = useState<Status | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pair, setPair] = useState<{ code: string; expiresAt: string } | null>(null);
  const [setup, setSetup] = useState(false);
  const [app, setApp] = useState<AppInfo | null>(null);
  // Desktop app only: the APK downloaded to this computer, with progress
  const [download, setDownload] = useState<Download | null>(null);
  const [canDownload, setCanDownload] = useState(false);
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState<Phone | null>(null);
  const phonesBefore = useRef(0);
  // The page's handler changes on every render: keep the latest without reloading
  const updated = useRef(onUpdated);
  updated.current = onUpdated;

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/sms-phone", { cache: "no-store" });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error || "The SMS service could not be reached");
      setStatus(d);
      setError(null);
      if (d.updated) updated.current?.();
      return d as Status;
    } catch (e) {
      setError((e as Error).message);
      return null;
    }
  }, []);

  // Live while the SMS tab is open: faster while SMS are going out or a phone is being linked
  const fast = setup || (status ? status.waiting + status.sending > 0 : false);
  useEffect(() => {
    void load();
    const t = setInterval(() => void load(), fast ? 3000 : 10_000);
    return () => clearInterval(t);
  }, [load, fast]);

  // The code was typed on the phone: close the window
  useEffect(() => {
    if (!pair || !status) return;
    if (status.phones.length > phonesBefore.current) {
      closeSetup();
      toast.success("Phone linked. SMS now go out from it automatically.");
    }
  }, [status, pair]);

  const act = async (body: object) => {
    setBusy(true);
    try {
      const res = await fetch("/api/sms-phone", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error || "Could not do that");
      return d;
    } catch (e) {
      toast.error((e as Error).message);
      return null;
    } finally {
      setBusy(false);
    }
  };

  // One window: install the app (QR code), then type the code shown below it
  const startPair = async () => {
    phonesBefore.current = status?.phones.length ?? 0;
    setSetup(true);
    void fetch("/api/sms-phone?app=1", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setApp(d))
      .catch(() => setApp(null));
    const d = await act({ action: "pair-code" });
    if (d) setPair(d);
  };
  // The desktop app can also save the APK on this computer (to copy to the phone)
  useEffect(() => {
    if (!setup) return;
    void fetch("/api/desktop/sms-app", { cache: "no-store" })
      .then(async (r) => {
        setCanDownload(r.ok);
        if (r.ok) setDownload(await r.json());
      })
      .catch(() => setCanDownload(false));
  }, [setup]);
  useEffect(() => {
    if (download?.state !== "downloading") return;
    const t = setInterval(async () => {
      const r = await fetch("/api/desktop/sms-app", { cache: "no-store" }).catch(() => null);
      if (r?.ok) setDownload(await r.json());
    }, 400);
    return () => clearInterval(t);
  }, [download?.state]);
  const startDownload = async () => {
    const r = await fetch("/api/desktop/sms-app", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "download" }) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) return toast.error(d.error || "Could not download");
    setDownload(d);
  };
  const showFile = () => void fetch("/api/desktop/sms-app", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "show" }) });

  const closeSetup = () => {
    setSetup(false);
    setPair(null);
  };

  const card = { p: 2, borderRadius: "14px", border: "1px solid", borderColor: "divider" };

  if (!status && !error) {
    return (
      <Box sx={{ py: 3, textAlign: "center" }}>
        <CircularProgress size={22} />
      </Box>
    );
  }

  return (
    <Box sx={{ mb: 2 }}>
      {error && (
        <Alert severity="warning" sx={{ mb: 1.5 }} action={<Button onClick={() => void load()}>Retry</Button>}>
          {error}
        </Alert>
      )}

      {status && status.phones.length === 0 && (
        <Paper elevation={0} sx={{ ...card, textAlign: "center", py: 3 }}>
          <PhoneIcon sx={{ fontSize: 44, color: "primary.main" }} />
          <Typography variant="h6" sx={{ mt: 1 }}>
            Link the school&apos;s phone
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 460, mx: "auto", mt: 0.5, mb: 2 }}>
            Install the <b>Campusly SMS</b> app on the office phone (the one with the school&apos;s SIM). It then sends every SMS from here by
            itself, with no tapping on the phone. It works over the internet, so no cable is needed.
          </Typography>
          <Button variant="contained" startIcon={<LinkIcon />} onClick={() => void startPair()} disabled={busy}>
            Set up the SMS phone
          </Button>
        </Paper>
      )}

      {status && status.phones.length > 0 && (
        <Stack spacing={1.5}>
          {status.phones.map((p) => {
            const pct = Math.min(100, Math.round((p.sentToday / Math.max(1, p.dailyLimit)) * 100));
            return (
              <Paper key={p.id} elevation={0} sx={card}>
                <Stack direction="row" spacing={1.5} alignItems="center">
                  <Box sx={{ position: "relative" }}>
                    <PhoneIcon sx={{ fontSize: 34, color: p.online ? "success.main" : "text.disabled" }} />
                    <Box sx={{ position: "absolute", right: -2, bottom: 2, width: 11, height: 11, borderRadius: "50%", border: "2px solid white", bgcolor: p.online ? "#22c55e" : "#ef4444" }} />
                  </Box>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                      <Typography fontWeight={800}>{p.name}</Typography>
                      <Chip size="small" label={p.online ? "Connected" : `Offline · seen ${ago(p.lastSeenAt)}`} color={p.online ? "success" : "error"} variant={p.online ? "filled" : "outlined"} />
                    </Stack>
                    <Typography variant="body2" color="text.secondary" noWrap>
                      {[p.model, p.sim ? `SIM: ${p.sim}` : null].filter(Boolean).join(" · ")}
                    </Typography>
                  </Box>
                  {p.battery !== null && (
                    <Tooltip title={p.charging ? "Charging" : "Not charging: keep it on the charger"}>
                      <Stack direction="row" alignItems="center" spacing={0.25} sx={{ color: p.charging ? "success.main" : p.battery < 25 ? "error.main" : "text.secondary" }}>
                        {p.charging ? <ChargingIcon fontSize="small" /> : <BatteryIcon fontSize="small" />}
                        <Typography variant="body2" fontWeight={700}>
                          {p.battery}%
                        </Typography>
                      </Stack>
                    </Tooltip>
                  )}
                  <Tooltip title="Remove this phone">
                    <IconButton size="small" onClick={() => setRemoving(p)}>
                      <RemoveIcon fontSize="small" />
                    </IconButton>
                  </Tooltip>
                </Stack>
                <Box sx={{ mt: 1.5 }}>
                  <Stack direction="row" justifyContent="space-between">
                    <Typography variant="caption" color="text.secondary">
                      Sent today
                    </Typography>
                    <Typography variant="caption" fontWeight={700}>
                      {p.sentToday} of {p.dailyLimit} a day
                    </Typography>
                  </Stack>
                  <LinearProgress variant="determinate" value={pct} color={pct >= 100 ? "warning" : "primary"} sx={{ height: 6, borderRadius: 3, mt: 0.5 }} />
                </Box>
              </Paper>
            );
          })}

          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap alignItems="center">
            <Chip label={`Waiting: ${status.waiting + status.sending}`} color={status.waiting + status.sending ? "warning" : "default"} variant="outlined" />
            <Chip label={`Sent today: ${(status.today.SENT ?? 0) + (status.today.DELIVERED ?? 0)}`} color="success" variant="outlined" />
            {status.today.FAILED ? <Chip label={`Failed today: ${status.today.FAILED}`} color="error" variant="outlined" /> : null}
            <Box sx={{ flex: 1 }} />
            {status.waiting > 0 && (
              <Button size="small" color="error" startIcon={<StopIcon />} disabled={busy} onClick={async () => (await act({ action: "cancel" })) && void load()}>
                Stop waiting SMS
              </Button>
            )}
            <Button size="small" startIcon={<LinkIcon />} disabled={busy} onClick={() => void startPair()}>
              Link another phone
            </Button>
          </Stack>
          {status.phones.every((p) => !p.online) && (status.waiting > 0) && (
            <Alert severity="info">The phone is offline, so SMS are waiting. They go out as soon as it is back on the internet.</Alert>
          )}
        </Stack>
      )}

      <Dialog open={setup} onClose={closeSetup} maxWidth="sm" fullWidth>
        <DialogTitle>Set up the school&apos;s SMS phone</DialogTitle>
        <DialogContent>
          <Stack direction={{ xs: "column", sm: "row" }} spacing={3} alignItems="stretch">
            <Box sx={{ flex: 1 }}>
              <Typography fontWeight={800} sx={{ mb: 0.5 }}>
                1. Install Campusly SMS on the phone
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
                Scan with the phone&apos;s camera, download, then open the file and tap Install. If the phone asks, allow installing apps from the
                browser.
              </Typography>
              {!app ? (
                <Box sx={{ py: 4, textAlign: "center" }}>
                  <CircularProgress size={22} />
                </Box>
              ) : app.available ? (
                <Stack alignItems="center" spacing={1}>
                  <Box
                    sx={{ width: 190, height: 190, p: 1, borderRadius: "12px", border: "1px solid", borderColor: "divider", bgcolor: "white", "& svg": { width: "100%", height: "100%" } }}
                    dangerouslySetInnerHTML={{ __html: app.qrSvg ?? "" }}
                  />
                  <Typography variant="caption" color="text.secondary">
                    Version {app.version ?? "?"}
                    {app.sizeMb ? ` · ${app.sizeMb} MB` : ""}
                  </Typography>
                  <Button size="small" href={app.url} target="_blank" rel="noreferrer">
                    Or open the download link
                  </Button>
                  {canDownload && (
                    <Box sx={{ alignSelf: "stretch", mt: 1, p: 1.5, borderRadius: "12px", bgcolor: "action.hover" }}>
                      {!download || download.state === "idle" || download.state === "error" ? (
                        <>
                          <Button fullWidth variant="outlined" startIcon={<DownloadIcon />} onClick={() => void startDownload()}>
                            Download to this computer
                          </Button>
                          <Typography variant="caption" color="text.secondary" component="div" sx={{ mt: 0.75 }}>
                            Then copy it to the phone with a USB cable or WhatsApp.
                          </Typography>
                          {download?.state === "error" && (
                            <Typography variant="caption" color="error" component="div">
                              {download.error}
                            </Typography>
                          )}
                        </>
                      ) : download.state === "downloading" ? (
                        <>
                          <Stack direction="row" justifyContent="space-between">
                            <Typography variant="body2" fontWeight={700}>
                              Downloading...
                            </Typography>
                            <Typography variant="body2" color="text.secondary">
                              {mb(download.received)}
                              {download.total ? ` of ${mb(download.total)}` : ""} MB
                            </Typography>
                          </Stack>
                          <LinearProgress
                            variant={download.total ? "determinate" : "indeterminate"}
                            value={download.total ? Math.min(100, (download.received / download.total) * 100) : undefined}
                            sx={{ mt: 1, height: 8, borderRadius: 4 }}
                          />
                        </>
                      ) : (
                        <>
                          <Typography variant="body2" fontWeight={700} color="success.main">
                            Saved in Downloads
                          </Typography>
                          <Typography variant="caption" color="text.secondary" component="div" sx={{ wordBreak: "break-all" }}>
                            {download.file}
                          </Typography>
                          <Button size="small" startIcon={<FolderIcon />} sx={{ mt: 0.5 }} onClick={showFile}>
                            Show in folder
                          </Button>
                        </>
                      )}
                    </Box>
                  )}
                </Stack>
              ) : (
                <Alert severity="info">
                  The Campusly SMS app has not been published on the server yet. Ask Campusly support, or build it with
                  apps\sms\scripts\build-apk.ps1.
                </Alert>
              )}
            </Box>
            <Box sx={{ flex: 1 }}>
              <Typography fontWeight={800} sx={{ mb: 0.5 }}>
                2. Open the app and type this code
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
                It links the phone to this school. The code works once, for 10 minutes.
              </Typography>
              <Box sx={{ textAlign: "center", fontFamily: "ui-monospace, Consolas, monospace", fontSize: 38, fontWeight: 800, letterSpacing: 8, py: 2, borderRadius: "14px", bgcolor: "action.hover" }}>
                {pair?.code ?? "······"}
              </Box>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5 }}>
                This window closes by itself when the phone is linked.
              </Typography>
              <LinearProgress sx={{ mt: 1.5, borderRadius: 2 }} />
              {pair && (
                <Button size="small" sx={{ mt: 1 }} onClick={async () => { const d = await act({ action: "pair-code" }); if (d) setPair(d); }} disabled={busy}>
                  New code
                </Button>
              )}
            </Box>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={closeSetup}>Close</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={!!removing} onClose={() => setRemoving(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Remove {removing?.name}?</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary">
            It stops sending the school&apos;s SMS straight away. SMS it had not sent yet go back to waiting for another phone.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setRemoving(null)}>Cancel</Button>
          <Button
            color="error"
            variant="contained"
            disabled={busy}
            onClick={async () => {
              if (removing && (await act({ action: "remove", id: removing.id }))) {
                setRemoving(null);
                void load();
              }
            }}
          >
            Remove
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
