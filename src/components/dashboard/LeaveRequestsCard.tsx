"use client";

// Dashboard card: leave requests waiting for a decision, students and teachers,
// each with a red badge. Opens the Leave requests page on that list.
import { useRouter } from "next/navigation";
import { Badge, Box, Button, ButtonBase, Paper, Skeleton, Stack, Typography } from "@mui/material";
import { ArrowForward, EventBusy as LeaveIcon, Groups as StudentsIcon, School as TeachersIcon } from "@mui/icons-material";
import { useLeaveRequests } from "@/components/layout/useLeaveRequests";

function Row({ label, sub, count, icon, color, onClick }: { label: string; sub: string; count: number | null; icon: React.ReactNode; color: string; onClick: () => void }) {
  return (
    <ButtonBase
      onClick={onClick}
      sx={{
        width: "100%",
        textAlign: "left",
        display: "flex",
        alignItems: "center",
        gap: 1.5,
        p: 1.5,
        borderRadius: "14px",
        border: "1px solid rgba(13,42,92,0.08)",
        transition: "all .2s ease",
        "&:hover": { bgcolor: "rgba(26,74,156,0.04)", borderColor: "rgba(26,74,156,0.2)" },
      }}
    >
      <Badge badgeContent={count ?? 0} color="error" max={99} invisible={!count} overlap="circular">
        <Box sx={{ width: 44, height: 44, borderRadius: "12px", display: "grid", placeItems: "center", bgcolor: `${color}1a`, color }}>{icon}</Box>
      </Badge>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography fontWeight={800}>{label}</Typography>
        <Typography variant="body2" color="text.secondary" noWrap>
          {sub}
        </Typography>
      </Box>
      {count === null ? (
        <Skeleton width={28} height={28} />
      ) : (
        <Typography sx={{ fontWeight: 800, fontSize: 22, color: count ? "#c62828" : "text.disabled" }}>{count}</Typography>
      )}
    </ButtonBase>
  );
}

export default function LeaveRequestsCard({ card }: { card: object }) {
  const router = useRouter();
  const c = useLeaveRequests(true);
  // Not shown to staff who cannot see students, or while the app service is unreachable
  if (!c) return null;
  return (
    <Paper elevation={0} sx={{ ...card, p: 2.5, mb: 3 }}>
      <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 1.75 }}>
        <Badge badgeContent={c?.total ?? 0} color="error" max={99} invisible={!c?.total}>
          <LeaveIcon sx={{ color: "#1a4a9c" }} />
        </Badge>
        <Box sx={{ flex: 1, pl: 0.5 }}>
          <Typography fontWeight={800} sx={{ fontSize: 17 }}>
            Leave requests
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Waiting for a decision
          </Typography>
        </Box>
        <Button size="small" endIcon={<ArrowForward sx={{ fontSize: 16 }} />} onClick={() => router.push("/leave-requests")} sx={{ borderRadius: "10px", textTransform: "none", fontWeight: 700 }}>
          Open
        </Button>
      </Stack>
      <Stack spacing={1.25} direction={{ xs: "column", md: "row" }}>
        <Row label="Students" sub="Class teachers decide; you can too" count={c ? c.students : null} icon={<StudentsIcon />} color="#1565c0" onClick={() => router.push("/leave-requests?tab=students")} />
        <Row label="Teachers" sub="You decide" count={c ? c.teachers : null} icon={<TeachersIcon />} color="#6a1b9a" onClick={() => router.push("/leave-requests?tab=teachers")} />
      </Stack>
    </Paper>
  );
}
