"use client";

// Settings: the school's logo, used on every screen and printout.

import { useRef, useState } from "react";
import { Box, Button, Card, CardContent, CardHeader, CircularProgress, Typography } from "@mui/material";
import { Image as LogoIcon, Upload as UploadIcon } from "@mui/icons-material";
import { toast } from "sonner";

const MAX_BYTES = 400 * 1024;
export const LOGO_CHANGED = "school-logo-changed";

/** The desktop app copies the logo to the online backup straight away and says if it worked */
function backupNote(text: string, backup?: string) {
  if (backup === "done") return `${text} Backed up online.`;
  if (backup === "later") return `${text} It goes to the online backup as soon as this computer is online.`;
  return text;
}

export default function SchoolLogoCard() {
  const input = useRef<HTMLInputElement>(null);
  const [version, setVersion] = useState(() => Date.now());
  const [busy, setBusy] = useState(false);
  // Every logo on screen (the side menu too) loads the new picture
  const changed = () => {
    const v = Date.now();
    setVersion(v);
    window.dispatchEvent(new CustomEvent(LOGO_CHANGED, { detail: v }));
  };

  const pick = async (file: File | undefined) => {
    if (!file) return;
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) return toast.error("Choose a PNG, JPG or WebP picture");
    if (file.size > MAX_BYTES) return toast.error("The picture is too big: keep it under 400 KB");
    const logo = await new Promise<string>((ok, fail) => {
      const r = new FileReader();
      r.onload = () => ok(String(r.result));
      r.onerror = () => fail(r.error);
      r.readAsDataURL(file);
    });
    setBusy(true);
    const res = await fetch("/api/school-logo", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ logo }) });
    const d = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return toast.error(d.error || "Could not save the logo");
    toast.success(backupNote("Logo saved. Every screen and printout uses it now.", d.backup));
    changed();
  };

  const remove = async () => {
    if (!window.confirm("Remove the uploaded logo?")) return;
    setBusy(true);
    const res = await fetch("/api/school-logo", { method: "DELETE" });
    const d = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return toast.error("Could not remove the logo");
    toast.success(backupNote("Logo removed", d.backup));
    changed();
  };

  return (
    <Card>
      <CardHeader avatar={<LogoIcon color="primary" />} title="School logo" subheader="Shown in the menu, on the sign-in page, certificates, vouchers, receipts and letters" />
      <CardContent>
        <Box sx={{ display: "flex", gap: 3, alignItems: "center", flexWrap: "wrap" }}>
          <Box sx={{ width: 120, height: 120, borderRadius: "18px", border: "1px dashed rgba(13,42,92,0.25)", bgcolor: "#f8fafc", display: "grid", placeItems: "center", p: 1.5 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/api/school-logo?v=${version}`} alt="School logo" style={{ maxWidth: "100%", maxHeight: "100%", objectFit: "contain" }} />
          </Box>
          <Box sx={{ flex: "1 1 240px" }}>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
              Use a square picture with a white or clear background (PNG works best), at least 300 x 300 pixels and under 400 KB.
            </Typography>
            <input ref={input} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => (void pick(e.target.files?.[0]), (e.target.value = ""))} />
            <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
              <Button variant="contained" startIcon={busy ? <CircularProgress size={16} color="inherit" /> : <UploadIcon />} disabled={busy} onClick={() => input.current?.click()}>
                Upload logo
              </Button>
              <Button color="error" disabled={busy} onClick={remove}>
                Remove
              </Button>
            </Box>
          </Box>
        </Box>
      </CardContent>
    </Card>
  );
}
