"use client";

// Screen wrapper for the printable admission form (filled or blank).

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Alert, Box, Button, CircularProgress, Paper, Typography } from "@mui/material";
import { ArrowBack as BackIcon, Print as PrintIcon } from "@mui/icons-material";
import MainLayout from "@/components/layout/MainLayout";
import AdmissionFormPrint, { AdmissionStudent } from "./AdmissionFormPrint";

export default function AdmissionFormPage({ studentId }: { studentId?: string }) {
  const router = useRouter();
  const [student, setStudent] = useState<AdmissionStudent | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!studentId) return;
    fetch(`/api/students/${studentId}`)
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error || "Student not found");
        setStudent(d);
      })
      .catch((e) => setError((e as Error).message));
  }, [studentId]);

  const ready = !studentId || !!student;

  // Opened with ?print=1 (e.g. right after admission): print once it has loaded
  useEffect(() => {
    if (!ready || new URLSearchParams(window.location.search).get("print") !== "1") return;
    const t = setTimeout(() => window.print(), 600);
    return () => clearTimeout(t);
  }, [ready]);

  return (
    <MainLayout>
      <Box sx={{ p: 3 }}>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 2, flexWrap: "wrap" }}>
          <Button startIcon={<BackIcon />} onClick={() => router.back()}>
            Back
          </Button>
          <Typography variant="h5" fontWeight={700} sx={{ flex: 1 }}>
            {studentId ? "Admission Form" : "Blank Admission Form"}
          </Typography>
          <Button variant="contained" startIcon={<PrintIcon />} onClick={() => window.print()} disabled={!ready}>
            Print
          </Button>
        </Box>
        <Typography variant="caption" color="text.secondary" sx={{ display: "block", mb: 2 }}>
          Print on A4. In the print dialog choose your A4 printer and set Margins to None.
        </Typography>
        {error && <Alert severity="error">{error}</Alert>}
        {!ready && !error && (
          <Box sx={{ display: "flex", justifyContent: "center", py: 8 }}>
            <CircularProgress />
          </Box>
        )}
        {ready && (
          <Box sx={{ overflowX: "auto", pb: 2 }}>
            <Paper elevation={4} sx={{ width: "210mm", mx: "auto" }}>
              <AdmissionFormPrint student={student} />
            </Paper>
          </Box>
        )}
      </Box>
    </MainLayout>
  );
}
