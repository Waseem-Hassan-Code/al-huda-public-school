"use client";
// One SMS phone: connected or not, battery, SIM, today's count against its limit,
// and "Ping": asks the phone to answer now and shows whether it did.
import { useEffect, useRef, useState } from "react";
import { Box, Button, Chip, CircularProgress, IconButton, LinearProgress, MenuItem, Paper, Select, Stack, Tooltip, Typography } from "@mui/material";
import { BatteryChargingFull as ChargingIcon, BatteryStd as BatteryIcon, CheckCircle as OkIcon, DeleteOutline as RemoveIcon, PhoneAndroid as PhoneIcon, WifiTethering as PingIcon } from "@mui/icons-material";
import { toast } from "sonner";
import { ago, smsApi, type SmsPhone, type SmsStatus } from "./sms-data";

/** How long the office waits for the phone to answer a ping (it checks in every 20 s) */
const PING_WAIT_MS = 45_000;

const LIMITS = [100, 150, 200, 300, 400, 500];

export default function PhoneCard({ p, onRemove, onLimit, onAnswered }: { p: SmsPhone; onRemove?: () => void; onLimit?: (n: number) => void; onAnswered?: () => void }) {
  const pct = Math.min(100, Math.round((p.sentToday / Math.max(1, p.dailyLimit)) * 100));
  const [ping, setPing] = useState<"idle" | "waiting" | "answered" | "silent">("idle");
  const [seen, setSeen] = useState(p);
  const stop = useRef(false);
  useEffect(() => setSeen(p), [p]);
  useEffect(() => () => void (stop.current = true), []);

  // Ask the phone to answer, then check every 2 s whether it did
  const doPing = async () => {
    setPing("waiting");
    stop.current = false;
    try {
      const r = await smsApi<{ at: string }>({ action: "ping", id: p.id });
      const since = new Date(r.at).getTime() - 2_000;
      const until = Date.now() + PING_WAIT_MS;
      while (!stop.current && Date.now() < until) {
        await new Promise((res) => setTimeout(res, 2_000));
        const st = await smsApi<SmsStatus>().catch(() => null);
        const me = st?.phones.find((x) => x.id === p.id);
        if (me) setSeen(me);
        if (me?.lastSeenAt && new Date(me.lastSeenAt).getTime() >= since) {
          setPing("answered");
          toast.success(`${p.name} answered: it is on and connected`);
          onAnswered?.();
          setTimeout(() => setPing("idle"), 6_000);
          return;
        }
      }
      if (!stop.current) {
        setPing("silent");
        toast.error(`${p.name} did not answer. Check that it is on, has internet, and Campusly SMS was not closed from recent apps.`);
      }
    } catch (e) {
      setPing("idle");
      toast.error((e as Error).message);
    }
  };
  const online = ping === "answered" || seen.online;
  return (
    <Paper elevation={0} sx={{ p: 2.25, borderRadius: "18px", border: "1px solid rgba(13,42,92,0.08)", boxShadow: "0 6px 20px rgba(13,42,92,0.05)" }}>
      <Stack direction="row" spacing={1.75} alignItems="center">
        <Box sx={{ position: "relative", width: 52, height: 52, borderRadius: "16px", display: "grid", placeItems: "center", bgcolor: online ? "#dcfce7" : "#f1f5f9" }}>
          <PhoneIcon sx={{ fontSize: 28, color: online ? "#16a34a" : "#94a3b8" }} />
          <Box sx={{ position: "absolute", right: -3, top: -3, width: 14, height: 14, borderRadius: "50%", border: "3px solid white", bgcolor: online ? "#22c55e" : "#ef4444" }} />
        </Box>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
            <Typography fontWeight={800} fontSize={16}>
              {p.name}
            </Typography>
            <Chip size="small" label={online ? "Connected" : `Offline · ${ago(seen.lastSeenAt)}`} sx={{ fontWeight: 800, bgcolor: online ? "#dcfce7" : "#fee2e2", color: online ? "#15803d" : "#b91c1c" }} />
          </Stack>
          <Typography variant="body2" color="text.secondary" noWrap>
            {[p.model, p.sim ? `SIM ${p.sim}` : null, p.appVersion ? `app ${p.appVersion}` : null].filter(Boolean).join(" · ") || "Android phone"}
          </Typography>
        </Box>
        {p.battery !== null && (
          <Tooltip title={p.charging ? "Charging" : "Not charging: keep it on the charger"}>
            <Stack alignItems="center" sx={{ color: p.charging ? "success.main" : p.battery < 25 ? "error.main" : "text.secondary" }}>
              {p.charging ? <ChargingIcon /> : <BatteryIcon />}
              <Typography variant="caption" fontWeight={800}>
                {p.battery}%
              </Typography>
            </Stack>
          </Tooltip>
        )}
        {onRemove && (
          <Tooltip title="Remove this phone">
            <IconButton size="small" onClick={onRemove}>
              <RemoveIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        )}
      </Stack>
      <Box sx={{ mt: 2 }}>
        <Stack direction="row" alignItems="center" justifyContent="space-between">
          <Typography variant="body2" color="text.secondary">
            Sent today
          </Typography>
          <Stack direction="row" alignItems="center" spacing={0.75}>
            <Typography variant="body2" fontWeight={800}>
              {p.sentToday} of
            </Typography>
            {onLimit ? (
              <Select size="small" variant="standard" disableUnderline value={LIMITS.includes(p.dailyLimit) ? p.dailyLimit : p.dailyLimit} onChange={(e) => onLimit(Number(e.target.value))} sx={{ fontSize: 14, fontWeight: 800 }}>
                {[...new Set([...LIMITS, p.dailyLimit])].sort((a, b) => a - b).map((n) => (
                  <MenuItem key={n} value={n}>
                    {n} a day
                  </MenuItem>
                ))}
              </Select>
            ) : (
              <Typography variant="body2" fontWeight={800}>
                {p.dailyLimit} a day
              </Typography>
            )}
          </Stack>
        </Stack>
        <LinearProgress variant="determinate" value={pct} color={pct >= 100 ? "warning" : "success"} sx={{ mt: 0.75, height: 8, borderRadius: 4 }} />
      </Box>
      {/* Ping: ask the phone to answer now */}
      <Stack direction="row" alignItems="center" spacing={1} sx={{ mt: 1.75, pt: 1.5, borderTop: "1px solid rgba(13,42,92,0.07)" }}>
        <Typography variant="caption" color="text.secondary" sx={{ flex: 1, minWidth: 0 }} noWrap>
          {ping === "waiting"
            ? "Waiting for the phone to answer..."
            : ping === "silent"
              ? "No answer: is it on, online and the app not closed?"
              : `Last heard from ${ago(seen.lastSeenAt)}`}
        </Typography>
        <Tooltip title={ping === "silent" ? "No answer yet: try again" : "Ask the phone to answer now"}>
          <span>
            <Button
              size="small"
              onClick={() => void doPing()}
              disabled={ping === "waiting"}
              startIcon={ping === "waiting" ? <CircularProgress size={14} thickness={6} /> : ping === "answered" ? <OkIcon /> : <PingIcon />}
              color={ping === "answered" ? "success" : ping === "silent" ? "error" : "primary"}
              sx={{ borderRadius: "10px", fontWeight: 800, whiteSpace: "nowrap", bgcolor: ping === "answered" ? "#dcfce7" : "rgba(26,79,176,.07)" }}
            >
              {ping === "waiting" ? "Pinging..." : ping === "answered" ? "Answered" : ping === "silent" ? "No answer" : "Ping"}
            </Button>
          </span>
        </Tooltip>
      </Stack>
    </Paper>
  );
}
