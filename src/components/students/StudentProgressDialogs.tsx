"use client";

// Profile actions for one student:
//  - PromoteDialog: promote to the next class, keep in the same class for a new
//    session, or mark as graduated.
//  - LeaveDialog: student leaves the school (transferred, completed, etc.),
//    with an option to print the school leaving certificate.

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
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
  MenuItem,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from "@mui/material";
import { toast } from "sonner";
import { useAcademicSession } from "@/components/providers/AcademicSessionProvider";

export interface ProgressStudent {
  id: string;
  firstName: string;
  lastName: string;
  class?: { id: string; name: string } | null;
  section?: { id: string; name: string } | null;
  academicYear?: { id: string; name: string; startDate?: string } | null;
  outstanding?: number;
}

interface ClassOpt {
  id: string;
  name: string;
  displayOrder?: number;
  sections: { id: string; name: string }[];
}

export function PromoteDialog({
  open,
  student,
  onClose,
  onDone,
}: {
  open: boolean;
  student: ProgressStudent;
  onClose: () => void;
  onDone: () => void;
}) {
  const { sessions } = useAcademicSession();
  const [classes, setClasses] = useState<ClassOpt[]>([]);
  const [action, setAction] = useState<"PROMOTE" | "RETAIN" | "GRADUATE">("PROMOTE");
  const [sessionId, setSessionId] = useState("");
  const [classId, setClassId] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [saving, setSaving] = useState(false);

  const current = sessions.find((s) => s.id === student.academicYear?.id);
  // Sessions starting after the student's session (or the same session)
  const sessionOptions = useMemo(
    () =>
      sessions.filter(
        (s) => s.isActive && (!current || s.id === current.id || new Date(s.startDate) > new Date(current.startDate))
      ),
    [sessions, current]
  );

  useEffect(() => {
    if (!open) return;
    fetch("/api/classes")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        const list: ClassOpt[] = (d?.classes || d?.data || []).slice().sort(
          (a: ClassOpt, b: ClassOpt) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0) || a.name.localeCompare(b.name, undefined, { numeric: true })
        );
        setClasses(list);
        const idx = list.findIndex((c) => c.id === student.class?.id);
        const next = idx >= 0 ? list[idx + 1] : undefined;
        setAction(next ? "PROMOTE" : "GRADUATE");
        setClassId(next?.id ?? "");
        const sameName = next?.sections.find((s) => s.name === student.section?.name);
        setSectionId(sameName?.id ?? next?.sections[0]?.id ?? "");
      })
      .catch(() => undefined);
    const later = sessionOptions.find((s) => s.id !== student.academicYear?.id);
    setSessionId(later?.id ?? student.academicYear?.id ?? "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const targetClass = classes.find((c) => c.id === (action === "RETAIN" ? student.class?.id : classId));
  const sameSession = sessionId === student.academicYear?.id;

  const save = async () => {
    setSaving(true);
    try {
      const res = await fetch(`/api/students/${student.id}/promote`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          toAcademicYearId: sessionId || undefined,
          toClassId: action === "PROMOTE" ? classId : undefined,
          toSectionId: sectionId || undefined,
        }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Failed");
      toast.success(d.message || "Saved");
      onDone();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onClose={() => !saving && onClose()} maxWidth="xs" fullWidth>
      <DialogTitle>
        Promote {student.firstName}
        <Typography variant="body2" color="text.secondary">
          Now in {student.class?.name ?? "no class"}
          {student.section ? ` · ${student.section.name}` : ""} ({student.academicYear?.name ?? "-"})
        </Typography>
      </DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2}>
          <ToggleButtonGroup exclusive fullWidth size="small" color="primary" value={action} onChange={(_, v) => v && setAction(v)}>
            <ToggleButton value="PROMOTE">Promote</ToggleButton>
            <ToggleButton value="RETAIN">Same class</ToggleButton>
            <ToggleButton value="GRADUATE">Graduate</ToggleButton>
          </ToggleButtonGroup>

          {action !== "GRADUATE" && (
            <TextField select size="small" label="Session" value={sessionId} onChange={(e) => setSessionId(e.target.value)}>
              {sessionOptions.map((s) => (
                <MenuItem key={s.id} value={s.id}>
                  {s.name}
                  {s.id === student.academicYear?.id ? " (current, change class only)" : ""}
                </MenuItem>
              ))}
            </TextField>
          )}

          {action === "PROMOTE" && (
            <TextField
              select
              size="small"
              label="Promote into class"
              value={classId}
              onChange={(e) => {
                setClassId(e.target.value);
                const c = classes.find((x) => x.id === e.target.value);
                setSectionId(c?.sections.find((s) => s.name === student.section?.name)?.id ?? c?.sections[0]?.id ?? "");
              }}
            >
              {classes
                .filter((c) => c.id !== student.class?.id)
                .map((c) => (
                  <MenuItem key={c.id} value={c.id}>
                    {c.name}
                  </MenuItem>
                ))}
            </TextField>
          )}

          {action !== "GRADUATE" && targetClass && targetClass.sections.length > 0 && (
            <TextField select size="small" label="Section" value={sectionId} onChange={(e) => setSectionId(e.target.value)}>
              {targetClass.sections.map((s) => (
                <MenuItem key={s.id} value={s.id}>
                  {s.name}
                </MenuItem>
              ))}
            </TextField>
          )}

          {action === "RETAIN" && sameSession && (
            <Alert severity="warning">Choose the new session to keep the student in the same class next year.</Alert>
          )}
          {action === "PROMOTE" && sameSession && (
            <Alert severity="info">The class changes now, within the current session.</Alert>
          )}
          {action === "GRADUATE" && (
            <Alert severity="info">
              {student.firstName} is marked as graduated (finished school). Records and any unpaid dues are kept.
            </Alert>
          )}
          {action !== "GRADUATE" && !sameSession && (
            <Typography variant="body2" color="text.secondary">
              Unpaid fees carry over to the new session. For a whole class at once use Students &gt; Promotions.
            </Typography>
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
          disabled={saving || (action === "PROMOTE" && !classId) || (action === "RETAIN" && sameSession)}
          startIcon={saving ? <CircularProgress size={16} color="inherit" /> : undefined}
        >
          {action === "PROMOTE" ? "Promote" : action === "RETAIN" ? "Keep in class" : "Mark graduated"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export const LEAVING_REASONS = [
  "Transferred to another school",
  "Completed studies at this school",
  "Family moved to another city",
  "Parents' wish",
  "Financial reasons",
  "Health reasons",
  "Other",
];

export function LeaveDialog({
  open,
  student,
  onClose,
  onDone,
}: {
  open: boolean;
  student: ProgressStudent;
  onClose: () => void;
  onDone: () => void;
}) {
  const router = useRouter();
  const [date, setDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [reason, setReason] = useState(LEAVING_REASONS[0]);
  const [other, setOther] = useState("");
  const [printCert, setPrintCert] = useState(true);
  const [saving, setSaving] = useState(false);

  const finalReason = reason === "Other" ? other.trim() || "Other" : reason;
  const status = reason.startsWith("Completed") ? "GRADUATED" : "TRANSFERRED";

  const save = async () => {
    setSaving(true);
    try {
      const res = await fetch(`/api/students/${student.id}/leave`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date, reason: finalReason, status }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Failed");
      toast.success(`${student.firstName} marked as left`);
      if (printCert) {
        const q = new URLSearchParams({ students: student.id, leavingDate: date, reason: finalReason });
        router.push(`/students/certificates/leaving?${q}`);
      } else onDone();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onClose={() => !saving && onClose()} maxWidth="xs" fullWidth>
      <DialogTitle>
        {student.firstName} is leaving the school
        <Typography variant="body2" color="text.secondary">
          Records, results and fee history are kept.
        </Typography>
      </DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2}>
          <TextField
            type="date"
            size="small"
            label="Date of leaving"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            InputLabelProps={{ shrink: true }}
          />
          <TextField select size="small" label="Reason" value={reason} onChange={(e) => setReason(e.target.value)}>
            {LEAVING_REASONS.map((r) => (
              <MenuItem key={r} value={r}>
                {r}
              </MenuItem>
            ))}
          </TextField>
          {reason === "Other" && (
            <TextField size="small" label="Write the reason" value={other} onChange={(e) => setOther(e.target.value)} autoFocus />
          )}
          {!!student.outstanding && student.outstanding > 0 && (
            <Alert severity="warning">
              Rs. {Math.round(student.outstanding).toLocaleString()} is still unpaid. It stays on the student&apos;s record and can still be
              collected.
            </Alert>
          )}
          <FormControlLabel
            control={<Checkbox checked={printCert} onChange={(e) => setPrintCert(e.target.checked)} />}
            label={<Typography variant="body2">Print the school leaving certificate next</Typography>}
          />
          <Box />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={saving}>
          Cancel
        </Button>
        <Button
          variant="contained"
          color="error"
          onClick={save}
          disabled={saving || !date}
          startIcon={saving ? <CircularProgress size={16} color="inherit" /> : undefined}
        >
          Confirm leaving
        </Button>
      </DialogActions>
    </Dialog>
  );
}
