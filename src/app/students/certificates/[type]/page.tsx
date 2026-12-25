"use client";

// Certificate builder: pick students by class / section / search, adjust the
// wording and emblem, preview, then print one certificate per student.

import { use, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Alert,
  Autocomplete,
  Avatar,
  Box,
  Button,
  Checkbox,
  Chip,
  CircularProgress,
  Divider,
  FormControlLabel,
  InputAdornment,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Typography,
  alpha,
} from "@mui/material";
import { ArrowBack as BackIcon, Print as PrintIcon, Search as SearchIcon } from "@mui/icons-material";
import { toast } from "sonner";
import MainLayout from "@/components/layout/MainLayout";
import { useAcademicSession } from "@/components/providers/AcademicSessionProvider";
import { certById, EMBLEM_ICONS, POSITIONS, SPORTS } from "@/components/certificates/catalog";
import { CertDetails, CertificateView, CertStudent } from "@/components/certificates/Certificates";
import { LEAVING_REASONS } from "@/components/students/StudentProgressDialogs";
import DesignPanel from "@/components/certificates/DesignPanel";
import { defaultDesign, withDefaults, type CertDesign } from "@/components/certificates/design";
import { usePermissions } from "@/hooks/usePermissions";
import { Permission } from "@/lib/permissions";

interface ListStudent {
  id: string;
  registrationNo: string;
  firstName: string;
  lastName: string;
  fatherName?: string;
  photo?: string | null;
  status: string;
  class?: { id: string; name: string } | null;
  section?: { id: string; name: string } | null;
}

const today = () => new Date().toISOString().split("T")[0];
const SAMPLE: CertStudent = {
  id: "sample",
  registrationNo: "AHPS-S-2026-001",
  firstName: "Student",
  lastName: "Name",
  fatherName: "Father Name",
  motherName: "Mother Name",
  gender: "MALE",
  className: "Class 5",
  sectionName: "A",
  sessionName: "2026-27",
  dateOfBirth: "2015-04-12",
  admissionDate: "2021-04-01",
};

