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
  const fast = !!pair || (status ? status.waiting + status.sending > 0 : false);
  useEffect(() => {
    void load();
    const t = setInterval(() => void load(), fast ? 3000 : 10_000);
    return () => clearInterval(t);
  }, [load, fast]);

  // The code was typed on the phone: close the window
  useEffect(() => {
    if (!pair || !status) return;
    if (status.phones.length > phonesBefore.current) {
      setPair(null);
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

  const startPair = async () => {
    phonesBefore.current = status?.phones.length ?? 0;
    const d = await act({ action: "pair-code" });
    if (d) setPair(d);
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
            Link a phone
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

      <Dialog open={!!pair} onClose={() => setPair(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Link the school&apos;s phone</DialogTitle>
        <DialogContent>
          <Typography component="ol" variant="body2" sx={{ pl: 2.5, mt: 0, "& li": { mb: 0.75 } }}>
            <li>Install the Campusly SMS app on the phone and open it.</li>
            <li>Type this code in the app:</li>
          </Typography>
          <Box sx={{ textAlign: "center", fontFamily: "ui-monospace, Consolas, monospace", fontSize: 40, fontWeight: 800, letterSpacing: 10, py: 2, my: 1, borderRadius: "14px", bgcolor: "action.hover" }}>
            {pair?.code}
          </Box>
          <Typography variant="body2" color="text.secondary">
            The code works once, for 10 minutes. This window closes by itself when the phone is linked.
          </Typography>
          <LinearProgress sx={{ mt: 2, borderRadius: 2 }} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPair(null)}>Close</Button>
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
