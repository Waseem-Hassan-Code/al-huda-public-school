"use client";

// App Payments: fees parents paid with JazzCash in the Campusly app. Paid ones are
// already in the student's ledger (method JazzCash); any that could not be added
// by themselves are marked so the office can add them by hand.

import { useCallback, useEffect, useState } from "react";
import { Alert, Avatar, Box, Chip, CircularProgress, Paper, Table, TableBody, TableCell, TableHead, TableRow, Typography } from "@mui/material";
import { Payments as PaymentsIcon } from "@mui/icons-material";
import MainLayout from "@/components/layout/MainLayout";
import AppServiceError from "@/components/AppServiceError";

interface Row {
  id: string;
  amount: number;
  status: "PENDING" | "PAID" | "FAILED" | "EXPIRED";
  message: string | null;
  receiptNo: string | null;
  createdAt: string;
  paidAt: string | null;
  txnRef: string;
  providerRef: string | null;
  environment: string;
  postError: string | null;
  student: { name: string; registrationNo: string } | null;
}

const STATUS: Record<string, { label: string; color: string; bg: string }> = {
  PAID: { label: "Paid", color: "#15803d", bg: "#dcfce7" },
  PENDING: { label: "Waiting (shop voucher)", color: "#b45309", bg: "#fef3c7" },
  FAILED: { label: "Not completed", color: "#64748b", bg: "#f1f5f9" },
  EXPIRED: { label: "Not completed", color: "#64748b", bg: "#f1f5f9" },
};
const when = (d: string) => new Date(d).toLocaleString("en-PK", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
const rs = (n: number) => `Rs ${n.toLocaleString("en-PK")}`;

export default function AppPaymentsPage() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    const res = await fetch("/api/app-payments");
    const d = await res.json();
    if (!res.ok) return setError(d.error || "Could not load");
    setRows(d);
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const paid = (rows ?? []).filter((r) => r.status === "PAID" && r.environment === "LIVE");
  const problems = (rows ?? []).filter((r) => r.postError);

  return (
    <MainLayout>
      <Box sx={{ p: { xs: 2, md: 3 } }}>
        <Paper elevation={0} sx={{ p: { xs: 2.5, md: 3 }, mb: 3, borderRadius: "22px", color: "white", background: "linear-gradient(120deg, var(--hero-from) 0%, var(--hero-mid) 55%, var(--hero-to) 100%)" }}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 2, flexWrap: "wrap" }}>
            <Avatar sx={{ width: 52, height: 52, bgcolor: "rgba(255,255,255,0.15)" }}>
              <PaymentsIcon />
            </Avatar>
            <Box sx={{ flex: 1, minWidth: 220 }}>
              <Typography sx={{ fontSize: "1.6rem", fontWeight: 800 }}>App Payments</Typography>
              <Typography sx={{ opacity: 0.85, fontSize: 14 }}>Fees paid with JazzCash in the Campusly app. Paid ones are already in each student&apos;s ledger.</Typography>
            </Box>
            <Box sx={{ px: 1.75, py: 1, borderRadius: "14px", bgcolor: "rgba(255,255,255,0.12)", border: "1px solid rgba(255,255,255,0.2)" }}>
              <Typography sx={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.8px", opacity: 0.8 }}>RECEIVED</Typography>
              <Typography sx={{ fontSize: 22, fontWeight: 800 }}>{rs(paid.reduce((n, r) => n + r.amount, 0))}</Typography>
            </Box>
          </Box>
        </Paper>
        {error && <AppServiceError error={error} onRetry={load} />}
        {problems.length > 0 && (
          <Alert severity="warning" sx={{ mb: 2, borderRadius: "14px" }}>
            {problems.length} payment(s) reached the school&apos;s JazzCash account but could not be added to the ledger by themselves. Add them by hand in Fees
            (method JazzCash), or refund them.
          </Alert>
        )}
        {!rows && !error && (
          <Box sx={{ display: "flex", justifyContent: "center", py: 6 }}>
            <CircularProgress />
          </Box>
        )}
        {rows && (
          <Paper elevation={0} sx={{ borderRadius: "18px", border: "1px solid rgba(13,42,92,0.08)", overflow: "hidden" }}>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Date</TableCell>
                  <TableCell>Student</TableCell>
                  <TableCell align="right">Amount</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell>Receipt</TableCell>
                  <TableCell>JazzCash ref</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {rows.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={6}>
                      <Typography color="text.secondary">No online payments yet.</Typography>
                    </TableCell>
                  </TableRow>
                )}
                {rows.map((r) => {
                  const st = STATUS[r.status] ?? STATUS.FAILED;
                  return (
                    <TableRow key={r.id}>
                      <TableCell>{when(r.paidAt ?? r.createdAt)}</TableCell>
                      <TableCell>
                        {r.student?.name ?? "-"}
                        <Typography variant="caption" color="text.secondary" component="div">
                          {r.student?.registrationNo}
                        </Typography>
                      </TableCell>
                      <TableCell align="right">{rs(r.amount)}</TableCell>
                      <TableCell>
                        <Chip size="small" label={st.label} sx={{ fontWeight: 800, bgcolor: st.bg, color: st.color }} />
                        {r.environment !== "LIVE" && <Chip size="small" label="Test" sx={{ ml: 0.5 }} />}
                        {r.postError && (
                          <Typography variant="caption" color="error" component="div">
                            Not in ledger: {r.postError}
                          </Typography>
                        )}
                      </TableCell>
                      <TableCell>{r.receiptNo ?? "-"}</TableCell>
                      <TableCell>
                        <Typography variant="caption">{r.providerRef ?? r.txnRef}</Typography>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </Paper>
        )}
      </Box>
    </MainLayout>
  );
}
