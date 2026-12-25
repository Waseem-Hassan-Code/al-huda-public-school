"use client";

// Bulk student import: download the Excel template, upload the filled sheet,
// review every row, then add them all (in small batches, with progress).

import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Alert,
  Avatar,
  Box,
  Button,
  Checkbox,
  Chip,
  CircularProgress,
  FormControlLabel,
  LinearProgress,
  MenuItem,
  Paper,
  Stack,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tabs,
  TextField,
  Typography,
  alpha,
} from "@mui/material";
import {
  ArrowBack as BackIcon,
  CloudUpload as UploadIcon,
  Download as DownloadIcon,
  TableView as SheetIcon,
  CheckCircle as OkIcon,
  WarningAmber as WarnIcon,
  Block as SkipIcon,
  ErrorOutline as ErrorIcon,
  Groups as GroupsIcon,
  Replay as ReplayIcon,
} from "@mui/icons-material";
import { toast } from "sonner";
import MainLayout from "@/components/layout/MainLayout";
import { useAcademicSession } from "@/components/providers/AcademicSessionProvider";
import { usePermissions } from "@/hooks/usePermissions";
import { Permission } from "@/lib/permissions";
import type { CheckedRow, ImportResult } from "@/lib/student-import";

const BATCH = 25;

const STATUS = {
  ok: { label: "Ready", color: "#2e7d32", icon: <OkIcon fontSize="small" /> },
  warning: { label: "Ready, check notes", color: "#ef6c00", icon: <WarnIcon fontSize="small" /> },
  skip: { label: "Will be skipped", color: "#757575", icon: <SkipIcon fontSize="small" /> },
  error: { label: "Can't import", color: "#c62828", icon: <ErrorIcon fontSize="small" /> },
} as const;

const rs = (v: string) => {
  const n = parseFloat((v || "").replace(/[^\d.-]/g, ""));
  return n > 0 ? `Rs. ${Math.round(n).toLocaleString()}` : "-";
};

