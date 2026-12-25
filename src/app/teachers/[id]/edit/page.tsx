"use client";

// Edit a teacher: the same look as editing a student. A banner with the photo
// and Save, section links on the left, and folding sections (personal, contact,
// job and salary, bank, classes and subjects). Unsaved changes show a bar at the bottom.

import { use, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Autocomplete,
  Box,
  Button,
  Chip,
  CircularProgress,
  Collapse,
  FormControl,
  Grid,
  InputAdornment,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import { keyframes } from "@mui/material/styles";
import {
  AccountBalance as BankIcon,
  ArrowBack as BackIcon,
  ContactPhone as ContactIcon,
  ExpandMore as ExpandIcon,
  MenuBook as SubjectsIcon,
  Person as PersonIcon,
  Save as SaveIcon,
  Work as WorkIcon,
} from "@mui/icons-material";
import { toast } from "sonner";
import MainLayout from "@/components/layout/MainLayout";
import ImageUpload from "@/components/common/ImageUpload";
import { isValidCNIC, isValidEmail, maskCNIC, maskPhone } from "@/lib/utils";

interface Subject {
  id: string;
  name: string;
  code?: string;
}
interface ClassOption {
  id: string;
  name: string;
  displayOrder?: number;
  subjects?: Subject[];
}
interface Assignment {
  classId: string;
  className: string;
  subjectId: string;
  subjectName: string;
}

const DESIGNATIONS = ["Teacher", "Senior Teacher", "Subject Specialist", "Lecturer", "Head of Department", "Vice Principal", "Principal"];

const EMPTY = {
  firstName: "",
  lastName: "",
  fatherName: "",
  gender: "MALE",
  dateOfBirth: "",
  cnic: "",
  photo: "",
  phone: "",
  email: "",
  address: "",
  city: "",
  designation: "Teacher",
  qualification: "",
  specialization: "",
  experience: "",
  joiningDate: "",
  basicSalary: "",
  allowances: "",
  deductions: "",
  bankName: "",
  bankAccountNo: "",
  bankBranch: "",
};
type Form = typeof EMPTY;

const day = (v?: string | null) => (v ? String(v).split("T")[0] : "");
const num = (v: string) => (v.trim() === "" ? 0 : Number(v) || 0);

export default function EditTeacherPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<Form>(EMPTY);
  const [employeeId, setEmployeeId] = useState("");
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [classes, setClasses] = useState<ClassOption[]>([]);
  const [taken, setTaken] = useState<Map<string, string>>(new Map());
  const [pickClass, setPickClass] = useState<ClassOption | null>(null);
  const [openSection, setOpenSection] = useState("personal");
  const [snapshot, setSnapshot] = useState("");

  useEffect(() => {
    (async () => {
      try {
        const [tr, cr, ar] = await Promise.all([fetch(`/api/teachers/${id}`), fetch("/api/classes"), fetch("/api/teachers/assignments")]);
        if (!tr.ok) {
          toast.error("Teacher not found");
          router.push("/teachers");
          return;
        }
        const t = await tr.json();
        const cls: ClassOption[] = cr.ok ? ((await cr.json()).classes ?? []) : [];
        setClasses(cls);
        if (ar.ok) {
          const rows: { classId: string; subjectId: string; teacherId: string; teacherName: string }[] = (await ar.json()).data ?? [];
          setTaken(new Map(rows.filter((r) => r.teacherId !== id).map((r) => [`${r.classId}|${r.subjectId}`, r.teacherName])));
        }
        const f: Form = {
          firstName: t.firstName ?? "",
          lastName: t.lastName ?? "",
          fatherName: t.fatherName ?? "",
          gender: t.gender ?? "MALE",
          dateOfBirth: day(t.dateOfBirth),
          cnic: t.cnic ?? "",
          photo: t.photo ?? "",
          phone: t.phone ?? "",
          email: t.email ?? "",
          address: t.address ?? "",
          city: t.city ?? "",
          designation: t.designation ?? "Teacher",
          qualification: t.qualification ?? "",
          specialization: t.specialization ?? "",
          experience: t.experience ? String(t.experience) : "",
          joiningDate: day(t.joiningDate),
          basicSalary: t.basicSalary ? String(t.basicSalary) : "",
          allowances: t.allowances ? String(t.allowances) : "",
          deductions: t.deductions ? String(t.deductions) : "",
          bankName: t.bankName ?? "",
          bankAccountNo: t.bankAccountNo ?? "",
          bankBranch: t.bankBranch ?? "",
        };
        const a: Assignment[] = (t.subjects ?? [])
          .filter((s: { classId?: string | null; subject?: Subject }) => s.classId && s.subject)
          .map((s: { classId: string; class?: { name: string } | null; subject: Subject }) => ({
            classId: s.classId,
            className: s.class?.name ?? cls.find((c) => c.id === s.classId)?.name ?? "Class",
            subjectId: s.subject.id,
            subjectName: s.subject.name,
          }));
        setForm(f);
        setAssignments(a);
        setEmployeeId(t.employeeId ?? "");
        setSnapshot(JSON.stringify({ f, a }));
      } catch {
        toast.error("Could not load the teacher");
      } finally {
        setLoading(false);
      }
    })();
    // Load once per teacher (not again when the router object changes)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const set = (k: keyof Form, v: string) => setForm((f) => ({ ...f, [k]: v }));
  const isDirty = !!snapshot && JSON.stringify({ f: form, a: assignments }) !== snapshot;

  // Leaving with unsaved changes asks first
  useEffect(() => {
    if (!isDirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [isDirty]);

  const byClass = useMemo(() => {
    const m = new Map<string, { name: string; order: number; items: Assignment[] }>();
    for (const a of assignments) {
      const c = classes.find((x) => x.id === a.classId);
      const cur = m.get(a.classId) ?? { name: a.className, order: c?.displayOrder ?? 999, items: [] };
      cur.items.push(a);
      m.set(a.classId, cur);
    }
    return [...m.entries()].sort((x, y) => x[1].order - y[1].order);
  }, [assignments, classes]);

  const has = (classId: string, subjectId: string) => assignments.some((a) => a.classId === classId && a.subjectId === subjectId);
  const toggleSubject = (c: ClassOption, s: Subject) => {
    if (has(c.id, s.id)) setAssignments(assignments.filter((a) => !(a.classId === c.id && a.subjectId === s.id)));
    else if (taken.has(`${c.id}|${s.id}`)) toast.error(`${s.name} in ${c.name} is already taught by ${taken.get(`${c.id}|${s.id}`)}`);
    else setAssignments([...assignments, { classId: c.id, className: c.name, subjectId: s.id, subjectName: s.name }]);
  };

  const cancel = () => {
    if (isDirty && !window.confirm("Leave without saving your changes?")) return;
    router.push(`/teachers/${id}`);
  };

  const save = async () => {
    if (!form.firstName.trim() || !form.lastName.trim()) {
      setOpenSection("personal");
      return toast.error("First and last name are needed");
    }
    if (!form.cnic.trim() || !isValidCNIC(form.cnic)) {
      setOpenSection("personal");
      return toast.error("Enter the CNIC as XXXXX-XXXXXXX-X");
    }
    if (form.email && !isValidEmail(form.email)) {
      setOpenSection("contact");
      return toast.error("Check the email address");
    }
    setSaving(true);
    try {
      const res = await fetch(`/api/teachers?id=${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          firstName: form.firstName.trim(),
          lastName: form.lastName.trim(),
          experience: Math.round(num(form.experience)),
          basicSalary: num(form.basicSalary),
          allowances: num(form.allowances),
          deductions: num(form.deductions),
          dateOfBirth: form.dateOfBirth || null,
          joiningDate: form.joiningDate || undefined,
          classSubjectAssignments: assignments.map(({ classId, subjectId }) => ({ classId, subjectId })),
        }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(d.error || "Could not save the teacher");
        return;
      }
      toast.success("Teacher updated");
      setSnapshot(JSON.stringify({ f: form, a: assignments }));
      router.push(`/teachers/${id}`);
    } catch {
      toast.error("Could not save the teacher");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <MainLayout>
        <Box sx={{ display: "flex", justifyContent: "center", alignItems: "center", height: "60vh" }}>
          <CircularProgress />
        </Box>
      </MainLayout>
    );
  }

  const fullName = `${form.firstName} ${form.lastName}`.trim();
  const net = num(form.basicSalary) + num(form.allowances) - num(form.deductions);
  const SECTIONS = [
    { id: "personal", label: "Personal", icon: <PersonIcon fontSize="small" /> },
    { id: "contact", label: "Contact", icon: <ContactIcon fontSize="small" /> },
    { id: "job", label: "Job & salary", icon: <WorkIcon fontSize="small" /> },
    { id: "bank", label: "Bank", icon: <BankIcon fontSize="small" /> },
    { id: "subjects", label: "Classes & subjects", icon: <SubjectsIcon fontSize="small" /> },
  ];
  const jump = (sid: string) => {
    setOpenSection(sid);
    setTimeout(() => document.getElementById(sid)?.scrollIntoView({ behavior: "smooth", block: "start" }), 320);
  };
  const toggle = (sid: string) => setOpenSection((cur) => (cur === sid ? "" : sid));

  return (
    <MainLayout>
      <Box
        sx={{
          p: { xs: 2, md: 3 },
          pb: isDirty ? 14 : 4,
          "& .MuiOutlinedInput-root": {
            borderRadius: "12px",
            bgcolor: "#fbfcfe",
            transition: "box-shadow .2s ease, background-color .2s ease",
            "&:hover": { bgcolor: "white" },
            "&.Mui-focused": { bgcolor: "white", boxShadow: "0 0 0 4px rgba(26,74,156,0.1)" },
          },
        }}
      >
        {/* Banner */}
        <Paper
          elevation={0}
          sx={{
            position: "relative",
            overflow: "hidden",
            borderRadius: "18px",
            px: { xs: 2, md: 2.5 },
            py: { xs: 1.5, md: 1.75 },
            mb: 2.5,
            color: "white",
            background: "linear-gradient(120deg, var(--hero-from) 0%, var(--hero-mid) 60%, var(--hero-to) 100%)",
            boxShadow: "0 6px 18px rgba(13,42,92,0.12)",
            animation: `${fadeUp} .45s ease both`,
          }}
        >
          <Box sx={{ position: "relative", zIndex: 1, display: "flex", alignItems: "center", gap: 2, flexWrap: "wrap" }}>
            <Tooltip title="Click the camera to change the photo">
              <Box sx={{ flexShrink: 0, lineHeight: 0, "& .MuiTypography-root": { display: "none" }, "& .MuiAvatar-root": { border: "2px solid rgba(255,255,255,0.7)" } }}>
                <ImageUpload value={form.photo} onChange={(path) => set("photo", path || "")} type="teacher" size={64} name={fullName} />
              </Box>
            </Tooltip>
            <Box sx={{ flex: 1, minWidth: 200 }}>
              <Box
                onClick={cancel}
                sx={{ display: "inline-flex", alignItems: "center", gap: 0.5, cursor: "pointer", opacity: 0.8, fontSize: 13, fontWeight: 600, "&:hover": { opacity: 1 } }}
              >
                <BackIcon sx={{ fontSize: 16 }} /> Back to profile
              </Box>
              <Typography sx={{ fontSize: { xs: "1.25rem", md: "1.45rem" }, fontWeight: 800, letterSpacing: "-0.3px", lineHeight: 1.2, mt: 0.25 }}>
                {fullName || "Edit teacher"}
              </Typography>
              <Typography sx={{ opacity: 0.75, fontSize: 13 }}>
                {[employeeId, form.designation].filter(Boolean).join(" · ")}
              </Typography>
            </Box>
            <Box sx={{ display: "flex", gap: 1 }}>
              <Button
                onClick={cancel}
                size="small"
                sx={{ color: "white", border: "1px solid rgba(255,255,255,0.4)", borderRadius: "10px", px: 2, "&:hover": { bgcolor: "rgba(255,255,255,0.12)" } }}
              >
                Cancel
              </Button>
              <Button
                variant="contained"
                startIcon={saving ? <CircularProgress size={16} color="inherit" /> : <SaveIcon />}
                onClick={save}
                disabled={saving}
                size="small"
                sx={{ bgcolor: "white", color: "#0d2a5c", fontWeight: 800, borderRadius: "10px", px: 2, boxShadow: "none", "&:hover": { bgcolor: "#eef3ff", boxShadow: "none" } }}
              >
                {saving ? "Saving..." : "Save changes"}
              </Button>
            </Box>
          </Box>
        </Paper>

        <Grid container spacing={3}>
          {/* Section navigation */}
          <Grid size={{ xs: 12, md: 3 }} sx={{ display: { xs: "none", md: "block" } }}>
            <Paper
              elevation={0}
              sx={{ position: "sticky", top: 88, p: 1.25, borderRadius: "18px", border: "1px solid rgba(13,42,92,0.08)", boxShadow: "0 8px 30px rgba(13,42,92,0.06)" }}
            >
              <Typography sx={{ px: 1.25, pt: 0.75, pb: 1, fontSize: 11, fontWeight: 800, letterSpacing: "1px", color: "text.secondary" }}>SECTIONS</Typography>
              {SECTIONS.map((s) => (
                <Box
                  key={s.id}
                  onClick={() => jump(s.id)}
                  sx={{
                    display: "flex",
                    alignItems: "center",
                    gap: 1.25,
                    px: 1.25,
                    py: 1,
                    borderRadius: "12px",
                    cursor: "pointer",
                    fontWeight: 700,
                    fontSize: 14,
                    color: "#334155",
                    transition: "all .18s ease",
                    "& svg": { color: "#1a4a9c" },
                    "&:hover": { bgcolor: "rgba(26,74,156,0.07)", color: "#0d2a5c", transform: "translateX(3px)" },
                    ...(openSection === s.id
                      ? {
                          color: "white !important",
                          background: "linear-gradient(120deg, var(--hero-from), var(--hero-mid))",
                          boxShadow: "0 6px 16px rgba(26,74,156,0.3)",
                          "& svg": { color: "white" },
                          "&:hover": { transform: "none" },
                        }
                      : {}),
                  }}
                >
                  {s.icon}
                  <Box sx={{ flex: 1 }}>{s.label}</Box>
                  {s.id === "subjects" && assignments.length > 0 && (
                    <Box sx={{ fontSize: 11, fontWeight: 800, px: 0.9, borderRadius: "8px", bgcolor: openSection === s.id ? "rgba(255,255,255,0.25)" : "rgba(26,74,156,0.1)" }}>
                      {assignments.length}
                    </Box>
                  )}
                </Box>
              ))}
            </Paper>
          </Grid>

          <Grid size={{ xs: 12, md: 9 }}>
            <Stack spacing={3}>
              <EditSection id="personal" open={openSection === "personal"} onToggle={() => toggle("personal")} title="Personal information" subtitle="Name, birth and identity" icon={<PersonIcon />} delay={0.05}>
                <Grid container spacing={2}>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <TextField label="First Name" fullWidth required value={form.firstName} onChange={(e) => set("firstName", e.target.value)} />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <TextField label="Last Name" fullWidth required value={form.lastName} onChange={(e) => set("lastName", e.target.value)} />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <TextField label="Father's Name" fullWidth value={form.fatherName} onChange={(e) => set("fatherName", e.target.value)} />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <TextField
                      label="CNIC"
                      fullWidth
                      required
                      value={form.cnic}
                      onChange={(e) => set("cnic", maskCNIC(e.target.value))}
                      placeholder="XXXXX-XXXXXXX-X"
                      error={form.cnic.length > 0 && !isValidCNIC(form.cnic)}
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6, md: 4 }}>
                    <FormControl fullWidth>
                      <InputLabel>Gender</InputLabel>
                      <Select value={form.gender} label="Gender" onChange={(e) => set("gender", e.target.value)}>
                        <MenuItem value="MALE">Male</MenuItem>
                        <MenuItem value="FEMALE">Female</MenuItem>
                        <MenuItem value="OTHER">Other</MenuItem>
                      </Select>
                    </FormControl>
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6, md: 4 }}>
                    <TextField label="Date of Birth" type="date" fullWidth InputLabelProps={{ shrink: true }} value={form.dateOfBirth} onChange={(e) => set("dateOfBirth", e.target.value)} />
                  </Grid>
                </Grid>
              </EditSection>

              <EditSection id="contact" open={openSection === "contact"} onToggle={() => toggle("contact")} title="Contact" subtitle="Phone, email and address" icon={<ContactIcon />} delay={0.1}>
                <Grid container spacing={2}>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <TextField label="Phone" fullWidth value={form.phone} onChange={(e) => set("phone", maskPhone(e.target.value))} placeholder="03XX-XXXXXXX" />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <TextField
                      label="Email"
                      type="email"
                      fullWidth
                      value={form.email}
                      onChange={(e) => set("email", e.target.value.toLowerCase())}
                      error={form.email.length > 0 && !isValidEmail(form.email)}
                      helperText={form.email.length > 0 && !isValidEmail(form.email) ? "Check the email address" : " "}
                    />
                  </Grid>
                  <Grid size={{ xs: 12, md: 8 }}>
                    <TextField label="Address" fullWidth multiline minRows={2} value={form.address} onChange={(e) => set("address", e.target.value)} />
                  </Grid>
                  <Grid size={{ xs: 12, md: 4 }}>
                    <TextField label="City" fullWidth value={form.city} onChange={(e) => set("city", e.target.value)} />
                  </Grid>
                </Grid>
              </EditSection>

              <EditSection id="job" open={openSection === "job"} onToggle={() => toggle("job")} title="Job & salary" subtitle="Designation, qualification and monthly pay" icon={<WorkIcon />} delay={0.15}>
                <Grid container spacing={2}>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <Autocomplete
                      freeSolo
                      options={DESIGNATIONS}
                      value={form.designation}
                      onInputChange={(_, v) => set("designation", v)}
                      renderInput={(p) => <TextField {...p} label="Designation" />}
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <TextField label="Joining Date" type="date" fullWidth InputLabelProps={{ shrink: true }} value={form.joiningDate} onChange={(e) => set("joiningDate", e.target.value)} />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6, md: 4 }}>
                    <TextField label="Qualification" fullWidth value={form.qualification} onChange={(e) => set("qualification", e.target.value)} placeholder="e.g. M.Sc, B.Ed" />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6, md: 4 }}>
                    <TextField label="Specialization" fullWidth value={form.specialization} onChange={(e) => set("specialization", e.target.value)} placeholder="e.g. Mathematics" />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6, md: 4 }}>
                    <TextField
                      label="Experience"
                      fullWidth
                      value={form.experience}
                      onChange={(e) => set("experience", e.target.value.replace(/\D/g, "").slice(0, 2))}
                      InputProps={{ endAdornment: <InputAdornment position="end">years</InputAdornment> }}
                    />
                  </Grid>
                  <Grid size={{ xs: 12 }}>
                    <SubHeading>Monthly salary</SubHeading>
                  </Grid>
                  {(
                    [
                      ["basicSalary", "Basic salary"],
                      ["allowances", "Allowances"],
                      ["deductions", "Deductions"],
                    ] as const
                  ).map(([k, l]) => (
                    <Grid key={k} size={{ xs: 12, sm: 4 }}>
                      <TextField
                        label={l}
                        fullWidth
                        value={form[k]}
                        onChange={(e) => set(k, e.target.value.replace(/[^\d.]/g, ""))}
                        InputProps={{ startAdornment: <InputAdornment position="start">PKR</InputAdornment> }}
                      />
                    </Grid>
                  ))}
                  <Grid size={{ xs: 12 }}>
                    <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", px: 2, py: 1.25, borderRadius: "12px", bgcolor: "rgba(26,74,156,0.06)" }}>
                      <Typography sx={{ fontWeight: 700, color: "#334155" }}>Net monthly pay</Typography>
                      <Typography sx={{ fontWeight: 800, color: "#0d2a5c", fontSize: "1.1rem" }}>PKR {net.toLocaleString("en-PK")}</Typography>
                    </Box>
                  </Grid>
                </Grid>
              </EditSection>

              <EditSection id="bank" open={openSection === "bank"} onToggle={() => toggle("bank")} title="Bank" subtitle="Where the salary is paid (optional)" icon={<BankIcon />} delay={0.2}>
                <Grid container spacing={2}>
                  <Grid size={{ xs: 12, sm: 4 }}>
                    <TextField label="Bank name" fullWidth value={form.bankName} onChange={(e) => set("bankName", e.target.value)} placeholder="e.g. HBL" />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 4 }}>
                    <TextField label="Account number / IBAN" fullWidth value={form.bankAccountNo} onChange={(e) => set("bankAccountNo", e.target.value.toUpperCase())} />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 4 }}>
                    <TextField label="Branch" fullWidth value={form.bankBranch} onChange={(e) => set("bankBranch", e.target.value)} />
                  </Grid>
                </Grid>
              </EditSection>

              <EditSection
                id="subjects"
                open={openSection === "subjects"}
                onToggle={() => toggle("subjects")}
                title="Classes & subjects"
                subtitle={assignments.length ? `${assignments.length} subject${assignments.length > 1 ? "s" : ""} in ${byClass.length} class${byClass.length > 1 ? "es" : ""}` : "What this teacher teaches"}
                icon={<SubjectsIcon />}
                delay={0.25}
              >
                <Autocomplete
                  options={classes}
                  getOptionLabel={(o) => o?.name ?? ""}
                  value={pickClass}
                  onChange={(_, v) => setPickClass(v)}
                  renderInput={(p) => <TextField {...p} label="Choose a class to add subjects" placeholder="Search classes..." />}
                />
                {pickClass && (
                  <Box sx={{ mt: 2, p: 2, borderRadius: "14px", border: "1px dashed rgba(26,74,156,0.35)", bgcolor: "#f7f9fd", animation: `${fadeUp} .25s ease both` }}>
                    <Typography sx={{ fontWeight: 800, color: "#0d2a5c", mb: 1 }}>{pickClass.name}: tap a subject to add or remove it</Typography>
                    {(pickClass.subjects ?? []).length === 0 ? (
                      <Typography variant="body2" color="text.secondary">
                        This class has no subjects yet. Add them in Classes.
                      </Typography>
                    ) : (
                      <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
                        {(pickClass.subjects ?? []).map((s) => {
                          const on = has(pickClass.id, s.id);
                          const other = taken.get(`${pickClass.id}|${s.id}`);
                          return (
                            <Tooltip key={s.id} title={other && !on ? `Taught by ${other}` : ""}>
                              <span>
                                <Chip
                                  label={s.name}
                                  onClick={() => toggleSubject(pickClass, s)}
                                  disabled={!!other && !on}
                                  color={on ? "primary" : "default"}
                                  variant={on ? "filled" : "outlined"}
                                  sx={{ fontWeight: 700, borderRadius: "10px" }}
                                />
                              </span>
                            </Tooltip>
                          );
                        })}
                      </Box>
                    )}
                  </Box>
                )}

                <Box sx={{ mt: 2.5 }}>
                  <SubHeading>Teaching now</SubHeading>
                  {byClass.length === 0 ? (
                    <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5 }}>
                      No subjects yet. Choose a class above.
                    </Typography>
                  ) : (
                    <Grid container spacing={1.5} sx={{ mt: 0.5 }}>
                      {byClass.map(([classId, g]) => (
                        <Grid key={classId} size={{ xs: 12, sm: 6 }}>
                          <Box sx={{ p: 1.5, borderRadius: "14px", border: "1px solid rgba(13,42,92,0.1)", bgcolor: "white", height: "100%" }}>
                            <Typography sx={{ fontWeight: 800, color: "#0d2a5c", mb: 1, fontSize: 14 }}>{g.name}</Typography>
                            <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.75 }}>
                              {g.items.map((a) => (
                                <Chip
                                  key={a.subjectId}
                                  size="small"
                                  label={a.subjectName}
                                  onDelete={() => setAssignments(assignments.filter((x) => !(x.classId === a.classId && x.subjectId === a.subjectId)))}
                                  sx={{ fontWeight: 700, bgcolor: "rgba(26,74,156,0.08)", color: "#1a4a9c", borderRadius: "8px" }}
                                />
                              ))}
                            </Box>
                          </Box>
                        </Grid>
                      ))}
                    </Grid>
                  )}
                </Box>
              </EditSection>
            </Stack>
          </Grid>
        </Grid>

        {/* Unsaved changes */}
        {isDirty && (
          <Paper
            elevation={0}
            sx={{
              position: "fixed",
              bottom: 24,
              left: "50%",
              transform: "translateX(-50%)",
              zIndex: 1200,
              display: "flex",
              alignItems: "center",
              gap: 1.5,
              px: 2,
              py: 1.25,
              borderRadius: "16px",
              bgcolor: "rgba(255,255,255,0.92)",
              backdropFilter: "blur(10px)",
              border: "1px solid rgba(13,42,92,0.1)",
              boxShadow: "0 16px 40px rgba(13,42,92,0.18)",
              animation: `${fadeUp} .3s ease both`,
            }}
          >
            <Box sx={{ width: 8, height: 8, borderRadius: "50%", bgcolor: "#f59e0b", boxShadow: "0 0 0 4px rgba(245,158,11,0.2)" }} />
            <Typography variant="body2" sx={{ fontWeight: 700, color: "#334155", display: { xs: "none", sm: "block" } }}>
              You have unsaved changes
            </Typography>
            <Button onClick={cancel} sx={{ borderRadius: "10px" }}>
              Cancel
            </Button>
            <Button
              variant="contained"
              startIcon={saving ? <CircularProgress size={16} color="inherit" /> : <SaveIcon />}
              onClick={save}
              disabled={saving}
              sx={{ borderRadius: "10px", px: 2.5, fontWeight: 800, background: "linear-gradient(120deg, var(--hero-from), var(--hero-mid))", boxShadow: "0 8px 20px rgba(26,74,156,0.3)" }}
            >
              {saving ? "Saving..." : "Save changes"}
            </Button>
          </Paper>
        )}
      </Box>
    </MainLayout>
  );
}

const fadeUp = keyframes`
  from { opacity: 0; transform: translateY(12px); }
  to { opacity: 1; transform: translateY(0); }
`;

function EditSection({
  id,
  title,
  subtitle,
  icon,
  delay = 0,
  open,
  onToggle,
  children,
}: {
  id: string;
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  delay?: number;
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  return (
    <Paper
      id={id}
      elevation={0}
      sx={{
        scrollMarginTop: 90,
        borderRadius: "20px",
        border: open ? "1px solid rgba(26,74,156,0.25)" : "1px solid rgba(13,42,92,0.08)",
        boxShadow: open ? "0 14px 36px rgba(13,42,92,0.1)" : "0 4px 16px rgba(13,42,92,0.05)",
        overflow: "hidden",
        transition: "border-color .2s ease, box-shadow .2s ease",
        animation: `${fadeUp} .45s ease ${delay}s both`,
      }}
    >
      <Box
        role="button"
        aria-expanded={open}
        onClick={onToggle}
        sx={{
          display: "flex",
          alignItems: "center",
          gap: 1.5,
          px: 3,
          py: 2,
          cursor: "pointer",
          userSelect: "none",
          borderBottom: open ? "1px solid rgba(13,42,92,0.07)" : "1px solid transparent",
          background: open ? "linear-gradient(180deg, #f7f9fd, #ffffff)" : "white",
          transition: "background .2s ease",
          "&:hover": { background: "#f7f9fd" },
        }}
      >
        <Box
          sx={{
            width: 40,
            height: 40,
            borderRadius: "12px",
            display: "grid",
            placeItems: "center",
            color: "white",
            background: "linear-gradient(120deg, var(--hero-from), var(--hero-to))",
            boxShadow: "0 6px 14px rgba(26,74,156,0.25)",
          }}
        >
          {icon}
        </Box>
        <Box>
          <Typography sx={{ fontWeight: 800, color: "#0d2a5c", fontSize: "1.05rem", lineHeight: 1.2 }}>{title}</Typography>
          <Typography variant="caption" color="text.secondary">
            {subtitle}
          </Typography>
        </Box>
        <Box
          sx={{
            ml: "auto",
            width: 32,
            height: 32,
            borderRadius: "10px",
            display: "grid",
            placeItems: "center",
            color: open ? "white" : "#1a4a9c",
            bgcolor: open ? "#1a4a9c" : "rgba(26,74,156,0.08)",
            transform: open ? "rotate(180deg)" : "none",
            transition: "all .25s ease",
          }}
        >
          <ExpandIcon fontSize="small" />
        </Box>
      </Box>
      <Collapse in={open} timeout={280}>
        <Box sx={{ p: 3 }}>{children}</Box>
      </Collapse>
    </Paper>
  );
}

function SubHeading({ children }: { children: React.ReactNode }) {
  return (
    <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, mt: 0.5 }}>
      <Typography sx={{ fontSize: 11, fontWeight: 800, letterSpacing: "1px", color: "text.secondary", textTransform: "uppercase" }}>{children}</Typography>
      <Box sx={{ flex: 1, height: "1px", bgcolor: "rgba(13,42,92,0.1)" }} />
    </Box>
  );
}
