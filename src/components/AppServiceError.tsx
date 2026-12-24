"use client";

// Error panel for the mobile app pages (App Access, Notices, Feed, Learning,
// Other Schools, Payments). When the Campusly service cannot be reached it
// explains calmly what happened instead of showing a technical message.

import { useState } from "react";
import { Alert, Avatar, Box, Button, CircularProgress, Collapse, Link, Paper, Typography } from "@mui/material";
import { CloudOff as OfflineIcon, LinkOff as NotSetUpIcon, Refresh as RetryIcon } from "@mui/icons-material";
import { APP_SERVICE_DOWN, APP_SERVICE_NOT_SET_UP } from "@/lib/app-service-messages";

export default function AppServiceError({ error, onRetry }: { error: string; onRetry?: () => unknown }) {
  const [busy, setBusy] = useState(false);
  const [details, setDetails] = useState(false);
  const down = error === APP_SERVICE_DOWN;
  const notSetUp = error === APP_SERVICE_NOT_SET_UP;

  const retry = async () => {
    if (!onRetry) return;
    setBusy(true);
    try {
      await onRetry();
    } finally {
      setBusy(false);
    }
  };

  // Any other problem: a tidy alert with a retry button
  if (!down && !notSetUp) {
    return (
      <Alert
        severity="error"
        sx={{ mb: 2, borderRadius: "14px", alignItems: "center" }}
        action={
          onRetry && (
            <Button color="inherit" size="small" onClick={retry} disabled={busy} startIcon={busy ? <CircularProgress size={14} color="inherit" /> : <RetryIcon />}>
              Try again
            </Button>
          )
        }
      >
        {error}
      </Alert>
    );
  }

  return (
    <Paper
      elevation={0}
      sx={{
        mb: 3,
        p: { xs: 3, md: 4 },
        borderRadius: "20px",
        border: "1px solid rgba(13,42,92,0.08)",
        boxShadow: "0 10px 34px rgba(13,42,92,0.06)",
        textAlign: "center",
        background: "linear-gradient(180deg, #ffffff 0%, #f7f9fd 100%)",
      }}
    >
      <Avatar
        sx={{
          width: 68,
          height: 68,
          mx: "auto",
          mb: 2,
          bgcolor: down ? "#fff4e5" : "#e8eefb",
          color: down ? "#c2410c" : "#1a4a9c",
          boxShadow: `0 0 0 8px ${down ? "rgba(194,65,12,0.06)" : "rgba(26,74,156,0.06)"}`,
        }}
      >
        {down ? <OfflineIcon sx={{ fontSize: 34 }} /> : <NotSetUpIcon sx={{ fontSize: 34 }} />}
      </Avatar>
      <Typography sx={{ fontSize: "1.25rem", fontWeight: 800, color: "#0d2a5c", mb: 1 }}>
        {down ? "Mobile app service is unavailable" : "Mobile app not connected yet"}
      </Typography>
      <Typography color="text.secondary" sx={{ maxWidth: 520, mx: "auto", mb: 2.5, lineHeight: 1.6 }}>
        {down
          ? "We couldn't connect to the service that powers the school's mobile app. Your data is safe and the rest of the system works as usual. Please try again in a few minutes."
          : "This page manages the school's mobile app. It becomes available once the mobile app service has been connected to this system."}
      </Typography>
      {onRetry && (
        <Button
          variant="contained"
          onClick={retry}
          disabled={busy}
          startIcon={busy ? <CircularProgress size={16} color="inherit" /> : <RetryIcon />}
          sx={{ borderRadius: "10px", fontWeight: 700, px: 3 }}
        >
          {busy ? "Checking" : "Try again"}
        </Button>
      )}
      <Box sx={{ mt: 2 }}>
        <Link component="button" type="button" underline="hover" variant="caption" color="text.secondary" onClick={() => setDetails(!details)}>
          {details ? "Hide details" : "Details for the administrator"}
        </Link>
        <Collapse in={details}>
          <Typography variant="caption" color="text.secondary" component="div" sx={{ mt: 1, maxWidth: 520, mx: "auto", lineHeight: 1.6 }}>
            {down
              ? "Check that the Campusly API is running on the server (Windows service \"CampuslyApi\") and that CAMPUSLY_API_URL in this web app's .env points to it."
              : "Add CAMPUSLY_API_URL, CAMPUSLY_SERVICE_KEY and CAMPUSLY_SCHOOL_CODE to this web app's .env, then restart the web app."}
          </Typography>
        </Collapse>
      </Box>
    </Paper>
  );
}
