"use client";

// Sign-in for the super admin portal (one account, set in the web app's .env).

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Alert, Avatar, Box, Button, CircularProgress, Paper, TextField, Typography } from "@mui/material";
import { AdminPanelSettings as SuperIcon } from "@mui/icons-material";

export default function SuperAdminLogin() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch("/api/super-admin/auth", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (d.signedIn) router.replace("/super-admin");
        else setProblem(d.problem ?? null);
      })
      .catch(() => undefined);
  }, [router]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/super-admin/auth", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password }) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) return setError(d.error || "Could not sign in");
      router.replace("/super-admin");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Box
      sx={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        p: 2,
        background: "radial-gradient(90% 70% at 0% 0%, rgba(47,111,209,0.45) 0%, rgba(47,111,209,0) 60%), linear-gradient(160deg, #0b1f47 0%, #0e2a5e 60%, #0b1f47 100%)",
      }}
    >
      <Paper elevation={0} sx={{ width: "100%", maxWidth: 400, p: { xs: 3, sm: 4 }, borderRadius: "22px", boxShadow: "0 24px 60px rgba(0,0,0,0.35)" }}>
        <Box sx={{ textAlign: "center", mb: 3 }}>
          <Avatar sx={{ width: 60, height: 60, mx: "auto", mb: 1.5, bgcolor: "#0d2a5c" }}>
            <SuperIcon sx={{ fontSize: 32 }} />
          </Avatar>
          <Typography sx={{ fontSize: "1.4rem", fontWeight: 800, color: "#0d2a5c" }}>Campusly Super Admin</Typography>
          <Typography variant="body2" color="text.secondary">Schools, subscriptions and access</Typography>
        </Box>
        {problem && <Alert severity="warning" sx={{ mb: 2, borderRadius: "12px" }}>{problem}</Alert>}
        {error && <Alert severity="error" sx={{ mb: 2, borderRadius: "12px" }}>{error}</Alert>}
        <Box component="form" onSubmit={submit} sx={{ display: "grid", gap: 2 }}>
          <TextField label="Email" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} autoFocus />
          <TextField label="Password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          <Button type="submit" variant="contained" size="large" disabled={busy || !!problem} sx={{ borderRadius: "12px", fontWeight: 700, py: 1.2 }}>
            {busy ? <CircularProgress size={22} color="inherit" /> : "Sign in"}
          </Button>
        </Box>
      </Paper>
    </Box>
  );
}
