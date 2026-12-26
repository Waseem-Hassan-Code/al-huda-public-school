"use client";
// One SMS phone: connected or not, battery, SIM, today's count against its limit.
import { Box, Chip, IconButton, LinearProgress, MenuItem, Paper, Select, Stack, Tooltip, Typography } from "@mui/material";
import { BatteryChargingFull as ChargingIcon, BatteryStd as BatteryIcon, DeleteOutline as RemoveIcon, PhoneAndroid as PhoneIcon } from "@mui/icons-material";
import { ago, type SmsPhone } from "./sms-data";

const LIMITS = [100, 150, 200, 300, 400, 500];

export default function PhoneCard({ p, onRemove, onLimit }: { p: SmsPhone; onRemove?: () => void; onLimit?: (n: number) => void }) {
  const pct = Math.min(100, Math.round((p.sentToday / Math.max(1, p.dailyLimit)) * 100));
  return (
    <Paper elevation={0} sx={{ p: 2.25, borderRadius: "18px", border: "1px solid rgba(13,42,92,0.08)", boxShadow: "0 6px 20px rgba(13,42,92,0.05)" }}>
      <Stack direction="row" spacing={1.75} alignItems="center">
        <Box sx={{ position: "relative", width: 52, height: 52, borderRadius: "16px", display: "grid", placeItems: "center", bgcolor: p.online ? "#dcfce7" : "#f1f5f9" }}>
          <PhoneIcon sx={{ fontSize: 28, color: p.online ? "#16a34a" : "#94a3b8" }} />
          <Box sx={{ position: "absolute", right: -3, top: -3, width: 14, height: 14, borderRadius: "50%", border: "3px solid white", bgcolor: p.online ? "#22c55e" : "#ef4444" }} />
        </Box>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
            <Typography fontWeight={800} fontSize={16}>
              {p.name}
            </Typography>
            <Chip size="small" label={p.online ? "Connected" : `Offline · ${ago(p.lastSeenAt)}`} sx={{ fontWeight: 800, bgcolor: p.online ? "#dcfce7" : "#fee2e2", color: p.online ? "#15803d" : "#b91c1c" }} />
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
    </Paper>
  );
}
