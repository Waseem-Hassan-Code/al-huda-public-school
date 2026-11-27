"use client";

// Change a student's fee plan: monthly tuition, or one agreed fee for the whole
// session. Optionally creates this session's fee voucher right away.

import { useEffect, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Radio,
  RadioGroup,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from "@mui/material";
import { toast } from "sonner";
import { MONTH_NAMES, rs, round2 } from "@/lib/fee-utils";

interface MonthlyTuition {
  vouchers: { id: string; voucherNo: string; month: number; year: number; unpaidTuition: number; paidTuition: number }[];
  unpaidTuition: number;
  paidTuition: number;
}

export interface FeePlanStudent {
  id: string;
  feePlan?: string;
  monthlyFee: number;
  sessionFee?: number;
  /** This session's fee voucher already exists */
  hasSessionVoucher: boolean;
  sessionName?: string;
}

export default function FeePlanDialog({
  open,
  student,
  onClose,
  onSaved,
}: {
  open: boolean;
  student: FeePlanStudent;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [plan, setPlan] = useState<"MONTHLY" | "SESSION">("MONTHLY");
  const [monthlyFee, setMonthlyFee] = useState("0");
  const [sessionFee, setSessionFee] = useState("0");
  const [createVoucher, setCreateVoucher] = useState(true);
  const [saving, setSaving] = useState(false);
  // Monthly tuition already charged this session, and what to do with it
  const [monthly, setMonthly] = useState<MonthlyTuition | null>(null);
  const [monthlyChoice, setMonthlyChoice] = useState<"" | "keep" | "drop">("");
  const [creditPaid, setCreditPaid] = useState(true);

  useEffect(() => {
    if (!open) return;
    setPlan(student.feePlan === "SESSION" ? "SESSION" : "MONTHLY");
    setMonthlyFee(String(student.monthlyFee ?? 0));
    setSessionFee(String(student.sessionFee ?? 0));
    setCreateVoucher(!student.hasSessionVoucher);
    setMonthly(null);
    setMonthlyChoice("");
    setCreditPaid(true);
    fetch(`/api/students/${student.id}/plan-switch`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setMonthly(d?.monthly ?? null))
      .catch(() => setMonthly(null));
  }, [open, student]);

  const sessionAmount = parseFloat(sessionFee) || 0;
  const willCreateVoucher = plan === "SESSION" && createVoucher && !student.hasSessionVoucher && sessionAmount > 0;
  const unpaidTuition = monthly?.unpaidTuition ?? 0;
  const paidTuition = monthly?.paidTuition ?? 0;
  // Ask only when the session fee would overlap monthly tuition already charged
  const needsChoice =
    plan === "SESSION" &&
    (student.feePlan !== "SESSION" || willCreateVoucher) &&
    !!monthly &&
    (unpaidTuition > 0 || (willCreateVoucher && paidTuition > 0));
  const credit = monthlyChoice === "drop" && creditPaid && willCreateVoucher ? Math.min(paidTuition, sessionAmount) : 0;
  const sessionTotal =
    monthlyChoice === "keep"
      ? round2(unpaidTuition + (willCreateVoucher ? sessionAmount : 0))
      : round2((willCreateVoucher ? sessionAmount : 0) - credit);
  const monthsText = (monthly?.vouchers ?? [])
    .map((v) => `${MONTH_NAMES[v.month - 1].slice(0, 3)} ${v.year}`)
    .join(", ");

  const save = async () => {
    setSaving(true);
    try {
      const res = await fetch(`/api/students/${student.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ feePlan: plan, monthlyFee, sessionFee }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.details || d.error || "Failed to save fee plan");

      const dropMonthly = needsChoice && monthlyChoice === "drop";
      if (willCreateVoucher || dropMonthly) {
        const r = await fetch(`/api/students/${student.id}/plan-switch`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            monthlyTuition: dropMonthly ? "drop" : "keep",
            creditPaid: dropMonthly && creditPaid,
            createVoucher: willCreateVoucher,
          }),
        });
        const v = await r.json();
        if (!r.ok) throw new Error(v.error || "Fee plan saved, but the session fee could not be set up");
        const parts = ["Fee plan saved"];
        if (v.voucher?.status === "created") parts.push("session fee voucher created");
        if (v.dropped > 0) parts.push(`${rs(v.dropped)} monthly tuition dropped`);
        if (v.credited > 0) parts.push(`${rs(v.credited)} already paid credited`);
        toast.success(parts.join(", "));
      } else {
        toast.success("Fee plan saved");
      }
      onSaved();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onClose={() => !saving && onClose()} maxWidth="xs" fullWidth>
      <DialogTitle>Fee plan</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2}>
          <ToggleButtonGroup exclusive fullWidth size="small" color="primary" value={plan} onChange={(_, v) => v && setPlan(v)}>
            <ToggleButton value="MONTHLY">Monthly</ToggleButton>
            <ToggleButton value="SESSION">Per session</ToggleButton>
          </ToggleButtonGroup>

          {plan === "MONTHLY" ? (
            <>
              <Typography variant="body2" color="text.secondary">
                A monthly tuition voucher is generated every month.
              </Typography>
              <TextField
                label="Monthly tuition fee (Rs.)"
                type="number"
                value={monthlyFee}
                onChange={(e) => setMonthlyFee(e.target.value)}
                inputProps={{ min: 0 }}
                size="small"
              />
              {student.hasSessionVoucher && (
                <Alert severity="info">
                  This session&apos;s session fee voucher stays as it is. Cancel it from Fee Vouchers if it shouldn&apos;t be
                  charged.
                </Alert>
              )}
            </>
          ) : (
            <>
              <Typography variant="body2" color="text.secondary">
                One agreed fee for the whole session. No monthly tuition vouchers. It&apos;s payable from the start of the
                session and due by its end; parents can pay in advance, in parts, or at the end, and any balance carries to
                the next session as arrears. Other recurring fees (e.g. transport) still bill monthly.
              </Typography>
              <TextField
                label="Session fee (Rs.)"
                type="number"
                value={sessionFee}
                onChange={(e) => setSessionFee(e.target.value)}
                inputProps={{ min: 0 }}
                size="small"
                autoFocus
              />
              {needsChoice && (
                <Box sx={{ p: 1.5, border: 1, borderColor: "warning.light", borderRadius: 2 }}>
                  <Typography variant="body2" fontWeight={700} gutterBottom>
                    Monthly fee already charged this session
                  </Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                    {monthsText}: {rs(unpaidTuition)} tuition unpaid
                    {paidTuition > 0 ? `, ${rs(paidTuition)} already paid` : ""}. What should happen to it?
                  </Typography>
                  <RadioGroup value={monthlyChoice} onChange={(e) => setMonthlyChoice(e.target.value as "keep" | "drop")}>
                    <FormControlLabel
                      value="drop"
                      control={<Radio size="small" />}
                      label={
                        <Typography variant="body2">
                          <strong>Drop it</strong>: the session fee replaces the monthly fee
                          {unpaidTuition > 0 ? ` (${rs(unpaidTuition)} unpaid tuition is written off)` : ""}
                        </Typography>
                      }
                    />
                    <FormControlLabel
                      value="keep"
                      control={<Radio size="small" />}
                      label={
                        <Typography variant="body2">
                          <strong>Add it up</strong>: keep the monthly fee and add the session fee on top
                        </Typography>
                      }
                    />
                  </RadioGroup>
                  {monthlyChoice === "drop" && willCreateVoucher && paidTuition > 0 && (
                    <FormControlLabel
                      sx={{ ml: 3 }}
                      control={<Checkbox size="small" checked={creditPaid} onChange={(e) => setCreditPaid(e.target.checked)} />}
                      label={
                        <Typography variant="body2">
                          Subtract the {rs(paidTuition)} already paid from the session fee
                        </Typography>
                      }
                    />
                  )}
                  {monthlyChoice && (
                    <Alert severity={monthlyChoice === "keep" ? "warning" : "success"} sx={{ mt: 1 }}>
                      {monthlyChoice === "keep"
                        ? `Student will owe ${rs(unpaidTuition)} monthly + ${rs(willCreateVoucher ? sessionAmount : 0)} session fee = ${rs(sessionTotal)} for this session.`
                        : `Student will owe ${rs(sessionTotal)} for this session${credit > 0 ? ` (session fee ${rs(sessionAmount)} less ${rs(credit)} already paid)` : ""}. Other charges such as transport stay as they are.`}
                    </Alert>
                  )}
                </Box>
              )}
              {student.hasSessionVoucher ? (
                <Alert severity="info">
                  The session fee voucher for {student.sessionName ?? "this session"} already exists. A new amount applies
                  from the next session (edit the voucher to change this session&apos;s amount).
                </Alert>
              ) : (
                <FormControlLabel
                  control={<Checkbox checked={createVoucher} onChange={(e) => setCreateVoucher(e.target.checked)} />}
                  label={`Create the session fee voucher for ${student.sessionName ?? "this session"} now`}
                  disabled={!(sessionAmount > 0)}
                />
              )}
            </>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={saving}>
          Cancel
        </Button>
        <Button
          variant="contained"
          onClick={save}
          disabled={saving || (needsChoice && !monthlyChoice)}
          startIcon={saving ? <CircularProgress size={16} color="inherit" /> : undefined}
        >
          Save
        </Button>
      </DialogActions>
    </Dialog>
  );
}
