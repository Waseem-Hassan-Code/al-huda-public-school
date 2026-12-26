"use client";
// Setting up the school's SMS phone, in one window:
//   1. Install Campusly SMS: QR code of its download (GitHub), or download it to
//      this computer with a progress bar (desktop app) to copy to the phone.
//   2. Link it: the phone scans the second QR code (or types the 6-digit code).
// The window closes by itself when the phone is linked.
import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, Box, Button, CircularProgress, Dialog, DialogContent, IconButton, LinearProgress, Stack, Typography } from "@mui/material";
import { Close as CloseIcon, Download as DownloadIcon, FolderOpen as FolderIcon, Refresh as NewIcon } from "@mui/icons-material";
import { toast } from "sonner";
import { smsApi } from "./sms-data";

type AppInfo = { available: boolean; version: string | null; sizeMb: number | null; url: string; qrSvg?: string };
type Pair = { code: string; expiresAt: string; qrSvg?: string };
type Download = { state: "idle" | "downloading" | "done" | "error"; received: number; total: number | null; file: string | null; error: string | null };
const mb = (n: number) => (n / 1_048_576).toFixed(1);

function Qr({ svg, size = 200 }: { svg?: string; size?: number }) {
  return (
    <Box
      sx={{ width: size, height: size, p: 1.25, borderRadius: "18px", bgcolor: "white", border: "1px solid", borderColor: "divider", boxShadow: "0 10px 30px rgba(13,42,92,0.10)", "& svg": { width: "100%", height: "100%", display: "block" } }}
      dangerouslySetInnerHTML={{ __html: svg ?? "" }}
    />
  );
}

function Step({ n, title, sub, children }: { n: number; title: string; sub: string; children: React.ReactNode }) {
  return (
    <Box sx={{ flex: 1, minWidth: 0, p: 2.5, borderRadius: "20px", bgcolor: "#f6f8fc", border: "1px solid rgba(13,42,92,0.07)", display: "flex", flexDirection: "column" }}>
      <Stack direction="row" spacing={1.25} alignItems="center" sx={{ mb: 0.75 }}>
        <Box sx={{ width: 30, height: 30, borderRadius: "10px", display: "grid", placeItems: "center", bgcolor: "#1a4a9c", color: "white", fontWeight: 800 }}>{n}</Box>
        <Typography fontWeight={800} fontSize={16}>
          {title}
        </Typography>
      </Stack>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        {sub}
      </Typography>
      <Stack alignItems="center" spacing={1.25} sx={{ flex: 1 }}>
        {children}
      </Stack>
    </Box>
  );
}

