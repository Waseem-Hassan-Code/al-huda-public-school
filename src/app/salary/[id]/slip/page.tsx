"use client";

// Salary slip on A4: two identical halves (employee copy and office copy) with a
// cut line, or one full copy.

import { use, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  FormControlLabel,
  MenuItem,
  Paper,
  Switch,
  TextField,
  Typography,
} from "@mui/material";
import { ArrowBack as BackIcon, Print as PrintIcon } from "@mui/icons-material";
import MainLayout from "@/components/layout/MainLayout";
import { GOLD, Letterhead, NAVY, SERIF } from "@/components/print/A4Document";
import { MONTH_NAMES, rs, round2 } from "@/lib/fee-utils";
import { amountInWords, longDate } from "@/lib/school-info";
import { PAYMENT_METHODS } from "@/lib/finance-shared";

interface Salary {
  id: string;
  teacherId: string;
  salaryNo: string;
  month: number;
  year: number;
  basicSalary: number;
  allowances: number;
  deductions: number;
  bonus: number;
  netSalary: number;
  paidAmount: number;
  balanceDue: number;
  status: string;
  paymentDate?: string | null;
  paymentMethod?: string | null;
  reference?: string | null;
  remarks?: string | null;
  createdBy?: { name: string } | null;
  teacher: {
    employeeId: string;
    firstName: string;
    lastName: string;
    fatherName?: string | null;
    cnic: string;
    phone: string;
    designation: string;
    joiningDate: string;
    bankName?: string | null;
    bankAccountNo?: string | null;
    bankBranch?: string | null;
  };
}

const STATUS_LABEL: Record<string, string> = { PAID: "PAID", PARTIAL: "PARTLY PAID", PENDING: "UNPAID", CANCELLED: "CANCELLED" };

const cell = { border: "1px solid #9aa7bd", padding: "5px 8px", fontSize: "13px" } as const;
const head = { ...cell, bgcolor: NAVY, color: "#fff", fontWeight: 700, letterSpacing: "0.5px" } as const;

