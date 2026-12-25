"use client";
import { useBrand } from "@/hooks/useBrand";
import { withSchoolCode } from "@/lib/web-brand";

// Experience letter for a teacher who is leaving: editable details on the left,
// live A4 preview on the right, printed on the school letterhead.

import { use, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  CircularProgress,
  FormControlLabel,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { ArrowBack as BackIcon, Print as PrintIcon } from "@mui/icons-material";
import { toast } from "sonner";
import MainLayout from "@/components/layout/MainLayout";
import { A4Page, GOLD, Letterhead, NAVY } from "@/components/print/A4Document";
import { longDate, serviceDuration } from "@/lib/school-info";
import { useSchoolInfo } from "@/hooks/useSchoolInfo";

interface Teacher {
  id: string;
  employeeId: string;
  firstName: string;
  lastName: string;
  fatherName?: string | null;
  gender: string;
  cnic: string;
  qualification: string;
  designation: string;
  joiningDate: string;
  status: string;
  subjects?: { subject: { name: string } }[];
}

const REASONS = [
  { value: "own", label: "Resigned on own accord" },
  { value: "relocation", label: "Relocation" },
  { value: "higher", label: "Higher studies" },
  { value: "contract", label: "Contract completed" },
  { value: "none", label: "Don't mention" },
];

const reasonText = (r: string, his: string) =>
  ({
    own: `${his} resignation was accepted on ${his.toLowerCase()} own accord`,
    relocation: `${his} departure is due to relocation`,
    higher: `${his} departure is to pursue higher studies`,
    contract: `${his} contract with the institution has been completed`,
  })[r];

const iso = (d: Date) => {
  const z = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return z.toISOString().split("T")[0];
};

export default function ExperienceLetterPage({ params }: { params: Promise<{ id: string }> }) {
  const school = useSchoolInfo();
  const { id } = use(params);
  const router = useRouter();
  const [teacher, setTeacher] = useState<Teacher | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [refNo, setRefNo] = useState("");
  const schoolCode = useBrand().code;
  const [letterDate, setLetterDate] = useState(iso(new Date()));
  const [startDate, setStartDate] = useState("");
  const [leaveDate, setLeaveDate] = useState(iso(new Date()));
  const [designation, setDesignation] = useState("");
  const [subjects, setSubjects] = useState("");
  const [reason, setReason] = useState("own");
  const [conduct, setConduct] = useState("");
  const [signName, setSignName] = useState("");
  const [signTitle, setSignTitle] = useState("Principal");
  const [markLeft, setMarkLeft] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(`/api/teachers/${id}`);
        const t = await res.json();
        if (!res.ok) throw new Error(t.error || "Teacher not found");
        setTeacher(t);
        setStartDate(iso(new Date(t.joiningDate)));
        setDesignation(t.designation || "Teacher");
        setSubjects((t.subjects ?? []).map((s: { subject: { name: string } }) => s.subject.name).join(", "));
        setRefNo(withSchoolCode(`AHPS/EXP/${new Date().getFullYear()}/${t.employeeId}`, schoolCode));
        setMarkLeft(t.status !== "RESIGNED");
        const female = t.gender === "FEMALE";
        const he = female ? "She" : "He";
        const his = female ? "her" : "his";
        setConduct(
          `During ${his} service, we found ${female ? "her" : "him"} to be a sincere, hardworking and punctual teacher with a sound command of ${his} subject. ${he} maintained excellent conduct with students, parents and colleagues, and carried out every responsibility assigned to ${female ? "her" : "him"} with dedication and honesty.`
        );
      } catch (e) {
        setError((e as Error).message);
      }
    })();
  }, [id]);

  const female = teacher?.gender === "FEMALE";
  const title = female ? "Ms." : "Mr.";
  const relation = female ? "D/o" : "S/o";
  const He = female ? "She" : "He";
  const His = female ? "Her" : "His";
  const his = female ? "her" : "his";
  const him = female ? "her" : "him";

  const duration = useMemo(() => {
    if (!startDate || !leaveDate) return "";
    return serviceDuration(new Date(startDate), new Date(leaveDate));
  }, [startDate, leaveDate]);
  const datesInvalid = !!startDate && !!leaveDate && new Date(leaveDate) < new Date(startDate);

  const print = async () => {
    if (!teacher) return;
    if (datesInvalid) {
      toast.error("Leaving date is before the start date");
      return;
    }
    if (markLeft && teacher.status !== "RESIGNED") {
      setSaving(true);
      try {
        const res = await fetch(`/api/teachers/${teacher.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: "RESIGNED", statusReason: `Left on ${longDate(leaveDate)}` }),
        });
        if (!res.ok) throw new Error((await res.json()).error || "Could not update status");
        setTeacher({ ...teacher, status: "RESIGNED" });
        toast.success(`${teacher.firstName} marked as resigned`);
      } catch (e) {
        toast.error((e as Error).message);
      } finally {
        setSaving(false);
      }
    }
    setTimeout(() => window.print(), 150);
  };

  if (error) {
    return (
      <MainLayout>
        <Box sx={{ p: 3 }}>
          <Alert severity="error">{error}</Alert>
        </Box>
      </MainLayout>
    );
  }
  if (!teacher) {
    return (
      <MainLayout>
        <Box sx={{ display: "flex", justifyContent: "center", py: 8 }}>
          <CircularProgress />
        </Box>
      </MainLayout>
    );
  }

  const name = `${teacher.firstName} ${teacher.lastName}`.trim();
  const reasonLine = reasonText(reason, His);

  return (
    <MainLayout>
      <Box sx={{ p: 3 }}>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 2 }}>
          <Button startIcon={<BackIcon />} onClick={() => router.back()}>
            Back
          </Button>
          <Typography variant="h5" fontWeight={700} sx={{ flex: 1 }}>
            Experience Letter
          </Typography>
          <Button
            variant="contained"
            startIcon={saving ? <CircularProgress size={16} color="inherit" /> : <PrintIcon />}
            onClick={print}
            disabled={saving || datesInvalid}
          >
            Print letter
          </Button>
        </Box>

        <Box sx={{ display: "flex", gap: 3, alignItems: "flex-start", flexWrap: { xs: "wrap", lg: "nowrap" } }}>
          {/* Details */}
          <Paper sx={{ p: 2.5, width: { xs: "100%", lg: 360 }, flexShrink: 0 }}>
            <Stack spacing={2}>
              <Typography variant="subtitle2" color="text.secondary">
                Edit the details; the letter updates as you type.
              </Typography>
              <Box sx={{ display: "flex", gap: 1.5 }}>
                <TextField
                  label="Joined on"
                  type="date"
                  size="small"
                  fullWidth
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  InputLabelProps={{ shrink: true }}
                />
                <TextField
                  label="Leaving on"
                  type="date"
                  size="small"
                  fullWidth
                  value={leaveDate}
                  onChange={(e) => setLeaveDate(e.target.value)}
                  InputLabelProps={{ shrink: true }}
                  error={datesInvalid}
                  helperText={datesInvalid ? "Before the joining date" : undefined}
                />
              </Box>
              {duration && !datesInvalid && (
                <Typography variant="body2" color="text.secondary" sx={{ mt: -1 }}>
                  Service: <strong>{duration}</strong>
                </Typography>
              )}
              <TextField label="Designation" size="small" value={designation} onChange={(e) => setDesignation(e.target.value)} />
              <TextField
                label="Subjects taught"
                size="small"
                value={subjects}
                onChange={(e) => setSubjects(e.target.value)}
                placeholder="e.g. Mathematics, Physics"
              />
              <TextField select label="Reason for leaving" size="small" value={reason} onChange={(e) => setReason(e.target.value)}>
                {REASONS.map((r) => (
                  <MenuItem key={r.value} value={r.value}>
                    {r.label}
                  </MenuItem>
                ))}
              </TextField>
              <TextField
                label="Performance and conduct"
                multiline
                minRows={5}
                size="small"
                value={conduct}
                onChange={(e) => setConduct(e.target.value)}
              />
              <Box sx={{ display: "flex", gap: 1.5 }}>
                <TextField label="Reference no." size="small" fullWidth value={refNo} onChange={(e) => setRefNo(e.target.value)} />
                <TextField
                  label="Letter date"
                  type="date"
                  size="small"
                  fullWidth
                  value={letterDate}
                  onChange={(e) => setLetterDate(e.target.value)}
                  InputLabelProps={{ shrink: true }}
                />
              </Box>
              <Box sx={{ display: "flex", gap: 1.5 }}>
                <TextField
                  label="Signed by (name)"
                  size="small"
                  fullWidth
                  value={signName}
                  onChange={(e) => setSignName(e.target.value)}
                  placeholder="Optional"
                />
                <TextField label="Title" size="small" fullWidth value={signTitle} onChange={(e) => setSignTitle(e.target.value)} />
              </Box>
              {teacher.status !== "RESIGNED" ? (
                <FormControlLabel
                  control={<Checkbox checked={markLeft} onChange={(e) => setMarkLeft(e.target.checked)} />}
                  label={<Typography variant="body2">Mark {teacher.firstName} as resigned when printing</Typography>}
                />
              ) : (
                <Alert severity="info" sx={{ py: 0 }}>
                  {teacher.firstName} is already marked as resigned.
                </Alert>
              )}
              <Typography variant="caption" color="text.secondary">
                Print on A4. In the print dialog choose your A4 printer and set Margins to None.
              </Typography>
            </Stack>
          </Paper>

          {/* Preview */}
          <Box sx={{ flex: 1, overflowX: "auto", pb: 2 }}>
            <Paper elevation={4} sx={{ width: "210mm", mx: "auto" }}>
              <A4Page>
                <Letterhead />

                <Box sx={{ display: "flex", justifyContent: "space-between", fontSize: "13.5px", mb: "10mm" }}>
                  <Box>
                    <strong>Ref:</strong> {refNo}
                  </Box>
                  <Box>
                    <strong>Date:</strong> {letterDate ? longDate(letterDate) : ""}
                  </Box>
                </Box>

                <Box sx={{ textAlign: "center", mb: "9mm" }}>
                  <Box
                    sx={{
                      display: "inline-block",
                      fontSize: "21px",
                      fontWeight: 700,
                      letterSpacing: "3px",
                      color: NAVY,
                      borderBottom: `2px solid ${GOLD}`,
                      pb: "2px",
                    }}
                  >
                    EXPERIENCE CERTIFICATE
                  </Box>
                  <Box sx={{ mt: "4mm", fontSize: "14px", fontWeight: 700, letterSpacing: "1.5px" }}>
                    TO WHOM IT MAY CONCERN
                  </Box>
                </Box>

                <Box sx={{ fontSize: "15px", lineHeight: 1.9, textAlign: "justify", "& p": { m: 0, mb: "5mm" } }}>
                  <p>
                    This is to certify that <strong>{title} {name}</strong>
                    {teacher.fatherName ? (
                      <>
                        {" "}
                        {relation} <strong>{teacher.fatherName}</strong>
                      </>
                    ) : null}
                    , holding CNIC No. <strong>{teacher.cnic}</strong>, has served at <strong>{school.name}</strong> as a{" "}
                    <strong>{designation || "Teacher"}</strong> from <strong>{startDate ? longDate(startDate) : "..."}</strong> to{" "}
                    <strong>{leaveDate ? longDate(leaveDate) : "..."}</strong>
                    {duration && !datesInvalid ? `, a period of ${duration}` : ""}.
                  </p>
                  {(subjects || teacher.qualification) && (
                    <p>
                      {subjects ? `During this period ${he(female)} taught ${subjects}` : ""}
                      {subjects && teacher.qualification ? ". " : ""}
                      {teacher.qualification ? `${He} holds the qualification of ${teacher.qualification}` : ""}.
                    </p>
                  )}
                  {conduct.trim() && <p>{conduct.trim()}</p>}
                  <p>
                    {reasonLine ? `${reasonLine}. ` : ""}
                    {He} leaves the institution with our best wishes. We recommend {him} for any suitable position and wish{" "}
                    {him} every success in {his} future endeavours.
                  </p>
                </Box>

                <Box sx={{ flex: 1 }} />

                <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", mt: "12mm" }}>
                  <Box
                    sx={{
                      width: "32mm",
                      height: "32mm",
                      border: "1.5px dashed #999",
                      borderRadius: "50%",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: "11px",
                      color: "#999",
                    }}
                  >
                    School Stamp
                  </Box>
                  <Box sx={{ textAlign: "center", minWidth: "65mm" }}>
                    <Box sx={{ borderTop: "1.5px solid #111", pt: "2mm", fontSize: "14px", fontWeight: 700 }}>
                      {signName || " "}
                    </Box>
                    <Box sx={{ fontSize: "13.5px" }}>{signTitle}</Box>
                    <Box sx={{ fontSize: "12px", color: "#444" }}>{school.name}</Box>
                  </Box>
                </Box>

                <Box
                  sx={{
                    mt: "8mm",
                    pt: "2mm",
                    borderTop: `1px solid ${GOLD}`,
                    fontSize: "10.5px",
                    color: "#555",
                    textAlign: "center",
                  }}
                >
                  This certificate is issued on request of the employee ({teacher.employeeId}) and is valid only with the school
                  stamp and signature.
                </Box>
              </A4Page>
            </Paper>
          </Box>
        </Box>
      </Box>
    </MainLayout>
  );
}

function he(female: boolean) {
  return female ? "she" : "he";
}
