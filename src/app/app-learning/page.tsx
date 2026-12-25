"use client";

// App Learning: quizzes teachers set in the Campusly app (with class results)
// and the notes and past papers they share.

import { useCallback, useEffect, useState } from "react";
import { Alert, Avatar, Box, Button, Chip, CircularProgress, Paper, Typography } from "@mui/material";
import { MenuBook as LearningIcon } from "@mui/icons-material";
import { toast } from "sonner";
import MainLayout from "@/components/layout/MainLayout";
import AppServiceError from "@/components/AppServiceError";

interface Quiz {
  id: string;
  title: string;
  subjectName: string | null;
  classLabel: string;
  createdByName: string;
  opensAt: string;
  closesAt: string;
  totalMarks: number;
  questions: number;
  state: "UPCOMING" | "OPEN" | "CLOSED" | "DRAFT";
  submitted?: number;
  averagePercent: number | null;
}
interface Material {
  id: string;
  title: string;
  kind: string;
  subjectName: string | null;
  classLabel: string;
  uploadedByName: string;
  file: { url: string; mime: string; size: number };
  createdAt: string;
}

const card = { p: 2.5, borderRadius: "18px", border: "1px solid rgba(13,42,92,0.08)", boxShadow: "0 8px 30px rgba(13,42,92,0.05)" };
const when = (d: string) => new Date(d).toLocaleString("en-PK", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
const STATE: Record<string, { label: string; color: string; bg: string }> = {
  OPEN: { label: "Open", color: "#15803d", bg: "#dcfce7" },
  UPCOMING: { label: "Coming", color: "#1d4ed8", bg: "#dbeafe" },
  CLOSED: { label: "Closed", color: "#64748b", bg: "#f1f5f9" },
  DRAFT: { label: "Draft", color: "#b45309", bg: "#fef3c7" },
};
const KIND: Record<string, string> = { NOTES: "Notes", PAST_PAPER: "Past paper", WORKSHEET: "Worksheet", OTHER: "Other" };

export default function AppLearningPage() {
  const [data, setData] = useState<{ quizzes: Quiz[]; materials: Material[] } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/app-learning");
    const d = await res.json();
    if (!res.ok) return setError(d.error || "Could not load");
    setError(null);
    setData(d);
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const remove = async (m: Material) => {
    if (!window.confirm(`Take "${m.title}" out of the app?`)) return;
    const res = await fetch(`/api/app-learning/materials/${m.id}`, { method: "DELETE" });
    if (res.ok) {
      toast.success("Removed");
      load();
    } else toast.error((await res.json().catch(() => ({}))).error || "Could not remove");
  };

  return (
    <MainLayout>
      <Box sx={{ p: { xs: 2, md: 3 } }}>
        <Paper elevation={0} sx={{ p: { xs: 2.5, md: 3 }, mb: 3, borderRadius: "22px", color: "white", background: "linear-gradient(120deg, var(--hero-from) 0%, var(--hero-mid) 55%, var(--hero-to) 100%)" }}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 2, flexWrap: "wrap" }}>
            <Avatar sx={{ width: 52, height: 52, bgcolor: "rgba(255,255,255,0.15)" }}>
              <LearningIcon />
            </Avatar>
            <Box sx={{ flex: 1, minWidth: 220 }}>
              <Typography sx={{ fontSize: "1.6rem", fontWeight: 800 }}>App Learning</Typography>
              <Typography sx={{ opacity: 0.85, fontSize: 14 }}>Quizzes and study material teachers share in the Campusly app.</Typography>
            </Box>
            {data &&
              [
                ["QUIZZES", data.quizzes.length],
                ["MATERIAL", data.materials.length],
              ].map(([l, n]) => (
                <Box key={String(l)} sx={{ px: 1.75, py: 1, borderRadius: "14px", bgcolor: "rgba(255,255,255,0.12)", border: "1px solid rgba(255,255,255,0.2)", minWidth: 86 }}>
                  <Typography sx={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.8px", opacity: 0.8 }}>{l}</Typography>
                  <Typography sx={{ fontSize: 22, fontWeight: 800 }}>{n}</Typography>
                </Box>
              ))}
          </Box>
        </Paper>

        {error && <AppServiceError error={error} onRetry={load} />}
        {!data && !error && (
          <Box sx={{ display: "flex", justifyContent: "center", py: 6 }}>
            <CircularProgress />
          </Box>
        )}

        {data && (
          <Box sx={{ display: "grid", gap: 3, gridTemplateColumns: { xs: "1fr", lg: "1fr 1fr" }, alignItems: "start" }}>
            <Box>
              <Typography sx={{ fontWeight: 800, color: "#0d2a5c", mb: 1 }}>Quizzes</Typography>
              {data.quizzes.length === 0 && <Typography color="text.secondary">No quizzes yet.</Typography>}
              {data.quizzes.map((q) => {
                const st = STATE[q.state] ?? STATE.CLOSED;
                return (
                  <Paper key={q.id} elevation={0} sx={{ ...card, mb: 1.5 }}>
                    <Box sx={{ display: "flex", gap: 1, alignItems: "center" }}>
                      <Typography fontWeight={800} sx={{ flex: 1 }}>
                        {q.title}
                      </Typography>
                      <Chip size="small" label={st.label} sx={{ fontWeight: 800, bgcolor: st.bg, color: st.color }} />
                    </Box>
                    <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                      {[q.classLabel, q.subjectName, q.createdByName, `${q.questions} questions, ${q.totalMarks} marks`].filter(Boolean).join(" · ")}
                    </Typography>
                    <Typography variant="body2" sx={{ mt: 1, fontWeight: 700 }}>
                      {q.submitted ?? 0} submitted
                      {q.averagePercent !== null ? ` · class average ${q.averagePercent}%` : ""} · {when(q.opensAt)} to {when(q.closesAt)}
                    </Typography>
                  </Paper>
                );
              })}
            </Box>
            <Box>
              <Typography sx={{ fontWeight: 800, color: "#0d2a5c", mb: 1 }}>Study material</Typography>
              {data.materials.length === 0 && <Typography color="text.secondary">Nothing shared yet.</Typography>}
              {data.materials.map((m) => (
                <Paper key={m.id} elevation={0} sx={{ ...card, mb: 1.5 }}>
                  <Box sx={{ display: "flex", gap: 1, alignItems: "center" }}>
                    <Typography fontWeight={800} sx={{ flex: 1 }}>
                      {m.title}
                    </Typography>
                    <Chip size="small" label={KIND[m.kind] ?? m.kind} />
                  </Box>
                  <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                    {[m.classLabel, m.subjectName, m.uploadedByName, m.file.mime === "application/pdf" ? "PDF" : "Picture", `${Math.max(1, Math.round(m.file.size / 1024))} KB`]
                      .filter(Boolean)
                      .join(" · ")}
                  </Typography>
                  <Button size="small" color="error" variant="outlined" onClick={() => remove(m)} sx={{ mt: 1.5 }}>
                    Remove from the app
                  </Button>
                </Paper>
              ))}
            </Box>
          </Box>
        )}
      </Box>
    </MainLayout>
  );
}
