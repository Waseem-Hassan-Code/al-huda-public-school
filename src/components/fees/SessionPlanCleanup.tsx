"use client";

// Shown to admins on Fee Vouchers when the automatic monthly generation had
// made vouchers for students on the per-session plan. One click cancels them.

import { useEffect, useState } from "react";
import { Alert, Button, CircularProgress } from "@mui/material";
import { toast } from "sonner";

export default function SessionPlanCleanup({ onDone }: { onDone?: () => void }) {
  const [info, setInfo] = useState<{ cancellable: number; amount: number; partlyPaid: number } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch("/api/admin/session-plan-cleanup")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setInfo(d))
      .catch(() => undefined);
  }, []);

  if (!info || (info.cancellable === 0 && info.partlyPaid === 0)) return null;

  const fix = async () => {
    setBusy(true);
    try {
      const res = await fetch("/api/admin/session-plan-cleanup", { method: "POST" });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Failed");
      toast.success(`${d.cancelled} voucher(s) cancelled`);
      setInfo(null);
      onDone?.();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Alert
      severity="warning"
      sx={{ mb: 2, borderRadius: 2 }}
      action={
        info.cancellable > 0 ? (
          <Button color="inherit" size="small" onClick={fix} disabled={busy} startIcon={busy ? <CircularProgress size={14} color="inherit" /> : undefined}>
            Cancel them
          </Button>
        ) : undefined
      }
    >
      {info.cancellable > 0 && (
        <>
          <strong>{info.cancellable} monthly voucher(s)</strong> (Rs. {Math.round(info.amount).toLocaleString()}) were made by mistake for
          students on the session fee plan.{" "}
        </>
      )}
      {info.partlyPaid > 0 && `${info.partlyPaid} more already have a payment, so check those by hand. `}
      This no longer happens.
    </Alert>
  );
}