function Slip({ s, copy, compact }: { s: Salary; copy?: string; compact: boolean }) {
  const t = s.teacher;
  const period = `${MONTH_NAMES[s.month - 1]} ${s.year}`;
  const gross = round2(s.basicSalary + s.allowances + (s.bonus || 0));
  const method = PAYMENT_METHODS.find((m) => m.value === s.paymentMethod)?.label ?? s.paymentMethod;
  const info: [string, string][] = [
    ["Employee", `${t.firstName} ${t.lastName}`],
    ["Employee ID", t.employeeId],
    ["Father's name", t.fatherName || "-"],
    ["Designation", t.designation],
    ["CNIC", t.cnic],
    ["Joined", longDate(t.joiningDate)],
    ["Pay period", period],
    ["Slip no.", s.salaryNo],
  ];
  const earnings: [string, number][] = [
    ["Basic salary", s.basicSalary],
    ["Allowances", s.allowances],
    ...(s.bonus ? ([["Bonus", s.bonus]] as [string, number][]) : []),
  ];
  const deductions: [string, number][] = [["Deductions", s.deductions]];
  const rowsCount = Math.max(earnings.length, deductions.length);

  return (
    <Box sx={{ fontFamily: SERIF, color: "#111", display: "flex", flexDirection: "column", height: "100%" }}>
      <Letterhead compact={compact} />
      <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", mb: compact ? "3mm" : "6mm" }}>
        <Box sx={{ fontSize: compact ? "17px" : "20px", fontWeight: 700, letterSpacing: "2px", color: NAVY }}>
          SALARY SLIP <Box component="span" sx={{ color: GOLD }}>·</Box> {period.toUpperCase()}
        </Box>
        <Box sx={{ textAlign: "right" }}>
          <Box
            sx={{
              display: "inline-block",
              px: "8px",
              py: "1px",
              border: `1.5px solid ${s.status === "PAID" ? "#1b5e20" : "#b71c1c"}`,
              color: s.status === "PAID" ? "#1b5e20" : "#b71c1c",
              fontWeight: 700,
              fontSize: "12px",
              letterSpacing: "1px",
            }}
          >
            {STATUS_LABEL[s.status] ?? s.status}
          </Box>
          {copy && <Box sx={{ fontSize: "11px", color: "#555", mt: "2px" }}>{copy}</Box>}
        </Box>
      </Box>

      {/* Employee details */}
      <Box component="table" sx={{ width: "100%", borderCollapse: "collapse", mb: compact ? "3mm" : "5mm" }}>
        <tbody>
          {Array.from({ length: info.length / 2 }, (_, i) => (
            <tr key={i}>
              {[info[i * 2], info[i * 2 + 1]].map(([k, v]) => (
                <Box component="td" key={k} sx={{ ...cell, width: "25%" }} colSpan={1}>
                  <Box component="span" sx={{ color: "#555" }}>{k}</Box>
                  <Box sx={{ fontWeight: 700 }}>{v}</Box>
                </Box>
              ))}
            </tr>
          ))}
        </tbody>
      </Box>

      {/* Earnings | Deductions */}
      <Box component="table" sx={{ width: "100%", borderCollapse: "collapse", mb: compact ? "3mm" : "5mm" }}>
        <thead>
          <tr>
            <Box component="th" sx={{ ...head, textAlign: "left" }}>Earnings</Box>
            <Box component="th" sx={{ ...head, textAlign: "right", width: "20%" }}>Amount</Box>
            <Box component="th" sx={{ ...head, textAlign: "left" }}>Deductions</Box>
            <Box component="th" sx={{ ...head, textAlign: "right", width: "20%" }}>Amount</Box>
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: rowsCount }, (_, i) => (
            <tr key={i}>
              <Box component="td" sx={cell}>{earnings[i]?.[0] ?? ""}</Box>
              <Box component="td" sx={{ ...cell, textAlign: "right" }}>{earnings[i] ? rs(earnings[i][1]) : ""}</Box>
              <Box component="td" sx={cell}>{deductions[i]?.[0] ?? ""}</Box>
              <Box component="td" sx={{ ...cell, textAlign: "right" }}>{deductions[i] ? rs(deductions[i][1]) : ""}</Box>
            </tr>
          ))}
          <tr>
            <Box component="td" sx={{ ...cell, fontWeight: 700, bgcolor: "#eef2f8" }}>Gross earnings</Box>
            <Box component="td" sx={{ ...cell, fontWeight: 700, textAlign: "right", bgcolor: "#eef2f8" }}>{rs(gross)}</Box>
            <Box component="td" sx={{ ...cell, fontWeight: 700, bgcolor: "#eef2f8" }}>Total deductions</Box>
            <Box component="td" sx={{ ...cell, fontWeight: 700, textAlign: "right", bgcolor: "#eef2f8" }}>{rs(s.deductions)}</Box>
          </tr>
        </tbody>
      </Box>

      {/* Net pay */}
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          border: `2px solid ${NAVY}`,
          px: "10px",
          py: compact ? "5px" : "8px",
          mb: "2mm",
        }}
      >
        <Box>
          <Box sx={{ fontSize: "12px", color: "#555", letterSpacing: "1px" }}>NET SALARY</Box>
          <Box sx={{ fontSize: "12.5px", fontStyle: "italic" }}>{amountInWords(s.netSalary)}</Box>
        </Box>
        <Box sx={{ fontSize: compact ? "21px" : "24px", fontWeight: 700, color: NAVY, whiteSpace: "nowrap" }}>{rs(s.netSalary)}</Box>
      </Box>

      {/* Payment */}
      <Box sx={{ fontSize: "12.5px", lineHeight: 1.6, mb: "2mm" }}>
        <strong>Paid:</strong> {rs(s.paidAmount)}
        {s.balanceDue > 0 ? (
          <>
            {"  ·  "}
            <strong>Balance:</strong> {rs(s.balanceDue)}
          </>
        ) : null}
        {s.paymentDate ? (
          <>
            {"  ·  "}
            <strong>Paid on:</strong> {longDate(s.paymentDate)}
          </>
        ) : null}
        {method ? (
          <>
            {"  ·  "}
            <strong>Method:</strong> {method}
            {s.reference ? ` (${s.reference})` : ""}
          </>
        ) : null}
        {t.bankName || t.bankAccountNo ? (
          <Box>
            <strong>Bank:</strong> {[t.bankName, t.bankBranch, t.bankAccountNo].filter(Boolean).join(", ")}
          </Box>
        ) : null}
        {s.remarks ? (
          <Box>
            <strong>Remarks:</strong> {s.remarks}
          </Box>
        ) : null}
      </Box>

      <Box sx={{ flex: 1 }} />

      {/* Signatures */}
      <Box sx={{ display: "flex", justifyContent: "space-between", gap: "8mm", mt: compact ? "8mm" : "16mm" }}>
        {["Prepared by (Accounts)", "Principal", "Employee's signature"].map((l) => (
          <Box key={l} sx={{ flex: 1, textAlign: "center", borderTop: "1.2px solid #111", pt: "1.5mm", fontSize: "12px" }}>
            {l}
          </Box>
        ))}
      </Box>
      <Box sx={{ mt: "2.5mm", fontSize: "10px", color: "#666", textAlign: "center" }}>
        Computer generated slip{s.createdBy?.name ? `, prepared by ${s.createdBy.name}` : ""} · Printed {longDate(new Date())}
      </Box>
    </Box>
  );
}

