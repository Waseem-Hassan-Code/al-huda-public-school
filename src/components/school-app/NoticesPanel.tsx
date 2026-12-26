"use client";
// Notices sent to the app: a "Create a notice" card that opens the form, then every
// notice as a glass card (pinned first), searchable, with delete.
import { useMemo, useState } from "react";
import { Box, Button, IconButton, InputAdornment, Stack, TextField, Tooltip, Typography } from "@mui/material";
import { Add as AddIcon, Campaign as NoticeIcon, DeleteOutline as DeleteIcon, PushPin as PinIcon, Search as SearchIcon } from "@mui/icons-material";
import { toast } from "sonner";
import { enter } from "@/components/ui/motion";
import { glass, glassHover, label } from "./glass";
import ConfirmDelete from "./ConfirmDelete";
import { ago, type NoticesData } from "./types";

export function CreateNoticeCard({ onClick, compact }: { onClick: () => void; compact?: boolean }) {
  return (
    <Box
      onClick={onClick}
      sx={{
        ...glass,
        ...glassHover,
        cursor: "pointer",
        p: compact ? 2 : 2.5,
        display: "flex",
        alignItems: "center",
        gap: 2,
        position: "relative",
        overflow: "hidden",
        "&::before": { content: '""', position: "absolute", inset: 0, background: "linear-gradient(120deg, rgba(26,79,176,.10), rgba(94,143,240,.04) 60%, transparent)", pointerEvents: "none" },
      }}
    >
      <Box sx={{ width: 52, height: 52, flexShrink: 0, borderRadius: "16px", display: "grid", placeItems: "center", color: "white", background: "linear-gradient(135deg, var(--hero-mid), var(--hero-to))", boxShadow: "0 10px 22px rgba(26,79,176,.35)" }}>
        <NoticeIcon />
      </Box>
      <Box sx={{ flex: 1, minWidth: 0, position: "relative" }}>
        <Typography sx={{ fontWeight: 800, fontSize: 17 }}>Create a notice</Typography>
        <Typography variant="body2" color="text.secondary">
          To parents, students or teachers, with a push notification
        </Typography>
      </Box>
      <Button variant="contained" startIcon={<AddIcon />} sx={{ borderRadius: "12px", fontWeight: 800, flexShrink: 0, position: "relative" }}>
        New
      </Button>
    </Box>
  );
}

export default function NoticesPanel({ data, onChanged, onCreate }: { data: NoticesData; onChanged: () => void; onCreate: () => void }) {
  const [q, setQ] = useState("");
  const [deleting, setDeleting] = useState<string | null>(null);
  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return [...data.notices]
      .filter((n) => !t || `${n.title} ${n.body} ${n.audienceLabel}`.toLowerCase().includes(t))
      .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.createdAt.localeCompare(a.createdAt));
  }, [data.notices, q]);

  const remove = async (id: string) => {
    setDeleting(null);
    const res = await fetch(`/api/app-notices/notices/${id}`, { method: "DELETE" });
    if (res.ok) {
      toast.success("Notice deleted");
      onChanged();
    } else toast.error("Could not delete");
  };

  return (
    <Box sx={{ maxWidth: 860, mx: "auto" }}>
      <Box sx={enter(0)}>
        <CreateNoticeCard onClick={onCreate} />
      </Box>
      <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ ...enter(1), mt: 3, mb: 1.5 }}>
        <Typography sx={label}>Sent notices · {data.notices.length}</Typography>
        <TextField
          size="small"
          placeholder="Search notices"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          sx={{ width: 260, "& .MuiOutlinedInput-root": { borderRadius: "12px", bgcolor: "rgba(255,255,255,.7)" } }}
          InputProps={{ startAdornment: <InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment> }}
        />
      </Stack>
      {list.length === 0 ? (
        <Box sx={{ ...glass, ...enter(2), p: 5, textAlign: "center" }}>
          <NoticeIcon sx={{ fontSize: 44, color: "#94a3b8" }} />
          <Typography fontWeight={800} sx={{ mt: 1 }}>
            {q ? "No notice matches" : "No notices yet"}
          </Typography>
          {!q && (
            <Typography variant="body2" color="text.secondary">
              The first one reaches everyone on the app straight away.
            </Typography>
          )}
        </Box>
      ) : (
        <Stack spacing={1.5}>
          {list.map((n, i) => (
            <Box key={n.id} sx={{ ...glass, ...glassHover, ...enter(i + 2, 35), p: 2.25, display: "flex", gap: 2, borderLeft: n.pinned ? "4px solid var(--hero-mid)" : undefined }}>
              <Box sx={{ width: 44, height: 44, flexShrink: 0, borderRadius: "14px", display: "grid", placeItems: "center", bgcolor: n.pinned ? "rgba(26,79,176,.12)" : "rgba(13,42,92,.06)", color: n.pinned ? "primary.main" : "#475569" }}>
                {n.pinned ? <PinIcon /> : <NoticeIcon />}
              </Box>
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap sx={{ mb: 0.25 }}>
                  <Typography sx={{ fontWeight: 800, fontSize: 16 }}>{n.title}</Typography>
                  <Box sx={{ px: 1, height: 22, borderRadius: "11px", fontSize: 11.5, fontWeight: 800, lineHeight: "22px", bgcolor: "rgba(26,79,176,.09)", color: "primary.dark" }}>{n.audienceLabel}</Box>
                  {n.pinned && <Box sx={{ px: 1, height: 22, borderRadius: "11px", fontSize: 11.5, fontWeight: 800, lineHeight: "22px", bgcolor: "#fef3c7", color: "#b45309" }}>Pinned</Box>}
                </Stack>
                <Typography variant="body2" sx={{ color: "#334155", whiteSpace: "pre-wrap", lineHeight: 1.6 }}>
                  {n.body}
                </Typography>
                <Typography variant="caption" color="text.secondary" component="div" sx={{ mt: 0.75 }}>
                  {n.createdByName} · {ago(n.createdAt)}
                </Typography>
              </Box>
              <Tooltip title="Delete from the app">
                <IconButton onClick={() => setDeleting(n.id)} sx={{ alignSelf: "flex-start", color: "#94a3b8", "&:hover": { color: "#dc2626", bgcolor: "#fee2e2" } }}>
                  <DeleteIcon />
                </IconButton>
              </Tooltip>
            </Box>
          ))}
        </Stack>
      )}
      <ConfirmDelete open={!!deleting} text="The notice disappears from the app for everyone." onCancel={() => setDeleting(null)} onConfirm={() => deleting && void remove(deleting)} />
    </Box>
  );
}
