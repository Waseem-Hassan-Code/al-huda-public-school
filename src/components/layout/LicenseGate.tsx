"use client";

// What a school's copy of the web app shows about its licence:
//   not approved yet  the request form, or "waiting for approval", instead of the page
//   due / grace       a banner above every page
//   read-only         a banner; saving is refused by src/proxy.ts
// Nothing at all on Al-Huda's own web app or when licence checks are off.

import React, { useEffect, useState } from "react";
import { Alert, Avatar, Box, Button, CircularProgress, Paper, TextField, Typography } from "@mui/material";
import { HourglassTop as WaitIcon, VerifiedUser as LicenseIcon, Block as BlockIcon } from "@mui/icons-material";
import { toast } from "sonner";
import { reloadLicense, setLicense, useLicense, type LicenseInfo } from "./useLicense";

const fmt = (d?: string | null) => (d ? new Date(`${d}T00:00:00`).toLocaleDateString("en-PK", { day: "numeric", month: "short", year: "numeric" }) : "");

export default function LicenseGate({ active, children }: { active: boolean; children: React.ReactNode }) {
  const lic = useLicense(active);

  // Check again every 30 minutes while the app is open
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => void reloadLicense(), 30 * 60_000);
    return () => clearInterval(t);
  }, [active]);

  if (!active || !lic || lic.mode !== "client") return <>{children}</>;
  const p = lic.phase;
  if (p === "unregistered" || p === "pending" || p === "rejected") return <Blocked lic={lic} />;

  let banner: React.ReactNode = null;
  const contact = lic.contact ? ` ${lic.contact}` : "";
  if (p === "readonly") {
    banner = (
      <Alert severity="error" variant="filled" sx={{ mb: 2, borderRadius: "14px" }}>
        {lic.suspended ? "This school's account is locked." : `The subscription was due on ${fmt(lic.paidUntil)} and is unpaid.`} The system is read-only: you can view
        and print, but not add or change anything.{contact}
      </Alert>
    );
  } else if (p === "grace") {
    banner = (
      <Alert severity="warning" sx={{ mb: 2, borderRadius: "14px" }}>
        The subscription was due on {fmt(lic.paidUntil)}. Please pay before {fmt(lic.graceUntil)}, after that the system becomes read-only.{contact}
      </Alert>
    );
  } else if (p === "due") {
    banner = (
      <Alert severity="info" sx={{ mb: 2, borderRadius: "14px" }}>
        The subscription is paid until {fmt(lic.paidUntil)} ({lic.daysLeft === 0 ? "today" : `${lic.daysLeft} day${lic.daysLeft === 1 ? "" : "s"} left`}).{contact}
      </Alert>
    );
  }
  return (
    <>
      {banner}
      {children}
    </>
  );
}

