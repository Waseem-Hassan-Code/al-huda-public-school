"use client";
// Send an SMS to numbers typed by hand (not a student's parent): masked number chips,
// the message with a live SMS count, sent through the school's phone like the rest.
import { useEffect, useState } from "react";
import { Box, Button, CircularProgress, Dialog, DialogContent, IconButton, InputBase, Stack, Typography } from "@mui/material";
import { Close as CloseIcon, Send as SendIcon, Sms as SmsIcon } from "@mui/icons-material";
import { toast } from "sonner";
import PhoneNumbersField from "./PhoneNumbersField";
import { smsApi } from "./sms-data";
import { fadeUp } from "@/components/ui/motion";

/** Characters and SMS parts (GSM 160/153, Urdu or emoji 70/67) */
export function smsParts(text: string) {
  const unicode = /[^\x00-\x7F£¥èéùìòÇØøÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ¤¡ÄÖÑÜ§¿äöñüà€]/.test(text);
  const one = unicode ? 70 : 160;
  const many = unicode ? 67 : 153;
  const n = text.length;
  return { n, parts: n === 0 ? 0 : n <= one ? 1 : Math.ceil(n / many), unicode, per: n <= one ? one : many };
}

export default function QuickSmsDialog({ open, onClose, onSent, initialNumbers }: { open: boolean; onClose: () => void; onSent?: () => void; initialNumbers?: string[] }) {
  const [numbers, setNumbers] = useState<string[]>([]);
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (open) setNumbers(initialNumbers ?? []);
  }, [open, initialNumbers]);
  const c = smsParts(body);

  const send = async () => {
    setBusy(true);
    try {
      const r = await smsApi<{ queued: number }>({ action: "send", numbers, body });
      toast.success(`${r.queued} SMS sent to the school phone. They go out one by one.`);
      setBody("");
      setNumbers([]);
      onSent?.();
      onClose();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onClose={busy ? undefined : onClose} maxWidth="sm" fullWidth PaperProps={{ sx: { borderRadius: "22px", overflow: "hidden" } }}>
      <Box sx={{ px: 3, py: 2.25, color: "white", background: "linear-gradient(120deg, var(--hero-from), var(--hero-mid) 60%, var(--hero-to))", display: "flex", alignItems: "center", gap: 1.5 }}>
        <Box sx={{ width: 40, height: 40, borderRadius: "12px", bgcolor: "rgba(255,255,255,.16)", display: "grid", placeItems: "center" }}>
          <SmsIcon />
        </Box>
        <Box sx={{ flex: 1 }}>
          <Typography sx={{ fontWeight: 800, fontSize: 18 }}>Send an SMS</Typography>
          <Typography sx={{ fontSize: 13, opacity: 0.85 }}>To any mobile number, from the school&apos;s phone</Typography>
        </Box>
        <IconButton onClick={onClose} disabled={busy} sx={{ color: "white" }}>
          <CloseIcon />
        </IconButton>
      </Box>
      <DialogContent sx={{ p: 3 }}>
        <Stack spacing={2.25} sx={{ animation: `${fadeUp} .35s ease both` }}>
          <Box>
            <Typography sx={{ fontSize: 12, fontWeight: 800, letterSpacing: ".8px", color: "text.secondary", mb: 0.75 }}>TO</Typography>
            <PhoneNumbersField value={numbers} onChange={setNumbers} autoFocus />
            <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.5 }}>
              Press Enter after each number. You can paste several at once.
            </Typography>
          </Box>
          <Box>
            <Typography sx={{ fontSize: 12, fontWeight: 800, letterSpacing: ".8px", color: "text.secondary", mb: 0.75 }}>MESSAGE</Typography>
            <Box sx={{ borderRadius: "14px", border: "1.5px solid rgba(13,42,92,0.14)", bgcolor: "#fbfcfe", transition: "border-color .2s, box-shadow .2s", "&:focus-within": { borderColor: "primary.main", boxShadow: "0 0 0 4px rgba(26,79,176,.10)", bgcolor: "white" } }}>
              <InputBase multiline minRows={4} maxRows={10} fullWidth value={body} onChange={(e) => setBody(e.target.value.slice(0, 1000))} placeholder="Write your message..." sx={{ p: 1.5, fontSize: 15 }} />
              <Stack direction="row" justifyContent="space-between" sx={{ px: 1.5, pb: 1, color: "text.secondary", fontSize: 12 }}>
                <span>{c.unicode ? "Urdu or emoji: 70 characters per SMS" : "160 characters per SMS"}</span>
                <span style={{ fontVariantNumeric: "tabular-nums", fontWeight: 700 }}>
                  {c.n} chars · {c.parts} SMS{numbers.length > 1 ? ` × ${numbers.length}` : ""}
                </span>
              </Stack>
            </Box>
          </Box>
          <Stack direction="row" justifyContent="flex-end" spacing={1}>
            <Button onClick={onClose} disabled={busy} sx={{ borderRadius: "12px" }}>
              Cancel
            </Button>
            <Button
              variant="contained"
              disabled={busy || !numbers.length || !body.trim()}
              onClick={() => void send()}
              startIcon={busy ? <CircularProgress size={16} color="inherit" /> : <SendIcon />}
              sx={{ borderRadius: "12px", px: 2.5, fontWeight: 800, boxShadow: "0 8px 20px rgba(26,79,176,.25)" }}
            >
              {busy ? "Sending..." : `Send${numbers.length ? ` to ${numbers.length}` : ""}`}
            </Button>
          </Stack>
        </Stack>
      </DialogContent>
    </Dialog>
  );
}