export default function StudentImportPage() {
  const router = useRouter();
  const { can } = usePermissions();
  const { sessions, currentSession } = useAcademicSession();
  const fileInput = useRef<HTMLInputElement>(null);

  const [fileName, setFileName] = useState("");
  const [checking, setChecking] = useState(false);
  const [rows, setRows] = useState<CheckedRow[] | null>(null);
  const [unknownColumns, setUnknownColumns] = useState<string[]>([]);
  const [filter, setFilter] = useState<"all" | CheckedRow["status"]>("all");
  const [sessionId, setSessionId] = useState("");
  const [createVouchers, setCreateVouchers] = useState(true);
  const [importing, setImporting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [results, setResults] = useState<ImportResult[] | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const activeSessionId = sessionId || currentSession?.id || "";
  const importable = useMemo(() => (rows ?? []).filter((r) => r.status === "ok" || r.status === "warning"), [rows]);
  const counts = useMemo(() => {
    const c = { ok: 0, warning: 0, skip: 0, error: 0 };
    for (const r of rows ?? []) c[r.status]++;
    return c;
  }, [rows]);
  const shown = (rows ?? []).filter((r) => filter === "all" || r.status === filter);

  const downloadTemplate = async () => {
    setDownloading(true);
    try {
      const res = await fetch("/api/students/import/template");
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || "Could not create the template");
      const blob = await res.blob();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "student-import-template.xlsx";
      a.click();
      URL.revokeObjectURL(a.href);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setDownloading(false);
    }
  };

  const check = async (file: File) => {
    setFileName(file.name);
    setRows(null);
    setResults(null);
    setChecking(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/students/import/check", { method: "POST", body: form });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Could not read the file");
      setRows(d.rows);
      setUnknownColumns(d.unknownColumns ?? []);
      setFilter("all");
    } catch (e) {
      toast.error((e as Error).message);
      setFileName("");
    } finally {
      setChecking(false);
    }
  };

  const runImport = async () => {
    if (importable.length === 0) return;
    setImporting(true);
    setProgress(0);
    const all: ImportResult[] = [];
    try {
      for (let i = 0; i < importable.length; i += BATCH) {
        const batch = importable.slice(i, i + BATCH);
        const res = await fetch("/api/students/import", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ rows: batch, academicYearId: activeSessionId || undefined, createVouchers }),
        });
        const d = await res.json();
        if (!res.ok) throw new Error(d.error || "Import failed");
        all.push(...d.results);
        setProgress(Math.min(100, Math.round(((i + batch.length) / importable.length) * 100)));
      }
      const created = all.filter((r) => r.status === "created").length;
      toast.success(`${created} student${created === 1 ? "" : "s"} added`);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      // Rows not sent (after an error) are listed as not imported
      const done = new Set(all.map((r) => r.line));
      for (const r of importable) if (!done.has(r.line)) all.push({ line: r.line, status: "failed", message: "Not imported (stopped)", name: r.name });
      for (const r of rows ?? []) {
        if (r.status === "skip" || r.status === "error") all.push({ line: r.line, status: "skipped", message: r.messages[0] ?? "Skipped", name: r.name });
      }
      setResults(all.sort((a, b) => a.line - b.line));
      setImporting(false);
    }
  };

  const downloadResults = () => {
    if (!results) return;
    const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const lines = [["Row", "Student", "Result", "Registration No", "Note"].map(esc).join(",")];
    for (const r of results) lines.push([r.line, r.name, r.status, r.registrationNo, r.message].map(esc).join(","));
    const blob = new Blob(["﻿" + lines.join("\n")], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "student-import-results.csv";
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const reset = () => {
    setRows(null);
    setResults(null);
    setFileName("");
    if (fileInput.current) fileInput.current.value = "";
  };

  if (!can(Permission.CREATE_STUDENT)) {
    return (
      <MainLayout>
        <Box sx={{ p: 3 }}>
          <Alert severity="warning">You don&apos;t have permission to add students.</Alert>
        </Box>
      </MainLayout>
    );
  }

  const created = results?.filter((r) => r.status === "created") ?? [];
  const notCreated = results?.filter((r) => r.status !== "created") ?? [];

  return (
    <MainLayout>
      <Box sx={{ p: { xs: 2, md: 3 } }}>
        <Button startIcon={<BackIcon />} onClick={() => router.push("/students")} sx={{ mb: 1.5 }}>
          Students
        </Button>

        {/* Header */}
        <Paper
          elevation={0}
          sx={{
            p: { xs: 2.5, md: 3 },
            mb: 3,
            borderRadius: 3,
            color: "white",
            background: "linear-gradient(120deg, var(--hero-from) 0%, var(--hero-mid) 60%, var(--hero-to) 100%)",
            display: "flex",
            alignItems: "center",
            gap: 2,
            flexWrap: "wrap",
          }}
        >
          <Avatar sx={{ width: 52, height: 52, bgcolor: "rgba(255,255,255,0.15)" }}>
            <SheetIcon />
          </Avatar>
          <Box sx={{ flex: 1, minWidth: 220 }}>
            <Typography variant="h4" fontWeight={800}>
              Bulk Import Students
            </Typography>
            <Typography sx={{ opacity: 0.85 }}>
              Add many students at once from an Excel sheet. Every column is optional.
            </Typography>
          </Box>
          <Button
            variant="contained"
            startIcon={downloading ? <CircularProgress size={16} /> : <DownloadIcon />}
            onClick={downloadTemplate}
            disabled={downloading}
            sx={{ bgcolor: "white", color: "#0d2a5c", "&:hover": { bgcolor: "#e8eefb" } }}
          >
            Download Excel template
          </Button>
        </Paper>

        {/* Results */}
        {results ? (
          <Paper sx={{ p: 3, borderRadius: 3 }}>
            <Box sx={{ display: "flex", alignItems: "center", gap: 2, mb: 2, flexWrap: "wrap" }}>
              <OkIcon sx={{ fontSize: 44, color: "#2e7d32" }} />
              <Box sx={{ flex: 1 }}>
                <Typography variant="h5" fontWeight={800}>
                  {created.length} student{created.length === 1 ? "" : "s"} added
                </Typography>
                <Typography color="text.secondary">
                  {notCreated.length > 0 ? `${notCreated.length} row(s) not added; see the reasons below.` : "Every row was added."}
                </Typography>
              </Box>
              <Button startIcon={<DownloadIcon />} onClick={downloadResults}>
                Results (CSV)
              </Button>
              <Button startIcon={<ReplayIcon />} onClick={reset}>
                Import another file
              </Button>
              <Button variant="contained" startIcon={<GroupsIcon />} onClick={() => router.push("/students")}>
                View students
              </Button>
            </Box>
            {notCreated.length > 0 && (
              <TableContainer sx={{ maxHeight: 420 }}>
                <Table size="small" stickyHeader>
                  <TableHead>
                    <TableRow>
                      <TableCell>Row</TableCell>
                      <TableCell>Student</TableCell>
                      <TableCell>Result</TableCell>
                      <TableCell>Reason</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {notCreated.map((r) => (
                      <TableRow key={r.line}>
                        <TableCell>{r.line}</TableCell>
                        <TableCell>{r.name || "-"}</TableCell>
                        <TableCell>
                          <Chip size="small" label={r.status === "failed" ? "Failed" : "Skipped"} color={r.status === "failed" ? "error" : "default"} />
                        </TableCell>
                        <TableCell>{r.message}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            )}
          </Paper>
        ) : (
          <>
            {/* Steps + upload */}
            <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "1fr 1.3fr" }, gap: 3, mb: 3 }}>
              <Paper sx={{ p: 2.5, borderRadius: 3 }}>
                <Typography variant="subtitle1" fontWeight={700} gutterBottom>
                  How it works
                </Typography>
                <Stack spacing={1.25}>
                  {[
                    ["1", "Download the Excel template. It has dropdowns for your classes, sections, gender and fee plan."],
                    ["2", "Fill one student per row. Only a name is needed; leave unknown columns empty."],
                    ["3", "Leave Registration No empty to create it automatically. Existing registration numbers are skipped."],
                    ["4", "Upload the sheet, check the preview, then click Import."],
                  ].map(([n, t]) => (
                    <Box key={n} sx={{ display: "flex", gap: 1.5, alignItems: "flex-start" }}>
                      <Avatar sx={{ width: 26, height: 26, fontSize: 13, fontWeight: 700, bgcolor: "var(--hero-mid)" }}>{n}</Avatar>
                      <Typography variant="body2" sx={{ pt: 0.25 }}>
                        {t}
                      </Typography>
                    </Box>
                  ))}
                </Stack>
                <Alert severity="info" sx={{ mt: 2, borderRadius: 2 }}>
                  Previous Balance becomes the opening balance. Monthly or Session fee plan sets how tuition is charged.
                  Same Guardian CNIC links siblings.
                </Alert>
              </Paper>

              <Paper
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOver(false);
                  const f = e.dataTransfer.files?.[0];
                  if (f) void check(f);
                }}
                onClick={() => !checking && fileInput.current?.click()}
                sx={{
                  p: 3,
                  borderRadius: 3,
                  border: "2px dashed",
                  borderColor: dragOver ? "primary.main" : "divider",
                  bgcolor: dragOver ? alpha("#1a4a9c", 0.05) : "background.paper",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  textAlign: "center",
                  cursor: "pointer",
                  minHeight: 230,
                  transition: "all .2s",
                  "&:hover": { borderColor: "primary.main", bgcolor: alpha("#1a4a9c", 0.03) },
                }}
              >
                <input
                  ref={fileInput}
                  type="file"
                  hidden
                  accept=".xlsx,.csv"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void check(f);
                  }}
                />
                {checking ? (
                  <>
                    <CircularProgress />
                    <Typography sx={{ mt: 2 }}>Checking {fileName}…</Typography>
                  </>
                ) : (
                  <>
                    <UploadIcon sx={{ fontSize: 54, color: "#1a4a9c" }} />
                    <Typography variant="h6" fontWeight={700} sx={{ mt: 1 }}>
                      {fileName ? fileName : "Drop the filled sheet here"}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      {fileName ? "Click to choose a different file" : "or click to choose an Excel (.xlsx) or CSV file"}
                    </Typography>
                  </>
                )}
              </Paper>
            </Box>

            {/* Preview */}
            {rows && (
              <Paper sx={{ borderRadius: 3, overflow: "hidden" }}>
                <Box sx={{ p: 2, display: "flex", gap: 2, alignItems: "center", flexWrap: "wrap", borderBottom: 1, borderColor: "divider" }}>
                  <Box sx={{ flex: 1, minWidth: 220 }}>
                    <Typography variant="subtitle1" fontWeight={700}>
                      {rows.length} row{rows.length === 1 ? "" : "s"} found in {fileName}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      {importable.length} will be added. Nothing is saved until you click Import.
                    </Typography>
                  </Box>
                  <TextField
                    select
                    size="small"
                    label="Admit into session"
                    value={activeSessionId}
                    onChange={(e) => setSessionId(e.target.value)}
                    sx={{ minWidth: 200 }}
                  >
                    {sessions
                      .filter((s) => s.isActive !== false)
                      .map((s) => (
                        <MenuItem key={s.id} value={s.id}>
                          {s.name}
                          {s.isCurrent ? " (active)" : ""}
                        </MenuItem>
                      ))}
                  </TextField>
                  <FormControlLabel
                    control={<Checkbox checked={createVouchers} onChange={(e) => setCreateVouchers(e.target.checked)} />}
                    label={<Typography variant="body2">Create this month&apos;s fee / session fee vouchers now</Typography>}
                  />
                  <Button
                    variant="contained"
                    size="large"
                    onClick={runImport}
                    disabled={importing || importable.length === 0}
                    startIcon={importing ? <CircularProgress size={18} color="inherit" /> : <GroupsIcon />}
                  >
                    {importing ? `Importing ${progress}%` : `Import ${importable.length} student${importable.length === 1 ? "" : "s"}`}
                  </Button>
                </Box>
                {importing && <LinearProgress variant="determinate" value={progress} />}

                {unknownColumns.length > 0 && (
                  <Alert severity="warning" sx={{ borderRadius: 0 }}>
                    These columns weren&apos;t recognised and will be ignored: {unknownColumns.join(", ")}
                  </Alert>
                )}

                <Tabs value={filter} onChange={(_, v) => setFilter(v)} variant="scrollable" sx={{ px: 1 }}>
                  <Tab value="all" label={`All (${rows.length})`} />
                  <Tab value="ok" label={`Ready (${counts.ok})`} />
                  <Tab value="warning" label={`With notes (${counts.warning})`} />
                  <Tab value="skip" label={`Skipped (${counts.skip})`} />
                  <Tab value="error" label={`Problems (${counts.error})`} />
                </Tabs>

                <TableContainer sx={{ maxHeight: 560 }}>
                  <Table size="small" stickyHeader>
                    <TableHead>
                      <TableRow sx={{ "& th": { fontWeight: 700, bgcolor: "#f3f6fb" } }}>
                        <TableCell>Row</TableCell>
                        <TableCell>Student</TableCell>
                        <TableCell>Reg. No</TableCell>
                        <TableCell>Class</TableCell>
                        <TableCell>Fee</TableCell>
                        <TableCell align="right">Prev. balance</TableCell>
                        <TableCell>Guardian</TableCell>
                        <TableCell>Status</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {shown.map((r) => {
                        const st = STATUS[r.status];
                        const notes = r.messages.filter((m) => m !== "Registration no will be created");
                        return (
                          <TableRow key={r.line} hover sx={{ opacity: r.status === "skip" || r.status === "error" ? 0.6 : 1 }}>
                            <TableCell>{r.line}</TableCell>
                            <TableCell>
                              <Typography variant="body2" fontWeight={700}>
                                {r.name || "-"}
                              </Typography>
                              {r.data.fatherName && (
                                <Typography variant="caption" color="text.secondary">
                                  {r.data.gender?.toLowerCase().startsWith("f") ? "D/o" : "S/o"} {r.data.fatherName}
                                </Typography>
                              )}
                            </TableCell>
                            <TableCell>
                              {r.data.registrationNo || (
                                <Chip size="small" label="Auto" variant="outlined" sx={{ height: 20, fontSize: 11 }} />
                              )}
                            </TableCell>
                            <TableCell sx={{ whiteSpace: "nowrap" }}>
                              {r.data.className ? `${r.data.className}${r.data.sectionName ? ` · ${r.data.sectionName}` : ""}` : "-"}
                            </TableCell>
                            <TableCell sx={{ whiteSpace: "nowrap" }}>
                              {r.feePlan === "SESSION" ? `Session ${rs(r.data.sessionFee)}` : `Monthly ${rs(r.data.monthlyFee)}`}
                            </TableCell>
                            <TableCell align="right">{rs(r.data.previousBalance)}</TableCell>
                            <TableCell>
                              <Typography variant="body2">{r.data.guardianName || r.data.fatherName || "-"}</Typography>
                              <Typography variant="caption" color={r.data.guardianPhone ? "text.secondary" : "error.main"}>
                                {r.data.guardianPhone || "No number"}
                              </Typography>
                            </TableCell>
                            <TableCell sx={{ minWidth: 220 }}>
                              <Chip
                                size="small"
                                icon={st.icon}
                                label={st.label}
                                sx={{ fontWeight: 700, bgcolor: alpha(st.color, 0.1), color: st.color, "& .MuiChip-icon": { color: st.color } }}
                              />
                              {notes.map((m) => (
                                <Typography key={m} variant="caption" display="block" color="text.secondary" sx={{ mt: 0.25 }}>
                                  {m}
                                </Typography>
                              ))}
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </TableContainer>
              </Paper>
            )}
          </>
        )}
      </Box>
    </MainLayout>
  );
}
