"use client";

import React, { useState } from "react";
import {
  Box,
  Paper,
  TextField,
  Button,
  Typography,
  InputAdornment,
  IconButton,
  CircularProgress,
  Alert,
} from "@mui/material";
import {
  Visibility,
  VisibilityOff,
  Email as EmailIcon,
  Lock as LockIcon,
  School as SchoolIcon,
} from "@mui/icons-material";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useTranslation } from "react-i18next";

// The online app for every school asks which school first (NEXT_PUBLIC_MULTI_SCHOOL=1)
const MULTI_SCHOOL = process.env.NEXT_PUBLIC_MULTI_SCHOOL === "1";

export default function LoginPage() {
  const router = useRouter();
  const { t } = useTranslation("common");
  const [school, setSchool] = useState("");
  // The school code typed last time on this computer
  React.useEffect(() => {
    if (MULTI_SCHOOL) setSchool(localStorage.getItem("campusly.schoolCode") ?? "");
  }, []);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  // Paused from the Campusly super admin portal (see components/layout/PauseWatch.tsx)
  const [paused, setPaused] = useState(false);
  React.useEffect(() => {
    if (new URLSearchParams(window.location.search).get("paused")) setPaused(true);
    fetch("/api/license/paused", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d?.paused && setPaused(true))
      .catch(() => undefined);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const result = await signIn("credentials", {
        email,
        password,
        ...(MULTI_SCHOOL ? { school: school.trim().toUpperCase() } : {}),
        redirect: false,
      });

      if (result?.error) {
        setError(
          MULTI_SCHOOL && /school/i.test(result.error) && result.error !== "CredentialsSignin"
            ? result.error
            : MULTI_SCHOOL
              ? "Check the school code, username and password"
              : "Invalid email/username or password"
        );
      } else {
        if (MULTI_SCHOOL) localStorage.setItem("campusly.schoolCode", school.trim().toUpperCase());
        router.push("/dashboard");
      }
    } catch (err) {
      setError("An error occurred. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box
      sx={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background:
          "linear-gradient(135deg, #1565c0 0%, #0d47a1 50%, #1a237e 100%)",
        padding: 2,
      }}
    >
      <Paper
        elevation={24}
        sx={{
          width: "100%",
          maxWidth: 440,
          p: 4,
          borderRadius: 4,
          position: "relative",
          overflow: "hidden",
        }}
      >
        {/* Background decoration */}
        <Box
          sx={{
            position: "absolute",
            top: -50,
            right: -50,
            width: 150,
            height: 150,
            borderRadius: "50%",
            background: "linear-gradient(135deg, #1565c0 0%, #42a5f5 100%)",
            opacity: 0.1,
          }}
        />
        <Box
          sx={{
            position: "absolute",
            bottom: -30,
            left: -30,
            width: 100,
            height: 100,
            borderRadius: "50%",
            background: "linear-gradient(135deg, #2e7d32 0%, #66bb6a 100%)",
            opacity: 0.1,
          }}
        />

        {/* Logo & Title: Campusly in the online app for every school */}
        {MULTI_SCHOOL ? (
          <Box sx={{ textAlign: "center", mb: 4, position: "relative" }}>
            <Box component="img" src="/campusly-logo.png" alt="Campusly" sx={{ width: 88, height: 88, mx: "auto", mb: 2, display: "block", filter: "drop-shadow(0 10px 24px rgba(21,101,192,0.35))" }} />
            <Typography variant="h4" fontWeight={800} sx={{ letterSpacing: "-0.5px", color: "#0b1f47" }}>
              Campusly
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
              Sign in to your school
            </Typography>
          </Box>
        ) : (
        <Box sx={{ textAlign: "center", mb: 4, position: "relative" }}>
          <Box
            component="img"
            src="/api/school-logo?round=1"
            alt="Al-Huda Public School and College Meithakheil"
            sx={{
              width: 120,
              height: 120,
              mx: "auto",
              mb: 2,
              borderRadius: "50%",
              objectFit: "contain",
              backgroundColor: "transparent",
              display: "block",
            }}
          />
          <Typography
            variant="h5"
            fontWeight={700}
            sx={{
              background: "linear-gradient(90deg, #1565c0 0%, #1976d2 100%)",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
              textAlign: "center",
            }}
          >
            Al-Huda Public School and College Meithakheil
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            {t("auth.loginSubtitle")}
          </Typography>
        </Box>
        )}

        {/* Error Alert */}
        {paused && (
          <Alert severity="warning" sx={{ mb: 3, borderRadius: 2 }}>
            Your school&apos;s Campusly account is paused, so everyone has been signed out. Please contact your school office.
          </Alert>
        )}
        {error && (
          <Alert severity="error" sx={{ mb: 3, borderRadius: 2 }}>
            {error}
          </Alert>
        )}

        {/* Login Form */}
        <form onSubmit={handleSubmit}>
          {MULTI_SCHOOL && (
            <TextField
              fullWidth
              label="School code"
              placeholder="e.g. AHPS"
              value={school}
              onChange={(e) => setSchool(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ""))}
              margin="normal"
              required
              autoComplete="organization"
              helperText="The code your school received from Campusly"
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <SchoolIcon sx={{ color: "text.secondary" }} />
                  </InputAdornment>
                ),
              }}
              sx={{ "& .MuiOutlinedInput-root": { borderRadius: 2 } }}
            />
          )}
          <TextField
            fullWidth
            label={`${t("auth.email")} / ${t("auth.username")}`}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            margin="normal"
            required
            autoComplete="email"
            autoFocus
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <EmailIcon sx={{ color: "text.secondary" }} />
                </InputAdornment>
              ),
            }}
            sx={{
              "& .MuiOutlinedInput-root": {
                borderRadius: 2,
              },
            }}
          />

          <TextField
            fullWidth
            label={t("auth.password")}
            type={showPassword ? "text" : "password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            margin="normal"
            required
            autoComplete="current-password"
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <LockIcon sx={{ color: "text.secondary" }} />
                </InputAdornment>
              ),
              endAdornment: (
                <InputAdornment position="end">
                  <IconButton
                    onClick={() => setShowPassword(!showPassword)}
                    edge="end"
                  >
                    {showPassword ? <VisibilityOff /> : <Visibility />}
                  </IconButton>
                </InputAdornment>
              ),
            }}
            sx={{
              "& .MuiOutlinedInput-root": {
                borderRadius: 2,
              },
            }}
          />

          <Button
            type="submit"
            fullWidth
            variant="contained"
            size="large"
            disabled={loading}
            sx={{
              mt: 3,
              mb: 2,
              py: 1.5,
              borderRadius: 2,
              background: "linear-gradient(90deg, #1565c0 0%, #1976d2 100%)",
              boxShadow: "0 4px 14px rgba(21, 101, 192, 0.35)",
              "&:hover": {
                background: "linear-gradient(90deg, #0d47a1 0%, #1565c0 100%)",
                boxShadow: "0 6px 20px rgba(21, 101, 192, 0.45)",
              },
            }}
          >
            {loading ? (
              <CircularProgress size={24} sx={{ color: "#fff" }} />
            ) : (
              t("auth.login")
            )}
          </Button>
        </form>

        {/* Demo credentials */}
        <Box
          sx={{
            display: MULTI_SCHOOL ? "none" : undefined,
            mt: 3,
            p: 2,
            bgcolor: "#f5f7fa",
            borderRadius: 2,
            border: "1px dashed #e0e0e0",
          }}
        >
          <Typography
            variant="caption"
            color="text.secondary"
            display="block"
            sx={{ mb: 1 }}
          >
            Demo Credentials:
          </Typography>
          <Typography variant="body2" sx={{ fontFamily: "monospace" }}>
            Email: admin@alhudapublicschool.edu.pk
          </Typography>
          <Typography variant="body2" sx={{ fontFamily: "monospace" }}>
            Password: admin123
          </Typography>
        </Box>
      </Paper>
    </Box>
  );
}
