"use client";

// The SMS tab on the Messaging page: is the school's SMS phone connected, what is
// waiting, and a way to the SMS Center (every SMS, retry, cancel) or to set up a phone.
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Alert, Box, Button, CircularProgress, Paper, Stack, Typography } from "@mui/material";
import { AddLink as LinkIcon, OpenInNew as OpenIcon, PhoneAndroid as PhoneIcon } from "@mui/icons-material";
import PhoneCard from "@/components/sms/PhoneCard";
import SmsSetupDialog from "@/components/sms/SmsSetupDialog";
import { ago, smsApi, type SmsStatus } from "@/components/sms/sms-data";

export default function SmsPhonePanel({ onUpdated }: { onUpdated?: () => void }) {
  const router = useRouter();
  const [status, setStatus] = useState<SmsStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [setup, setSetup] = useState(false);
  // The page's handler changes on every render: keep the latest without reloading
  const updated = useRef(onUpdated);
  updated.current = onUpdated;

  const load = useCallback(async () => {
    try {
      const d = await smsApi<SmsStatus>();
      setStatus(d);
      setError(null);
      if (d.updated) updated.current?.();
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);
  const fast = setup || (status ? status.waiting + status.sending > 0 : false);
  useEffect(() => {
    void load();
    const t = setInterval(() => void load(), fast ? 4000 : 12_000);
    return () => clearInterval(t);
  }, [load, fast]);

  if (!status && !error) {
    return (
      <Box sx={{ py: 3, textAlign: "center" }}>
        <CircularProgress size={22} />
      </Box>
    );
  }
  const phones = status?.phones ?? [];
  const waiting = (status?.waiting ?? 0) + (status?.sending ?? 0);
  const online = phones.some((p) => p.online);
  const lastSeen = phones.map((p) => p.lastSeenAt).filter(Boolean).sort().pop() ?? null;

  return (
    <Box sx={{ mb: 2 }}>
      {status?.backup && (
        <Alert severity="info" sx={{ mb: 1.5 }}>
          Server not reachable: sending through the backup connection
        </Alert>
      )}
      {error && (
        <Alert severity="warning" sx={{ mb: 1.5 }} action={<Button onClick={() => void load()}>Retry</Button>}>
          {error}
        </Alert>
      )}

      {status?.backup ? (
        <Button variant="contained" onClick={() => router.push("/sms")}>Open SMS Center</Button>
      ) : status && !phones.length ? (
        <Paper elevation={0} sx={{ p: 3, borderRadius: "18px", textAlign: "center", border: "1.5px dashed rgba(13,42,92,0.18)" }}>
          <Box sx={{ width: 64, height: 64, mx: "auto", borderRadius: "20px", display: "grid", placeItems: "center", bgcolor: "#e8f0fe" }}>
            <PhoneIcon sx={{ fontSize: 34, color: "#1a4a9c" }} />
          </Box>
          <Typography variant="h6" sx={{ mt: 1.5, fontWeight: 800 }}>
            Send SMS from the school&apos;s phone
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 480, mx: "auto", mt: 0.5, mb: 2 }}>
            Install the Campusly SMS app on the office phone with the school&apos;s SIM. It sends every SMS from here by itself, over the internet, with no
            tapping on the phone.
          </Typography>
          <Button variant="contained" size="large" startIcon={<LinkIcon />} onClick={() => setSetup(true)} sx={{ borderRadius: "12px" }}>
            Set up the SMS phone
          </Button>
        </Paper>
      ) : status ? (
        <Stack spacing={1.25}>
          {phones.map((p) => (
            <PhoneCard key={p.id} p={p} />
          ))}
          {!online && waiting > 0 && (
            <Alert severity="warning" sx={{ borderRadius: "12px" }}>
              The phone is offline (seen {ago(lastSeen)}). {waiting} SMS wait safely and go out by themselves when it is back.
            </Alert>
          )}
          {online && status.retrying > 0 && (
            <Alert severity="info" sx={{ borderRadius: "12px" }}>
              {status.retrying} SMS had no signal and are tried again in a few minutes.
            </Alert>
          )}
          <Stack direction="row" spacing={1} alignItems="center">
            <Typography variant="body2" color="text.secondary" sx={{ flex: 1 }}>
              {waiting ? `${waiting} waiting · ` : ""}
              {(status.today.SENT ?? 0) + (status.today.DELIVERED ?? 0)} sent today
              {status.today.FAILED ? ` · ${status.today.FAILED} failed` : ""}
            </Typography>
            <Button size="small" startIcon={<LinkIcon />} onClick={() => setSetup(true)}>
              Link a phone
            </Button>
            <Button size="small" variant="contained" endIcon={<OpenIcon />} onClick={() => router.push("/sms")} sx={{ borderRadius: "10px" }}>
              SMS Center
            </Button>
          </Stack>
        </Stack>
      ) : null}

      <SmsSetupDialog open={setup} onClose={() => setSetup(false)} phonesBefore={phones.length} phonesNow={phones.length} />
    </Box>
  );
}