export default function SalarySlipPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const [salary, setSalary] = useState<Salary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [twoCopies, setTwoCopies] = useState(true);
  // Other months on record for this teacher (to switch the slip's month)
  const [months, setMonths] = useState<{ id: string; month: number; year: number; status: string }[]>([]);

  useEffect(() => {
    (async () => {
      try {
        setSalary(null);
        const res = await fetch(`/api/salaries/${id}`);
        const d = await res.json();
        if (!res.ok) throw new Error(d.error || "Salary record not found");
        setSalary(d);
        const list = await fetch(`/api/salaries?teacherId=${d.teacherId}&limit=120`).then((r) => (r.ok ? r.json() : null));
        setMonths(list?.data ?? []);
      } catch (e) {
        setError((e as Error).message);
      }
    })();
  }, [id]);

  return (
    <MainLayout>
      <Box sx={{ p: 3 }}>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 2, flexWrap: "wrap" }}>
          <Button startIcon={<BackIcon />} onClick={() => router.back()}>
            Back
          </Button>
          <Typography variant="h5" fontWeight={700} sx={{ flex: 1 }}>
            Salary Slip
          </Typography>
          {salary && (
            <TextField
              select
              size="small"
              label="Pay period"
              value={salary.id}
              onChange={(e) => router.replace(`/salary/${e.target.value}/slip`)}
              sx={{ minWidth: 200 }}
            >
              {(months.length ? months : [salary]).map((m) => (
                <MenuItem key={m.id} value={m.id}>
                  {MONTH_NAMES[m.month - 1]} {m.year}
                  {m.status !== "PAID" ? ` (${STATUS_LABEL[m.status]?.toLowerCase() ?? m.status})` : ""}
                </MenuItem>
              ))}
            </TextField>
          )}
          <FormControlLabel
            control={<Switch checked={twoCopies} onChange={(e) => setTwoCopies(e.target.checked)} />}
            label="Two copies on one page (employee + office)"
          />
          <Button variant="contained" startIcon={<PrintIcon />} onClick={() => window.print()} disabled={!salary}>
            Print slip
          </Button>
        </Box>
        <Typography variant="caption" color="text.secondary" sx={{ display: "block", mb: 2 }}>
          Pick any month this teacher has a salary record for. Print on A4. In the print dialog choose your A4 printer and set Margins to None.
        </Typography>

        {error && <Alert severity="error">{error}</Alert>}
        {!salary && !error && (
          <Box sx={{ display: "flex", justifyContent: "center", py: 8 }}>
            <CircularProgress />
          </Box>
        )}

        {salary && (
          <Box sx={{ overflowX: "auto", pb: 2 }}>
            <Paper elevation={4} sx={{ width: "210mm", mx: "auto" }}>
              <Box
                id="a4-document-print"
                className="print-target"
                sx={{ width: "210mm", height: "296mm", boxSizing: "border-box", bgcolor: "#fff", p: "8mm 12mm", overflow: "hidden" }}
              >
                {twoCopies ? (
                  <Box sx={{ display: "flex", flexDirection: "column", height: "100%" }}>
                    <Box sx={{ flex: 1, pb: "4mm" }}>
                      <Slip s={salary} copy="Employee copy" compact />
                    </Box>
                    <Box
                      sx={{
                        borderTop: "1.5px dashed #777",
                        position: "relative",
                        my: "2mm",
                        "&::after": {
                          content: '"✂  cut here"',
                          position: "absolute",
                          left: "50%",
                          top: "-8px",
                          transform: "translateX(-50%)",
                          bgcolor: "#fff",
                          px: "6px",
                          fontSize: "10px",
                          color: "#777",
                        },
                      }}
                    />
                    <Box sx={{ flex: 1, pt: "4mm" }}>
                      <Slip s={salary} copy="Office copy" compact />
                    </Box>
                  </Box>
                ) : (
                  <Box sx={{ height: "100%", border: `1.5px solid ${NAVY}`, p: "8mm" }}>
                    <Slip s={salary} compact={false} />
                  </Box>
                )}
              </Box>
            </Paper>
          </Box>
        )}
      </Box>
    </MainLayout>
  );
}