export default function CertificateBuilderPage({ params }: { params: Promise<{ type: string }> }) {
  const { type: typeId } = use(params);
  const router = useRouter();
  const type = certById(typeId);
  const { selectedSession } = useAcademicSession();
  const isFormal = type?.layout !== "award";

  // ── Students ────────────────────────────────────────────────────────────
  const [students, setStudents] = useState<ListStudent[]>([]);
  const [loadingStudents, setLoadingStudents] = useState(true);
  const [status, setStatus] = useState(typeId === "leaving" ? "TRANSFERRED" : "ACTIVE");
  const [classIds, setClassIds] = useState<string[]>([]);
  const [sectionIds, setSectionIds] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const preselect = useRef<string[] | null>(null);
  // First 10 students by default; "Load all" (or choosing classes) loads more
  const [showAll, setShowAll] = useState(false);
  const [total, setTotal] = useState(0);
  const [allClasses, setAllClasses] = useState<{ id: string; name: string; sections: { id: string; name: string }[] }[]>([]);
  useEffect(() => {
    fetch("/api/classes")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setAllClasses(d?.classes || d?.data || []))
      .catch(() => undefined);
  }, []);

  // ── Wording ─────────────────────────────────────────────────────────────
  const [details, setDetails] = useState<CertDetails>(() => ({
    event: type?.defaultEvent ?? "",
    position: type?.defaultPosition ?? "",
    sport: SPORTS[0].name,
    icon: type?.icon ?? "trophy",
    text: type?.defaultText ?? "",
    date: today(),
    leftSignTitle: type?.layout === "leaving" || type?.layout === "birth" ? "Office Clerk" : "Class Teacher",
    leftSignName: "",
    rightSignTitle: "Principal",
    rightSignName: "",
    leavingDate: today(),
    reason: LEAVING_REASONS[0],
    conduct: "Good",
    remarks: "",
    showDues: true,
  }));
  const set = (patch: Partial<CertDetails>) => setDetails((d) => ({ ...d, ...patch }));

  // ── Design (saved per certificate type) ─────────────────────────────────
  const { can } = usePermissions();
  const canSaveDesign = can(Permission.UPDATE_STUDENT) || can(Permission.MANAGE_SETTINGS);
  const [design, setDesign] = useState<CertDesign | null>(() => (type ? defaultDesign(type) : null));
  const [savedDesign, setSavedDesign] = useState<string>("");
  const [savingDesign, setSavingDesign] = useState(false);
  useEffect(() => {
    if (!type) return;
    let live = true;
    fetch("/api/certificate-designs")
      .then((r) => (r.ok ? r.json() : { data: {} }))
      .then((d: { data?: Record<string, Partial<CertDesign>> }) => {
        if (!live) return;
        const saved = withDefaults(type, d.data?.[type.id]);
        setDesign(saved);
        setSavedDesign(JSON.stringify(saved));
      })
      .catch(() => live && setSavedDesign(JSON.stringify(defaultDesign(type))));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [typeId]);
  const designDirty = !!design && JSON.stringify(design) !== savedDesign;
  const changeDesign = (patch: Partial<CertDesign>) => setDesign((d) => (d ? { ...d, ...patch } : d));
  const saveDesign = async () => {
    if (!design || !type) return;
    setSavingDesign(true);
    try {
      const res = await fetch("/api/certificate-designs", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ typeId: type.id, design }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error || "Could not save the design");
      setSavedDesign(JSON.stringify(design));
      toast.success(`Saved: every ${type.title} will print with this design`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save the design");
    } finally {
      setSavingDesign(false);
    }
  };
  const resetDesign = async () => {
    if (!type) return;
    const d = defaultDesign(type);
    setDesign(d);
    if (!canSaveDesign) return;
    const res = await fetch(`/api/certificate-designs?typeId=${type.id}`, { method: "DELETE" }).catch(() => null);
    if (res?.ok) {
      setSavedDesign(JSON.stringify(d));
      toast.success("Back to the built-in design");
    }
  };

  // Pre-filled from the profile (?students=id&leavingDate=&reason=)
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const ids = q.get("students")?.split(",").filter(Boolean) ?? [];
    if (ids.length) {
      preselect.current = ids;
      setStatus("");
    }
    if (q.get("leavingDate")) set({ leavingDate: q.get("leavingDate")! });
    if (q.get("reason")) set({ reason: q.get("reason")! });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Students opened from a profile (?students=...) are loaded by id and ticked
  const [pinned, setPinned] = useState<ListStudent[]>([]);
  useEffect(() => {
    const ids = preselect.current;
    if (!ids?.length) return;
    preselect.current = null;
    fetch("/api/certificates", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: typeId, studentIds: ids }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        const list: ListStudent[] = (d?.students ?? []).map((s: CertStudent) => ({
          id: s.id,
          registrationNo: s.registrationNo,
          firstName: s.firstName,
          lastName: s.lastName,
          fatherName: s.fatherName ?? undefined,
          status: "",
          class: s.className ? { id: "", name: s.className } : null,
          section: s.sectionName ? { id: "", name: s.sectionName } : null,
        }));
        setPinned(list);
        setSelected(list.map((s) => s.id));
      })
      .catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [typeId]);

  const loadStudents = useCallback(async () => {
    setLoadingStudents(true);
    try {
      // Whole classes load fully once chosen; otherwise the first 10 unless "Load all"
      const full = showAll || classIds.length > 0;
      const q = new URLSearchParams({ limit: full ? "5000" : "10", page: "1", sortBy: "firstName", sortOrder: "asc" });
      if (status) q.set("status", status);
      if (selectedSession?.id) q.set("academicYearId", selectedSession.id);
      if (search.trim()) q.set("search", search.trim());
      if (classIds.length === 1) q.set("classId", classIds[0]);
      if (classIds.length === 1 && sectionIds.length === 1) q.set("sectionId", sectionIds[0]);
      const res = await fetch(`/api/students?${q}`);
      const d = await res.json();
      setStudents(d.data ?? []);
      setTotal(d.pagination?.total ?? (d.data ?? []).length);
    } catch {
      toast.error("Could not load students");
    } finally {
      setLoadingStudents(false);
    }
  }, [status, selectedSession?.id, showAll, classIds, sectionIds, search]);

  useEffect(() => {
    const t = setTimeout(() => void loadStudents(), 300);
    return () => clearTimeout(t);
  }, [loadStudents]);

  const classes = useMemo(
    () =>
      allClasses
        .map((c) => ({ id: c.id, name: c.name, sections: new Map(c.sections.map((s) => [s.id, s.name])) }))
        .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })),
    [allClasses]
  );
  const sectionOptions = classes
    .filter((c) => classIds.includes(c.id))
    .flatMap((c) => [...c.sections.entries()].map(([id, name]) => ({ id, label: `${c.name} · ${name}` })));

  const shown = [...pinned.filter((p) => !students.some((s) => s.id === p.id)), ...students].filter((s) => {
    if (pinned.some((p) => p.id === s.id)) return true;
    if (classIds.length && !classIds.includes(s.class?.id ?? "")) return false;
    if (sectionIds.length && !sectionIds.includes(s.section?.id ?? "")) return false;
    if (search) {
      const t = `${s.firstName} ${s.lastName} ${s.registrationNo} ${s.fatherName ?? ""}`.toLowerCase();
      if (!t.includes(search.toLowerCase())) return false;
    }
    return true;
  });
  const selectedSet = new Set(selected);
  const allShownSelected = shown.length > 0 && shown.every((s) => selectedSet.has(s.id));
  const toggle = (id: string) => setSelected((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const toggleAllShown = () =>
    setSelected((p) => (allShownSelected ? p.filter((id) => !shown.some((s) => s.id === id)) : [...p, ...shown.map((s) => s.id).filter((id) => !p.includes(id))]));

  // ── Preview (first selected student) ────────────────────────────────────
  const [previewStudent, setPreviewStudent] = useState<CertStudent>(SAMPLE);
  useEffect(() => {
    const first = selected[0];
    if (!first) {
      setPreviewStudent(SAMPLE);
      return;
    }
    const t = setTimeout(async () => {
      const res = await fetch("/api/certificates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: typeId, studentIds: [first] }),
      });
      const d = await res.json().catch(() => null);
      if (res.ok && d?.students?.[0]) setPreviewStudent(d.students[0]);
    }, 200);
    return () => clearTimeout(t);
  }, [selected, typeId]);

  const previewBox = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.5);
  useEffect(() => {
    const el = previewBox.current;
    if (!el) return;
    const pageWidthPx = (isFormal ? 210 : 297) * 3.7795;
    const ro = new ResizeObserver(() => setScale(Math.min(1, el.clientWidth / pageWidthPx)));
    ro.observe(el);
    return () => ro.disconnect();
  }, [isFormal]);

  // ── Print ───────────────────────────────────────────────────────────────
  const [printing, setPrinting] = useState(false);
  const [printData, setPrintData] = useState<{ students: CertStudent[]; numbers: Record<string, string> } | null>(null);
  const print = async () => {
    if (selected.length === 0) {
      toast.error("Select at least one student");
      return;
    }
    setPrinting(true);
    try {
      const res = await fetch("/api/certificates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: typeId, studentIds: selected, issue: true, title: type?.title }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Could not prepare the certificates");
      setPrintData({ students: d.students, numbers: d.numbers ?? {} });
      // Let the pages and fonts render, then open the print dialog
      setTimeout(() => {
        window.print();
        setPrinting(false);
      }, 700);
    } catch (e) {
      toast.error((e as Error).message);
      setPrinting(false);
    }
  };

  if (!type) {
    return (
      <MainLayout>
        <Box sx={{ p: 3 }}>
          <Alert severity="error">Unknown certificate.</Alert>
          <Button sx={{ mt: 2 }} onClick={() => router.push("/students/certificates")}>
            All certificates
          </Button>
        </Box>
      </MainLayout>
    );
  }

  const pageW = isFormal ? 210 : 297;
  const pageH = isFormal ? 297 : 210;

  return (
    <MainLayout>
      <Box sx={{ p: { xs: 2, md: 3 } }}>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 2, flexWrap: "wrap" }}>
          <Button startIcon={<BackIcon />} onClick={() => router.push("/students/certificates")}>
            Certificates
          </Button>
          <Typography variant="h5" fontWeight={800} sx={{ flex: 1, color: type.theme.primary }}>
            {type.title}
          </Typography>
          <Button
            variant="contained"
            size="large"
            startIcon={printing ? <CircularProgress size={18} color="inherit" /> : <PrintIcon />}
            onClick={print}
            disabled={printing || selected.length === 0}
            sx={{ bgcolor: type.theme.primary, "&:hover": { bgcolor: alpha(type.theme.primary, 0.85) } }}
          >
            Print {selected.length || ""} certificate{selected.length === 1 ? "" : "s"}
          </Button>
        </Box>

        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", lg: "360px 1fr" }, gap: 3, alignItems: "start" }}>
          {/* Left: students + wording */}
          <Stack spacing={2.5}>
            <Paper sx={{ p: 2, borderRadius: 3 }}>
              <Typography variant="subtitle1" fontWeight={700} gutterBottom>
                1. Students
              </Typography>
              <Stack spacing={1.25}>
                <TextField select size="small" label="Status" value={status} onChange={(e) => setStatus(e.target.value)}>
                  <MenuItem value="ACTIVE">Current students</MenuItem>
                  <MenuItem value="TRANSFERRED">Left / transferred</MenuItem>
                  <MenuItem value="GRADUATED">Graduated</MenuItem>
                  <MenuItem value="">All (not archived)</MenuItem>
                </TextField>
                <Autocomplete
                  multiple
                  size="small"
                  options={classes}
                  getOptionLabel={(o) => o.name}
                  value={classes.filter((c) => classIds.includes(c.id))}
                  onChange={(_, v) => {
                    setClassIds(v.map((c) => c.id));
                    setSectionIds((p) => p.filter((id) => v.some((c) => c.sections.has(id))));
                  }}
                  renderInput={(p) => <TextField {...p} label="Classes" placeholder={classIds.length ? "" : "All classes"} />}
                />
                {sectionOptions.length > 0 && (
                  <Autocomplete
                    multiple
                    size="small"
                    options={sectionOptions}
                    getOptionLabel={(o) => o.label}
                    value={sectionOptions.filter((o) => sectionIds.includes(o.id))}
                    onChange={(_, v) => setSectionIds(v.map((o) => o.id))}
                    renderInput={(p) => <TextField {...p} label="Sections" placeholder={sectionIds.length ? "" : "All sections"} />}
                  />
                )}
                <TextField
                  size="small"
                  placeholder="Search name, reg. no, father"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  InputProps={{
                    startAdornment: (
                      <InputAdornment position="start">
                        <SearchIcon fontSize="small" />
                      </InputAdornment>
                    ),
                  }}
                />
              </Stack>
              <Box sx={{ display: "flex", alignItems: "center", mt: 1 }}>
                <FormControlLabel
                  control={<Checkbox size="small" checked={allShownSelected} indeterminate={!allShownSelected && shown.some((s) => selectedSet.has(s.id))} onChange={toggleAllShown} />}
                  label={<Typography variant="body2">Select all shown ({shown.length})</Typography>}
                  sx={{ flex: 1 }}
                />
                <Chip size="small" color="primary" label={`${selected.length} selected`} onDelete={selected.length ? () => setSelected([]) : undefined} />
              </Box>
              <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", mb: 1 }}>
                <Typography variant="caption" color="text.secondary">
                  {loadingStudents ? "Loading…" : `Showing ${students.length} of ${total} student${total === 1 ? "" : "s"}`}
                </Typography>
                {students.length < total ? (
                  <Button size="small" onClick={() => setShowAll(true)} disabled={loadingStudents}>
                    Load all {total}
                  </Button>
                ) : showAll ? (
                  <Button size="small" onClick={() => setShowAll(false)}>
                    Show first 10
                  </Button>
                ) : null}
              </Box>
              <Paper variant="outlined" sx={{ maxHeight: 330, overflow: "auto", borderRadius: 2 }}>
                {loadingStudents ? (
                  <Box sx={{ display: "flex", justifyContent: "center", py: 4 }}>
                    <CircularProgress size={26} />
                  </Box>
                ) : shown.length === 0 ? (
                  <Typography variant="body2" color="text.secondary" sx={{ p: 2, textAlign: "center" }}>
                    No students match.
                  </Typography>
                ) : (
                  <List dense disablePadding>
                    {shown.map((s) => (
                      <ListItemButton key={s.id} onClick={() => toggle(s.id)} selected={selectedSet.has(s.id)}>
                        <ListItemIcon sx={{ minWidth: 34 }}>
                          <Checkbox size="small" edge="start" checked={selectedSet.has(s.id)} tabIndex={-1} disableRipple />
                        </ListItemIcon>
                        <Avatar src={s.photo || undefined} sx={{ width: 28, height: 28, mr: 1, fontSize: 12 }}>
                          {s.firstName?.[0]}
                        </Avatar>
                        <ListItemText
                          primary={`${s.firstName} ${s.lastName ?? ""}`.trim()}
                          secondary={`${s.class?.name ?? "No class"}${s.section ? ` · ${s.section.name}` : ""} · ${s.registrationNo}`}
                          primaryTypographyProps={{ fontWeight: 600, fontSize: 14 }}
                        />
                      </ListItemButton>
                    ))}
                  </List>
                )}
              </Paper>
            </Paper>

            <Paper sx={{ p: 2, borderRadius: 3 }}>
              <Typography variant="subtitle1" fontWeight={700} gutterBottom>
                2. Details
              </Typography>
              <Stack spacing={1.5}>
                {type.showSport && (
                  <Autocomplete
                    freeSolo
                    size="small"
                    options={SPORTS.map((s) => s.name)}
                    value={details.sport}
                    onInputChange={(_, v) => {
                      const sp = SPORTS.find((s) => s.name === v);
                      set({ sport: v, ...(sp ? { icon: sp.icon } : {}) });
                    }}
                    renderInput={(p) => <TextField {...p} label="Sport (choose or type)" />}
                  />
                )}
                {type.showEvent && <TextField size="small" label="Event / competition" value={details.event} onChange={(e) => set({ event: e.target.value })} helperText="{year} becomes the year" />}
                {type.showPosition && (
                  <Autocomplete
                    freeSolo
                    size="small"
                    options={POSITIONS}
                    value={details.position}
                    onInputChange={(_, v) => set({ position: v })}
                    renderInput={(p) => <TextField {...p} label="Position / award" />}
                  />
                )}
                {!isFormal && (
                  <TextField select size="small" label="Emblem" value={details.icon} onChange={(e) => set({ icon: e.target.value })}>
                    {Object.entries(EMBLEM_ICONS).map(([k, v]) => (
                      <MenuItem key={k} value={k}>
                        <Box sx={{ display: "flex", alignItems: "center", gap: 1.25, "& svg": { fontSize: 20, color: type.theme.primary } }}>
                          {v.icon}
                          {v.label}
                        </Box>
                      </MenuItem>
                    ))}
                  </TextField>
                )}
                {type.layout === "birth" && (
                  <TextField size="small" label="Remarks (optional)" value={details.remarks} onChange={(e) => set({ remarks: e.target.value })} />
                )}
                {isFormal && type.layout !== "birth" && (
                  <>
                    <TextField type="date" size="small" label={type.layout === "leaving" ? "Date of leaving" : "Studied until (leave empty if still studying)"} value={details.leavingDate} onChange={(e) => set({ leavingDate: e.target.value })} InputLabelProps={{ shrink: true }} />
                    {type.layout === "leaving" && (
                      <Autocomplete freeSolo size="small" options={LEAVING_REASONS.filter((r) => r !== "Other")} value={details.reason} onInputChange={(_, v) => set({ reason: v })} renderInput={(p) => <TextField {...p} label="Reason for leaving" />} />
                    )}
                    <Autocomplete freeSolo size="small" options={["Excellent", "Very Good", "Good", "Satisfactory"]} value={details.conduct} onInputChange={(_, v) => set({ conduct: v })} renderInput={(p) => <TextField {...p} label="Conduct" />} />
                    {type.layout === "leaving" && (
                      <FormControlLabel control={<Checkbox size="small" checked={details.showDues} onChange={(e) => set({ showDues: e.target.checked })} />} label={<Typography variant="body2">Show fee dues status</Typography>} />
                    )}
                    <TextField size="small" label="Remarks (optional)" value={details.remarks} onChange={(e) => set({ remarks: e.target.value })} />
                  </>
                )}
                <TextField
                  size="small"
                  label="Certificate text"
                  multiline
                  minRows={3}
                  value={details.text}
                  onChange={(e) => set({ text: e.target.value })}
                  helperText="Words in {braces} are filled in: {name}, {class}, {event}, {position}, {sport}, {he}/{his}/{him}"
                />
                <TextField type="date" size="small" label="Date of issue" value={details.date} onChange={(e) => set({ date: e.target.value })} InputLabelProps={{ shrink: true }} />
                <Divider />
                {type.layout !== "character" && (
                  <Box sx={{ display: "flex", gap: 1 }}>
                    <TextField size="small" label="Left signature" value={details.leftSignTitle} onChange={(e) => set({ leftSignTitle: e.target.value })} />
                    <TextField size="small" label="Name (optional)" value={details.leftSignName} onChange={(e) => set({ leftSignName: e.target.value })} />
                  </Box>
                )}
                <Box sx={{ display: "flex", gap: 1 }}>
                  <TextField size="small" label="Right signature" value={details.rightSignTitle} onChange={(e) => set({ rightSignTitle: e.target.value })} />
                  <TextField size="small" label="Name (optional)" value={details.rightSignName} onChange={(e) => set({ rightSignName: e.target.value })} />
                </Box>
              </Stack>
            </Paper>

            {design && (
              <DesignPanel type={type} design={design} onChange={changeDesign} onSave={saveDesign} onReset={resetDesign} saving={savingDesign} dirty={designDirty} canSave={canSaveDesign} />
            )}
          </Stack>

          {/* Right: preview */}
          <Paper sx={{ p: 2, borderRadius: 3, position: { lg: "sticky" }, top: { lg: 88 } }}>
            <Box sx={{ display: "flex", alignItems: "center", mb: 1.5 }}>
              <Typography variant="subtitle1" fontWeight={700} sx={{ flex: 1 }}>
                Preview {selected.length ? `(${previewStudent.firstName} ${previewStudent.lastName})` : "(sample)"}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Print on A4 {isFormal ? "portrait" : "landscape"} · Margins: None
              </Typography>
            </Box>
            <Box ref={previewBox} sx={{ width: "100%" }}>
              <Box sx={{ width: `calc(${pageW}mm * ${scale})`, height: `calc(${pageH}mm * ${scale})`, mx: "auto", boxShadow: "0 10px 30px rgba(0,0,0,0.15)", overflow: "hidden" }}>
                <Box sx={{ width: `${pageW}mm`, height: `${pageH}mm`, transform: `scale(${scale})`, transformOrigin: "top left" }}>
                  <CertificateView type={type} student={previewStudent} details={details} design={design} />
                </Box>
              </Box>
            </Box>
          </Paper>
        </Box>

        {/* Print pages (hidden on screen) */}
        {printData && (
          <Box className="print-target cert-print" sx={{ display: "none" }}>
            {printData.students.map((s) => (
              <CertificateView key={s.id} type={type} student={s} details={details} number={printData.numbers[s.id]} design={design} />
            ))}
          </Box>
        )}
      </Box>
    </MainLayout>
  );
}