export default function SmsSetupDialog({
  open,
  onClose,
  phonesBefore,
  phonesNow,
  restore,
  linkedIds,
}: {
  open: boolean;
  onClose: () => void;
  phonesBefore: number;
  phonesNow: number;
  /** Restore this removed (or re-installed) phone: same phone, same history */
  restore?: { id: string; name: string } | null;
  /** Phones linked now (closes by itself when the restored one is back) */
  linkedIds?: string[];
}) {
  const [app, setApp] = useState<AppInfo | null>(null);
  const [pair, setPair] = useState<Pair | null>(null);
  const [download, setDownload] = useState<Download | null>(null);
  const [canDownload, setCanDownload] = useState(false);
  const before = useRef(phonesBefore);

  const newCode = useCallback(async () => {
    try {
      setPair(await smsApi<Pair>({ action: "pair-code", ...(restore ? { id: restore.id } : {}) }));
    } catch (e) {
      toast.error((e as Error).message);
    }
  }, [restore]);

  useEffect(() => {
    if (!open) return;
    before.current = phonesBefore;
    setPair(null);
    setApp(null);
    void smsApi<AppInfo>(undefined, "?app=1").then(setApp).catch(() => setApp({ available: false, version: null, sizeMb: null, url: "" }));
    void newCode();
    void fetch("/api/desktop/sms-app", { cache: "no-store" })
      .then(async (r) => {
        setCanDownload(r.ok);
        if (r.ok) setDownload(await r.json());
      })
      .catch(() => setCanDownload(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, restore?.id]);

  // Linked (or the restored phone is back): close by itself
  const restoredBack = !!restore && !!linkedIds?.includes(restore.id);
  useEffect(() => {
    if (open && (phonesNow > before.current || restoredBack)) {
      toast.success(restore ? `${restore.name} is back, with its history. SMS go out from it again.` : "Phone linked. SMS now go out from it automatically.");
      onClose();
    }
  }, [open, phonesNow, restoredBack, restore, onClose]);

  // A new code before the old one runs out
  useEffect(() => {
    if (!open || !pair) return;
    const left = new Date(pair.expiresAt).getTime() - Date.now() - 20_000;
    const t = setTimeout(() => void newCode(), Math.max(5_000, left));
    return () => clearTimeout(t);
  }, [open, pair, newCode]);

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

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth PaperProps={{ sx: { borderRadius: "26px", overflow: "hidden" } }}>
      <Box sx={{ px: 3, py: 2.5, color: "white", background: "linear-gradient(120deg, var(--hero-from) 0%, var(--hero-mid) 60%, var(--hero-to) 100%)", display: "flex", alignItems: "center" }}>
        <Box sx={{ flex: 1 }}>
          <Typography sx={{ fontSize: 22, fontWeight: 800 }}>{restore ? `Restore ${restore.name}` : "Set up the school\u2019s SMS phone"}</Typography>
          <Typography sx={{ opacity: 0.85, fontSize: 14 }}>
            {restore
              ? "Link it again with this code: it comes back as the same phone, with its history and daily limit."
              : "Use the Android phone with the school\u2019s SIM. Two quick steps, about a minute."}
          </Typography>
        </Box>
        <IconButton onClick={onClose} sx={{ color: "white" }}>
          <CloseIcon />
        </IconButton>
      </Box>
      <DialogContent sx={{ p: 3 }}>
        <Stack direction={{ xs: "column", md: "row" }} spacing={2.5}>
          <Step n={1} title="Install Campusly SMS" sub="Scan with the phone's camera, download, open the file and tap Install. Allow installing from the browser if asked.">
            {!app ? (
              <Box sx={{ py: 8 }}>
                <CircularProgress size={24} />
              </Box>
            ) : app.available ? (
              <>
                <Qr svg={app.qrSvg} />
                <Typography variant="caption" color="text.secondary">
                  Version {app.version ?? "?"}
                  {app.sizeMb ? ` · ${app.sizeMb} MB` : ""}
                </Typography>
                {canDownload ? (
                  <Box sx={{ alignSelf: "stretch" }}>
                    {!download || download.state === "idle" || download.state === "error" ? (
                      <>
                        <Button fullWidth variant="outlined" startIcon={<DownloadIcon />} onClick={() => void startDownload()} sx={{ borderRadius: "12px" }}>
                          Download to this computer
                        </Button>
                        {download?.state === "error" && (
                          <Typography variant="caption" color="error" component="div" sx={{ mt: 0.5 }}>
                            {download.error}
                          </Typography>
                        )}
                      </>
                    ) : download.state === "downloading" ? (
                      <Box>
                        <Stack direction="row" justifyContent="space-between">
                          <Typography variant="body2" fontWeight={800}>
                            {download.total ? `${Math.floor((download.received / download.total) * 100)}%` : "Downloading"}
                          </Typography>
                          <Typography variant="body2" color="text.secondary">
                            {mb(download.received)}
                            {download.total ? ` of ${mb(download.total)}` : ""} MB
                          </Typography>
                        </Stack>
                        <LinearProgress variant={download.total ? "determinate" : "indeterminate"} value={download.total ? (download.received / download.total) * 100 : undefined} sx={{ mt: 0.75, height: 8, borderRadius: 4 }} />
                      </Box>
                    ) : (
                      <Stack direction="row" alignItems="center" spacing={1}>
                        <Typography variant="body2" fontWeight={700} color="success.main" sx={{ flex: 1 }}>
                          Saved in Downloads
                        </Typography>
                        <Button size="small" startIcon={<FolderIcon />} onClick={() => void fetch("/api/desktop/sms-app", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "show" }) })}>
                          Show
                        </Button>
                      </Stack>
                    )}
                  </Box>
                ) : (
                  <Button size="small" href={app.url} target="_blank" rel="noreferrer">
                    Open the download link
                  </Button>
                )}
              </>
            ) : (
              <Alert severity="info" sx={{ alignSelf: "stretch" }}>
                The Campusly SMS app is not published yet. Ask Campusly support.
              </Alert>
            )}
          </Step>

          <Step n={2} title="Link it to this school" sub='Open Campusly SMS, tap "Scan QR code" and point it here. Or type the code below it.'>
            {!pair ? (
              <Box sx={{ py: 8 }}>
                <CircularProgress size={24} />
              </Box>
            ) : (
              <>
                {pair.qrSvg ? (
                  <Qr svg={pair.qrSvg} />
                ) : (
                  <Alert severity="warning" sx={{ borderRadius: "12px", textAlign: "left" }}>
                    No QR code: the Campusly server on the school&apos;s PC needs updating (run update-production). Until then, type this code into the phone:
                  </Alert>
                )}
                <Box sx={{ display: "flex", gap: 0.75 }}>
                  {pair.code.split("").map((d, i) => (
                    <Box key={i} sx={{ width: 36, height: 44, borderRadius: "10px", display: "grid", placeItems: "center", bgcolor: "white", border: "1px solid", borderColor: "divider", fontFamily: "ui-monospace, Consolas, monospace", fontSize: 22, fontWeight: 800 }}>
                      {d}
                    </Box>
                  ))}
                </Box>
                <Stack direction="row" alignItems="center" spacing={1}>
                  <CircularProgress size={12} thickness={6} />
                  <Typography variant="caption" color="text.secondary">
                    Waiting for the phone. A new code comes by itself.
                  </Typography>
                </Stack>
                <Button size="small" startIcon={<NewIcon />} onClick={() => void newCode()}>
                  New code
                </Button>
              </>
            )}
          </Step>
        </Stack>
      </DialogContent>
    </Dialog>
  );
}