function Blocked({ lic }: { lic: LicenseInfo }) {
  const [form, setForm] = useState({ schoolName: "", city: "", contactName: "", phone: "", email: "", students: "" });
  const [busy, setBusy] = useState(false);
  const [key, setKey] = useState("");
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value });

  const post = async (body: object) => {
    setBusy(true);
    try {
      const res = await fetch("/api/license", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const d = await res.json();
      if (!res.ok) return toast.error(d.error || "Could not send");
      setLicense({ ...lic, ...d });
      return d;
    } finally {
      setBusy(false);
    }
  };

  const card = { p: { xs: 3, md: 4 }, borderRadius: "22px", maxWidth: 620, mx: "auto", mt: { xs: 2, md: 6 }, border: "1px solid rgba(13,42,92,0.08)", boxShadow: "0 12px 40px rgba(13,42,92,0.08)" };
  const head = (icon: React.ReactNode, title: string, bg: string) => (
    <Box sx={{ display: "flex", alignItems: "center", gap: 2, mb: 2 }}>
      <Avatar sx={{ width: 52, height: 52, bgcolor: bg }}>{icon}</Avatar>
      <Typography sx={{ fontSize: "1.4rem", fontWeight: 800, color: "#0d2a5c" }}>{title}</Typography>
    </Box>
  );

  if (lic.phase === "pending") {
    return (
      <Paper elevation={0} sx={card}>
        {head(<WaitIcon />, "Waiting for approval", "#f59e0b")}
        <Typography color="text.secondary" sx={{ mb: 2 }}>
          Your request has been sent. The system opens by itself as soon as it is approved. {lic.contact}
        </Typography>
        {lic.lastError && <Alert severity="warning" sx={{ mb: 2, borderRadius: "12px" }}>{lic.lastError}</Alert>}
        <Button variant="contained" disabled={busy} onClick={() => post({ action: "refresh" })} sx={{ borderRadius: "10px", fontWeight: 700 }}>
          {busy ? <CircularProgress size={20} color="inherit" /> : "Check again"}
        </Button>
      </Paper>
    );
  }

  return (
    <Paper elevation={0} sx={card}>
      {lic.phase === "rejected"
        ? head(<BlockIcon />, "Request not approved", "#dc2626")
        : head(<LicenseIcon />, "Ask for access", "#1a4a9c")}
      {lic.phase === "rejected" && (
        <Alert severity="error" sx={{ mb: 2, borderRadius: "12px" }}>
          {lic.rejectReason || "The request was not approved."} {lic.contact} You can send a new request below.
        </Alert>
      )}
      <Typography color="text.secondary" sx={{ mb: 2.5 }}>
        Before this school can use the system, Campusly has to approve it. Send your details; you will be contacted about the subscription.
      </Typography>
      {lic.lastError && <Alert severity="warning" sx={{ mb: 2, borderRadius: "12px" }}>{lic.lastError}</Alert>}
      <Box
        component="form"
        onSubmit={(e) => {
          e.preventDefault();
          void post({ action: "request", ...form }).then((d) => d && toast.success("Request sent"));
        }}
        sx={{ display: "grid", gap: 1.5, gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" } }}
      >
        <TextField size="small" required label="School name" value={form.schoolName} onChange={set("schoolName")} sx={{ gridColumn: { sm: "1 / -1" } }} />
        <TextField size="small" required label="City" value={form.city} onChange={set("city")} />
        <TextField size="small" label="Number of students" type="number" value={form.students} onChange={set("students")} />
        <TextField size="small" required label="Contact person" value={form.contactName} onChange={set("contactName")} />
        <TextField size="small" required label="Phone" placeholder="03xx xxxxxxx" value={form.phone} onChange={set("phone")} />
        <TextField size="small" label="Email" type="email" value={form.email} onChange={set("email")} sx={{ gridColumn: { sm: "1 / -1" } }} />
        <Button type="submit" variant="contained" disabled={busy} sx={{ gridColumn: { sm: "1 / -1" }, borderRadius: "10px", fontWeight: 700, py: 1.1 }}>
          {busy ? <CircularProgress size={20} color="inherit" /> : "Send request"}
        </Button>
      </Box>
      <Box sx={{ mt: 3, pt: 2.5, borderTop: "1px solid rgba(13,42,92,0.08)" }}>
        <Typography sx={{ fontWeight: 700, color: "#0d2a5c", mb: 0.5 }}>I have an access key</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
          If Campusly has already set up your school, enter the access key you received.
        </Typography>
        <Box
          component="form"
          onSubmit={(e) => {
            e.preventDefault();
            void post({ action: "activate", key }).then((d) => d && toast.success("Access key accepted"));
          }}
          sx={{ display: "flex", gap: 1.5, flexWrap: "wrap" }}
        >
          <TextField size="small" required label="Access key" value={key} onChange={(e) => setKey(e.target.value)} sx={{ flex: "1 1 260px" }} inputProps={{ style: { fontFamily: "monospace" } }} />
          <Button type="submit" variant="outlined" disabled={busy} sx={{ borderRadius: "10px", fontWeight: 700 }}>
            Use key
          </Button>
        </Box>
      </Box>
    </Paper>
  );
}
