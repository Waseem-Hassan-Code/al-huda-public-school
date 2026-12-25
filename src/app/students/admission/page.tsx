"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import {
  Box,
  Collapse,
  Typography,
  Paper,
  DialogActions,
  ToggleButton,
  ToggleButtonGroup,
  Button,
  TextField,
  Grid,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  FormHelperText,
  IconButton,
  Divider,
  Alert,
  AlertTitle,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Checkbox,
  CircularProgress,
  FormControlLabel,
  Chip,
  Avatar,
  Stack,
  List,
  ListItem,
  ListItemAvatar,
  ListItemText,
  InputAdornment,
  Tooltip,
  ClickAwayListener,
  Popper,
  Fade,
  Dialog,
  DialogTitle,
  DialogContent,
} from "@mui/material";
import {
  ArrowBack as BackIcon,
  ArrowForward as NextIcon,
  Save as SaveIcon,
  Warning as WarningIcon,
  CheckCircle as CheckCircleIcon,
  Search as SearchIcon,
  OpenInNew as OpenInNewIcon,
  FamilyRestroom as FamilyIcon,
  AccountBalance as OpenBalanceIcon,
  PersonAdd as PersonAddIcon,
  Delete as DeleteIcon,
  EditNote as DraftIcon,
  CloudDone as SavedIcon,
  Person as StepStudentIcon,
  School as StepAcademicIcon,
  FamilyRestroom as StepGuardianIcon,
  ContactPhone as StepContactIcon,
  Payments as StepFeeIcon,
  FactCheck as StepReviewIcon,
  Check as StepDoneIcon,
  Print as PrintIcon,
  ExpandMore as ExpandMoreIcon,
} from "@mui/icons-material";
import { alpha } from "@mui/material/styles";

const STEP_ICONS = [StepStudentIcon, StepAcademicIcon, StepGuardianIcon, StepContactIcon, StepFeeIcon, StepReviewIcon];
const NAVY = "#0d2a5c";
const BLUE = "#1a4a9c";
import MainLayout from "@/components/layout/MainLayout";
import ImageUpload from "@/components/common/ImageUpload";
import {
  formatCurrency,
  maskCNIC,
  maskPhone,
  isValidCNIC,
  capitalizeFirst,
  formatDateTime,
} from "@/lib/utils";
import { toast } from "sonner";
import { useAcademicSession, sessionStatus } from "@/components/providers/AcademicSessionProvider";

const steps = [
  "Student Information",
  "Academic Details",
  "Guardian Information",
  "Contact Details",
  "Fee Structure",
  "Review & Submit",
];

// Short description under each step's title
const STEP_INFO = [
  "Name, date of birth, B-Form and personal details",
  "Session, class, section and admission date",
  "Father / guardian details, CNIC and family",
  "Phone, email and home address of the family",
  "Monthly or session fee, extra fees and previous balance",
  "Check everything, then submit the admission",
];

interface SimilarStudent {
  id: string;
  registrationNo: string;
  firstName: string;
  lastName: string;
  photo?: string;
  class?: { id: string; name: string };
  section?: { id: string; name: string };
  status: string;
}

// A family found by guardian name (not linked until the user chooses it)
interface FamilyCandidate {
  key: string;
  parentId: string | null;
  name: string;
  cnic?: string | null;
  phone?: string | null;
  relation?: string | null;
  students: SimilarStudent[];
}

interface LinkedFamily {
  key: string;
  name: string;
  relation: string;
  children: string;
}

const RELATION_LABEL: Record<string, string> = {
  FATHER: "Father",
  MOTHER: "Mother",
  BROTHER: "Brother",
  SISTER: "Sister",
  UNCLE: "Uncle",
  AUNT: "Aunt",
  GRANDFATHER: "Grandfather",
  GRANDMOTHER: "Grandmother",
};
const relationLabel = (r?: string | null) => (r && RELATION_LABEL[r.toUpperCase()]) || "Guardian";
const joinNames = (n: string[]) => (n.length <= 1 ? n.join("") : `${n.slice(0, -1).join(", ")} and ${n[n.length - 1]}`);
const childrenText = (c: FamilyCandidate) =>
  joinNames(
    c.students.map(
      (s) => `${s.firstName} ${s.lastName ?? ""}`.trim() + (s.class ? ` (${s.class.name}${s.section ? ` · ${s.section.name}` : ""})` : "")
    )
  );
const maskTail = (v?: string | null, keep = 4) => {
  const d = (v || "").replace(/\D/g, "");
  return d.length > keep ? d.slice(-keep) : "";
};

interface ParentMatch {
  candidates?: FamilyCandidate[];
  parent: { id: string; name: string; cnic?: string; phone: string } | null;
  syntheticParent: {
    name: string;
    cnic?: string;
    phone: string;
    whatsapp?: string;
    email?: string;
    occupation?: string;
    address?: string;
    city?: string;
  } | null;
  siblings: SimilarStudent[];
  legacySiblings: SimilarStudent[];
  matchedBy: string | null;
}

interface FormData {
  registrationNo: string;
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  gender: string;
  cnic: string;
  religion: string;
  nationality: string;
  bloodGroup: string;
  address: string;
  city: string;
  phone: string;
  email: string;
  photo: string;
  classId: string;
  sectionId: string;
  admissionDate: string;
  previousSchool: string;
  previousClass: string;
  academicYearId: string; // "" = the active session
  guardian: {
    firstName: string;
    lastName: string;
    relationship: string;
    cnic: string;
    phone: string;
    whatsapp: string;
    sameAsPhone: boolean;
    email: string;
    occupation: string;
    address: string;
    city: string;
  };
  parentId: string | null;
  /** Family chosen by hand (name match, no CNIC): students to link with */
  siblingStudentIds: string[];
  linkedFamily: LinkedFamily | null;
  monthlyFee: number;
  feePlan: "MONTHLY" | "SESSION";
  sessionFee: number;
  previousBalance: number;
  fees: {
    feeStructureId: string;
    name: string;
    feeType: string;
    amount: number;
    discount: number;
    discountReason: string;
    selected: boolean;
  }[];
}

interface ClassOption {
  id: string;
  name: string;
  sections: { id: string; name: string }[];
}

interface FeeStructure {
  id: string;
  name: string;
  amount: number;
  frequency: string;
  classId: string | null;
  feeType: string;
}

interface DraftSummary {
  id: string;
  studentName: string | null;
  currentStep: number;
  createdAt: string;
  updatedAt: string;
  createdBy: { id: string; name: string } | null;
}

function createEmptyForm(): FormData {
  return {
  registrationNo: "",
  firstName: "",
  lastName: "",
  dateOfBirth: "",
  gender: "",
  cnic: "",
  religion: "",
  nationality: "Pakistani",
  bloodGroup: "",
  address: "",
  city: "",
  phone: "",
  email: "",
  photo: "",
  classId: "",
  sectionId: "",
  admissionDate: new Date().toISOString().split("T")[0],
  previousSchool: "",
  previousClass: "",
  academicYearId: "",
  guardian: {
    firstName: "",
    lastName: "",
    relationship: "",
    cnic: "",
    phone: "",
    whatsapp: "",
    sameAsPhone: false,
    email: "",
    occupation: "",
    address: "",
    city: "",
  },
  parentId: null,
  siblingStudentIds: [],
  linkedFamily: null,
  monthlyFee: 0,
  feePlan: "MONTHLY",
  sessionFee: 0,
  previousBalance: 0,
  fees: [],
  };
}

const AUTOSAVE_DELAY_MS = 1500;

function useDebounce<T>(value: T, delay: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return debounced;
}

export default function AdmissionPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [activeStep, setActiveStep] = useState(0);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  // The admission month's tuition is not charged unless ticked
  const [chargeFirstMonth, setChargeFirstMonth] = useState(false);
  // "Additional fees" on the fee step starts collapsed
  const [showExtraFees, setShowExtraFees] = useState(false);
  const [classes, setClasses] = useState<ClassOption[]>([]);
  const [feeStructures, setFeeStructures] = useState<FeeStructure[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});

  // ── Duplicate / sibling detection state ──────────────────────────────────
  const [similarStudents, setSimilarStudents] = useState<SimilarStudent[]>([]);
  const [totalSimilar, setTotalSimilar] = useState(0);
  const [searchingStudents, setSearchingStudents] = useState(false);
  const [duplicateWarningDismissed, setDuplicateWarningDismissed] = useState(false);

  // "Show all duplicates" modal
  const [allDuplicatesOpen, setAllDuplicatesOpen] = useState(false);
  const [allDuplicates, setAllDuplicates] = useState<SimilarStudent[]>([]);
  const [loadingAllDuplicates, setLoadingAllDuplicates] = useState(false);

  const [parentMatch, setParentMatch] = useState<ParentMatch | null>(null);
  const [searchingParent, setSearchingParent] = useState(false);

  const [formData, setFormData] = useState<FormData>(createEmptyForm);

  const { sessions, currentSession } = useAcademicSession();
  // Sessions a student can be admitted into: the active one and upcoming ones
  const admissionSessions = sessions.filter((s) => {
    const st = sessionStatus(s);
    return s.id !== currentSession?.id && (st === "UPCOMING" || st === "OPEN");
  });
  const [admitted, setAdmitted] = useState<{
    id: string;
    registrationNo: string;
    name: string;
    voucherId?: string;
  } | null>(null);

  // ── Draft (auto-save) state ──────────────────────────────────────────────
  const [draftId, setDraftId] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<DraftSummary[]>([]);
  const [draftReady, setDraftReady] = useState(false); // true once a requested draft is loaded
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null);
  const draftIdRef = useRef<string | null>(null);
  const draftReadyRef = useRef(false);
  const stopSavingRef = useRef(false); // set after submit / discard
  const lastSavedSnapshotRef = useRef<string>("");
  const emptySnapshotRef = useRef<string>(JSON.stringify(createEmptyForm()));
  const latestRef = useRef({ formData, activeStep });
  const saveChainRef = useRef<Promise<void>>(Promise.resolve());
  const inFlightSnapshotRef = useRef<string | null>(null);
  latestRef.current = { formData, activeStep };

  const setCurrentDraftId = (id: string | null) => {
    draftIdRef.current = id;
    setDraftId(id);
    const url = id ? `/students/admission?draft=${id}` : "/students/admission";
    window.history.replaceState(null, "", url);
  };

  // Saves the form to the database. Does nothing if nothing changed, or if the
  // form is still empty and no draft exists yet.
  const saveDraft = useCallback((keepalive = false) => {
    const run = async () => {
      if (stopSavingRef.current || !draftReadyRef.current) return;
      const { formData: data, activeStep: step } = latestRef.current;
      const snapshot = JSON.stringify({ data, step });
      if (snapshot === lastSavedSnapshotRef.current) return;
      if (!draftIdRef.current && JSON.stringify(data) === emptySnapshotRef.current) return;
      // The same content is already being sent (e.g. tab hidden + page closed)
      if (snapshot === inFlightSnapshotRef.current) return;

      inFlightSnapshotRef.current = snapshot;
      setSaveState("saving");
      try {
        const res = await fetch("/api/admission-drafts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: draftIdRef.current, data, currentStep: step }),
          keepalive,
        });
        if (!res.ok) throw new Error("save failed");
        const saved = await res.json();
        if (stopSavingRef.current) return;
        if (draftIdRef.current !== saved.id) setCurrentDraftId(saved.id);
        lastSavedSnapshotRef.current = snapshot;
        setLastSavedAt(new Date(saved.updatedAt));
        setSaveState("saved");
      } catch {
        if (!stopSavingRef.current) setSaveState("error");
      } finally {
        if (inFlightSnapshotRef.current === snapshot) inFlightSnapshotRef.current = null;
      }
    };
    // Leaving the page: send immediately. Otherwise queue saves one after
    // another so two quick saves can't create two drafts.
    if (keepalive) {
      void run();
    } else {
      saveChainRef.current = saveChainRef.current.then(run);
    }
  }, []);

  // Auto-save shortly after the user stops typing or changes step
  useEffect(() => {
    if (!draftReady) return;
    const t = setTimeout(() => saveDraft(), AUTOSAVE_DELAY_MS);
    return () => clearTimeout(t);
  }, [formData, activeStep, draftReady, saveDraft]);

  // Save when the user navigates away: closing/refreshing the tab, switching
  // tabs, or leaving through the app's own navigation (component unmount).
  useEffect(() => {
    const onHide = () => saveDraft(true);
    const onVisibility = () => {
      if (document.visibilityState === "hidden") saveDraft(true);
    };
    window.addEventListener("pagehide", onHide);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("pagehide", onHide);
      document.removeEventListener("visibilitychange", onVisibility);
      saveDraft(true);
    };
  }, [saveDraft]);

  const loadDraftsList = useCallback(async () => {
    try {
      const res = await fetch("/api/admission-drafts");
      if (res.ok) setDrafts((await res.json()).drafts || []);
    } catch {
      // ignore
    }
  }, []);

  const resumeDraft = useCallback(async (id: string) => {
    // Store the admission currently on screen before switching to another one
    saveDraft();
    await saveChainRef.current;
    draftReadyRef.current = false;
    setDraftReady(false);
    try {
      const res = await fetch(`/api/admission-drafts/${id}`);
      if (!res.ok) {
        toast.error("That draft no longer exists");
        setCurrentDraftId(null);
        return;
      }
      const draft = await res.json();
      const data: FormData = {
        ...createEmptyForm(),
        ...(draft.data || {}),
        guardian: { ...createEmptyForm().guardian, ...(draft.data?.guardian || {}) },
      };
      setFormData(data);
      setActiveStep(Math.min(Math.max(draft.currentStep || 0, 0), steps.length - 1));
      setErrors({});
      setCurrentDraftId(draft.id);
      lastSavedSnapshotRef.current = JSON.stringify({ data, step: draft.currentStep || 0 });
      setLastSavedAt(new Date(draft.updatedAt));
      setSaveState("saved");
      void loadDraftsList();
    } catch {
      toast.error("Could not load the draft");
    } finally {
      draftReadyRef.current = true;
      setDraftReady(true);
    }
  }, [saveDraft, loadDraftsList]);

  // On open: resume ?draft=<id> if present, and load the list of drafts
  useEffect(() => {
    if (status !== "authenticated") return;
    const id = new URLSearchParams(window.location.search).get("draft");
    if (id) {
      void resumeDraft(id);
    } else {
      draftReadyRef.current = true;
      setDraftReady(true);
    }
    void loadDraftsList();
  }, [status, resumeDraft, loadDraftsList]);

  const admitAnother = () => {
    setAdmitted(null);
    stopSavingRef.current = false;
    lastSavedSnapshotRef.current = "";
    draftIdRef.current = null;
    setCurrentDraftId(null);
    setFormData(createEmptyForm());
    setActiveStep(0);
    setErrors({});
    setSaveState("idle");
    setLastSavedAt(null);
    setSimilarStudents([]);
    setParentMatch(null);
    window.scrollTo({ top: 0 });
  };

  const startNewAdmission = async () => {
    // Make sure the current one is stored before clearing the form
    saveDraft();
    await saveChainRef.current;
    lastSavedSnapshotRef.current = "";
    draftIdRef.current = null;
    setCurrentDraftId(null);
    setFormData(createEmptyForm());
    setActiveStep(0);
    setErrors({});
    setSaveState("idle");
    setLastSavedAt(null);
    void loadDraftsList();
  };

  const deleteDraft = async (id: string) => {
    if (!window.confirm("Delete this draft admission? This can't be undone.")) return;
    try {
      const res = await fetch(`/api/admission-drafts/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      setDrafts((prev) => prev.filter((d) => d.id !== id));
      if (id === draftIdRef.current) {
        draftIdRef.current = null;
        lastSavedSnapshotRef.current = "";
        setCurrentDraftId(null);
        setFormData(createEmptyForm());
        setActiveStep(0);
        setSaveState("idle");
        setLastSavedAt(null);
      }
      toast.success("Draft deleted");
    } catch {
      toast.error("Failed to delete draft");
    }
  };

  // Debounced values for search
  const debouncedName = useDebounce(
    `${formData.firstName} ${formData.lastName}`.trim(),
    400
  );
  const debouncedGuardianCnic = useDebounce(formData.guardian.cnic, 500);
  const debouncedGuardianName = useDebounce(
    `${formData.guardian.firstName} ${formData.guardian.lastName}`.trim(),
    600
  );

  useEffect(() => {
    if (status === "unauthenticated") router.push("/login");
  }, [status, router]);

  // ── Fetch classes & fee structures ─────────────────────────────────────
  useEffect(() => {
    if (status !== "authenticated") return;
    (async () => {
      try {
        setLoading(true);
        const [classesRes, feesRes] = await Promise.all([
          fetch("/api/classes"),
          fetch("/api/fee-structures"),
        ]);
        if (classesRes.ok) {
          const d = await classesRes.json();
          setClasses(d.classes || d.data || []);
        }
        if (feesRes.ok) {
          const d = await feesRes.json();
          setFeeStructures(d.feeStructures || d.data || []);
        }
      } catch {
        // ignore
      } finally {
        setLoading(false);
      }
    })();
  }, [status]);

  // ── Update fee list when class changes ─────────────────────────────────
  useEffect(() => {
    if (!formData.classId) return;
    const applicable = feeStructures
      .filter((f) => !f.classId || f.classId === formData.classId)
      .map((f) => ({
        feeStructureId: f.id,
        name: f.name,
        feeType: f.feeType,
        amount: f.amount,
        discount: 0,
        discountReason: "",
        selected: false, // unchecked by default
      }));
    setFormData((prev) => {
      // Keep choices already made for the same fees (e.g. from a resumed draft)
      const previous = new Map(prev.fees.map((f) => [f.feeStructureId, f]));
      const fees = applicable.map((f) => {
        const p = previous.get(f.feeStructureId);
        return p
          ? { ...f, discount: p.discount, discountReason: p.discountReason, selected: p.selected }
          : f;
      });
      return { ...prev, fees };
    });
  }, [formData.classId, feeStructures]);

  // ── Duplicate student detection (debounced, limit=3) ────────────────────
  useEffect(() => {
    if (debouncedName.length < 3) {
      setSimilarStudents([]);
      setTotalSimilar(0);
      return;
    }
    let cancelled = false;
    setSearchingStudents(true);
    fetch(`/api/students/search?q=${encodeURIComponent(debouncedName)}&limit=3&offset=0`)
      .then((r) => r.json())
      .then((d) => {
        if (!cancelled) {
          setSimilarStudents(d.students || []);
          setTotalSimilar(d.total ?? d.students?.length ?? 0);
        }
      })
      .catch(() => {})
      .finally(() => { if (!cancelled) setSearchingStudents(false); });
    return () => { cancelled = true; };
  }, [debouncedName]);

  // Reset dismissed state when name changes
  useEffect(() => {
    setDuplicateWarningDismissed(false);
    setAllDuplicates([]);
    setAllDuplicatesOpen(false);
  }, [formData.firstName, formData.lastName]);

  // Lazy-load full duplicates list when modal opens
  const handleOpenAllDuplicates = async () => {
    setAllDuplicatesOpen(true);
    if (allDuplicates.length > 0) return; // already fetched
    setLoadingAllDuplicates(true);
    try {
      const r = await fetch(
        `/api/students/search?q=${encodeURIComponent(debouncedName)}&limit=20&offset=0`
      );
      const d = await r.json();
      setAllDuplicates(d.students || []);
    } catch {
      /* ignore */
    } finally {
      setLoadingAllDuplicates(false);
    }
  };

  // ── Parent / sibling detection (debounced) ──────────────────────────────
  useEffect(() => {
    const cnic = debouncedGuardianCnic;
    const name = debouncedGuardianName;
    if (!cnic && (!name || name.length < 3)) {
      setParentMatch(null);
      return;
    }
    let cancelled = false;
    setSearchingParent(true);
    const params = new URLSearchParams();
    if (cnic) params.set("cnic", cnic);
    if (name) params.set("name", name);
    fetch(`/api/parents/search?${params}`)
      .then((r) => r.json())
      .then((d) => {
        if (!cancelled) {
          setParentMatch(d);
          // Auto-fill guardian fields if parent found in DB
          if (d.matchedBy === "cnic" && d.parent && !d.parent.id.startsWith("synth")) {
            // Only auto-fill if form is mostly empty
            const g = formData.guardian;
            if (!g.phone || g.phone === d.parent.phone) {
              setFormData((prev) => ({
                ...prev,
                parentId: d.parent?.id ?? null,
              }));
            } else {
              setFormData((prev) => ({ ...prev, parentId: d.parent?.id ?? null }));
            }
          }
          if (d.matchedBy === "legacy_cnic" && d.syntheticParent) {
            // Auto-fill from legacy student data
            const sp = d.syntheticParent;
            setFormData((prev) => ({
              ...prev,
              guardian: {
                ...prev.guardian,
                phone: sp.phone || prev.guardian.phone,
                whatsapp: sp.whatsapp || prev.guardian.whatsapp,
                email: sp.email || prev.guardian.email,
                occupation: sp.occupation || prev.guardian.occupation,
                address: sp.address || prev.guardian.address,
                city: sp.city || prev.guardian.city,
              },
              phone: prev.phone || sp.phone || "",
              email: prev.email || sp.email || "",
              address: prev.address || sp.address || "",
              city: prev.city || sp.city || "",
            }));
          }
        }
      })
      .catch(() => {})
      .finally(() => { if (!cancelled) setSearchingParent(false); });
    return () => { cancelled = true; };
  }, [debouncedGuardianCnic, debouncedGuardianName]);

  const handleInputChange = (field: string, value: any) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: "" }));
  };

  const handleGuardianChange = (field: string, value: any) => {
    setFormData((prev) => ({
      ...prev,
      guardian: { ...prev.guardian, [field]: value },
    }));
    if (errors[`guardian.${field}`])
      setErrors((prev) => ({ ...prev, [`guardian.${field}`]: "" }));
  };

  // Link this student to a family found by name (when there is no CNIC match)
  const linkFamily = (c: FamilyCandidate) => {
    setFormData((prev) => ({
      ...prev,
      parentId: c.parentId,
      siblingStudentIds: c.parentId ? [] : c.students.map((s) => s.id),
      linkedFamily: { key: c.key, name: c.name, relation: relationLabel(c.relation), children: childrenText(c) },
    }));
    toast.success(`Linked to the family of ${c.name}`);
  };
  const unlinkFamily = () =>
    setFormData((prev) => ({ ...prev, parentId: null, siblingStudentIds: [], linkedFamily: null }));

  const handleFeeChange = (index: number, field: string, value: any) => {
    setFormData((prev) => {
      const newFees = [...prev.fees];
      newFees[index] = { ...newFees[index], [field]: value };
      return { ...prev, fees: newFees };
    });
  };

  // All fields are optional. Only the student's first name is needed to submit.
  const validateForSubmit = (): boolean => {
    const newErrors: Record<string, string> = {};
    if (!formData.firstName.trim()) newErrors.firstName = "First name is needed to submit the admission";
    setErrors(newErrors);
    if (newErrors.firstName) {
      setActiveStep(0);
      toast.error("Enter the student's first name before submitting");
    }
    return Object.keys(newErrors).length === 0;
  };

  // The first name is the only required field: no moving past step 1 without it
  const nameMissing = () => {
    if (formData.firstName.trim()) return false;
    setErrors((prev) => ({ ...prev, firstName: "Enter the student's first name to continue" }));
    setActiveStep(0);
    toast.error("Enter the student's first name to continue");
    return true;
  };
  const goToStep = (index: number) => {
    if (index > 0 && nameMissing()) return;
    setActiveStep(index);
  };
  const handleNext = () => {
    if (nameMissing()) return;
    setActiveStep((p) => Math.min(p + 1, steps.length - 1));
  };
  const handleBack = () => setActiveStep((p) => p - 1);

  const handleSubmit = async () => {
    if (!validateForSubmit()) return;
    try {
      setSubmitting(true);
      // Wait for any in-flight save, then stop saving so the draft isn't recreated
      await saveChainRef.current;
      const selectedFees = formData.fees
        .filter((f) => f.selected)
        .map((f) => ({
          feeStructureId: f.feeStructureId,
          name: f.name,
          feeType: f.feeType,
          amount: f.amount,
          discount: f.discount,
          discountReason: f.discountReason,
        }));

      const response = await fetch("/api/students", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...formData,
          firstName: capitalizeFirst(formData.firstName),
          lastName: capitalizeFirst(formData.lastName),
          fees: selectedFees,
          chargeFirstMonth,
          // One contact for the family: also saved as the guardian's contact
          guardian: {
            ...formData.guardian,
            phone: formData.phone || formData.guardian.phone,
            whatsapp: formData.guardian.sameAsPhone ? formData.phone || formData.guardian.phone : formData.guardian.whatsapp,
            email: formData.email || formData.guardian.email,
            address: formData.address || formData.guardian.address,
            city: formData.city || formData.guardian.city,
          },
          previousBalance: formData.previousBalance || 0,
          parentId: formData.parentId || undefined,
          siblingStudentIds: formData.siblingStudentIds?.length ? formData.siblingStudentIds : undefined,
          draftId: draftIdRef.current || undefined,
        }),
      });

      if (response.ok) {
        stopSavingRef.current = true;
        const data = await response.json();
        setAdmitted({
          id: data.id,
          registrationNo: data.studentId || data.registrationNo,
          name: `${data.firstName} ${data.lastName}`.trim(),
          voucherId: data.admissionVoucher?.id ?? data.sessionFeeVoucherId ?? undefined,
        });
        void loadDraftsList();
      } else {
        const err = await response.json();
        toast.error(err.error || err.message || "Failed to admit student");
      }
    } catch {
      toast.error("An error occurred during admission");
    } finally {
      setSubmitting(false);
    }
  };

  const selectedClass = classes.find((c) => c.id === formData.classId);
  const sections = selectedClass?.sections || [];
  const additionalFees = formData.fees
    .filter((f) => f.selected)
    .reduce((s, f) => s + f.amount - f.discount, 0);
  // First voucher(s): monthly tuition + extra fees, or the session fee + extra fees
  const tuitionNow =
    formData.feePlan === "SESSION" ? formData.sessionFee : chargeFirstMonth ? formData.monthlyFee : 0;
  const totalFees = tuitionNow + additionalFees;

  const allSiblings = [
    ...(parentMatch?.siblings || []),
    ...(parentMatch?.legacySiblings || []),
  ];
  const hasSiblings = allSiblings.length > 0;
  const showDuplicateWarning =
    similarStudents.length > 0 && !duplicateWarningDismissed;

  // ── Step renderers ───────────────────────────────────────────────────────

  const renderStudentInfoStep = () => (
    <Grid container spacing={3}>
      <Grid size={{ xs: 12 }}>
        <Typography variant="h6" gutterBottom>
          Personal Information
        </Typography>
      </Grid>

      <Grid size={{ xs: 12 }} sx={{ display: "flex", justifyContent: "center", mb: 2 }}>
        <ImageUpload
          value={formData.photo}
          onChange={(path) => handleInputChange("photo", path || "")}
          type="student"
          size={120}
          name={`${formData.firstName} ${formData.lastName}`.trim()}
        />
      </Grid>

      <Grid size={{ xs: 12, md: 4 }}>
        <TextField
          label="Registration Number"
          fullWidth
          value={formData.registrationNo}
          onChange={(e) => handleInputChange("registrationNo", e.target.value.toUpperCase())}
          placeholder={`ALH-${new Date().getFullYear()}-00001`}
          helperText="Leave empty to auto-generate"
        />
      </Grid>

      {/* ── Name fields with inline suggestion dropdown ─────────────── */}
      <Grid size={{ xs: 12, md: 8 }}>
        <Box sx={{ position: "relative" }}>
          <Grid container spacing={2}>
            <Grid size={{ xs: 6 }}>
              <TextField
                label="First Name"
                fullWidth
                required
                value={formData.firstName}
                onChange={(e) => handleInputChange("firstName", e.target.value)}
                error={!!errors.firstName}
                helperText={errors.firstName || "Required. Everything else is optional."}
                InputProps={{
                  endAdornment: searchingStudents ? (
                    <InputAdornment position="end">
                      <CircularProgress size={16} />
                    </InputAdornment>
                  ) : similarStudents.length > 0 && !duplicateWarningDismissed ? (
                    <InputAdornment position="end">
                      <Tooltip title={`${similarStudents.length} similar student(s) found`}>
                        <WarningIcon color="warning" fontSize="small" />
                      </Tooltip>
                    </InputAdornment>
                  ) : null,
                }}
              />
            </Grid>
            <Grid size={{ xs: 6 }}>
              <TextField
                label="Last Name"
                fullWidth
                value={formData.lastName}
                onChange={(e) => handleInputChange("lastName", e.target.value)}
                error={!!errors.lastName}
                helperText={errors.lastName}
              />
            </Grid>
          </Grid>

          {/* ── Inline suggestion dropdown ─────────────────────────────── */}
          {/* Positioned under the name fields inside this box (no Popper), so it
              can't break when the step changes and the fields leave the page. */}
          {showDuplicateWarning && (
                <ClickAwayListener onClickAway={() => setDuplicateWarningDismissed(true)}>
                  <Paper
                    elevation={8}
                    sx={{
                      position: "absolute",
                      top: "100%",
                      left: 0,
                      right: 0,
                      zIndex: 1300,
                      mt: 0.5,
                      border: "1px solid",
                      borderColor: "warning.main",
                      borderRadius: 2,
                      overflow: "hidden",
                    }}
                  >
                    {/* Header */}
                    <Box
                      sx={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        px: 2,
                        py: 1,
                        bgcolor: "warning.50",
                        borderBottom: "1px solid",
                        borderColor: "warning.200",
                      }}
                    >
                      <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                        <WarningIcon color="warning" fontSize="small" />
                        <Typography variant="body2" fontWeight={700} color="warning.dark">
                          {similarStudents.length} similar student
                          {similarStudents.length > 1 ? "s" : ""} already enrolled
                        </Typography>
                      </Box>
                      <IconButton
                        size="small"
                        onClick={() => setDuplicateWarningDismissed(true)}
                        sx={{ color: "warning.dark" }}
                      >
                        <Typography variant="caption" sx={{ lineHeight: 1 }}>✕</Typography>
                      </IconButton>
                    </Box>

                    {/* Student list */}
                    <List dense disablePadding>
                      {similarStudents.map((s, idx) => (
                        <ListItem
                          key={s.id}
                          divider={idx < similarStudents.length - 1}
                          sx={{
                            px: 2,
                            py: 1,
                            "&:hover": { bgcolor: "action.hover" },
                          }}
                          secondaryAction={
                            <Tooltip title="Open profile in new tab">
                              <IconButton
                                size="small"
                                onClick={() => window.open(`/students/${s.id}`, "_blank")}
                                color="primary"
                              >
                                <OpenInNewIcon fontSize="small" />
                              </IconButton>
                            </Tooltip>
                          }
                        >
                          <ListItemAvatar>
                            <Avatar src={s.photo} sx={{ width: 36, height: 36, fontSize: 14 }}>
                              {s.firstName[0]}
                            </Avatar>
                          </ListItemAvatar>
                          <ListItemText
                            primary={
                              <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                                <Typography variant="body2" fontWeight={600}>
                                  {s.firstName} {s.lastName}
                                </Typography>
                                <Chip
                                  label={s.status}
                                  size="small"
                                  color={s.status === "ACTIVE" ? "success" : "default"}
                                  sx={{ height: 18, fontSize: 10 }}
                                />
                              </Box>
                            }
                            secondary={
                              <Typography variant="caption" color="text.secondary">
                                {s.registrationNo}
                                {s.class ? ` · ${s.class.name}${s.section ? " – " + s.section.name : ""}` : ""}
                              </Typography>
                            }
                          />
                        </ListItem>
                      ))}
                    </List>

                    {/* Footer — "+ N others" or dismiss hint */}
                    <Box
                      sx={{
                        px: 2,
                        py: 1,
                        bgcolor: "grey.50",
                        borderTop: "1px solid",
                        borderColor: "divider",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                      }}
                    >
                      <Typography variant="caption" color="text.secondary">
                        Continue typing if this is a different student.
                      </Typography>
                      {totalSimilar > similarStudents.length && (
                        <Chip
                          label={`+ ${totalSimilar - similarStudents.length} more`}
                          size="small"
                          color="warning"
                          variant="outlined"
                          onClick={handleOpenAllDuplicates}
                          sx={{ cursor: "pointer", fontWeight: 700, fontSize: 11 }}
                        />
                      )}
                    </Box>
                  </Paper>
                </ClickAwayListener>
          )}
        </Box>
      </Grid>

      <Grid size={{ xs: 12, md: 6 }}>
        <TextField
          label="Date of Birth"
          type="date"
          fullWidth
          InputLabelProps={{ shrink: true }}
          value={formData.dateOfBirth}
          onChange={(e) => handleInputChange("dateOfBirth", e.target.value)}
          error={!!errors.dateOfBirth}
          helperText={errors.dateOfBirth}
        />
      </Grid>

      <Grid size={{ xs: 12, md: 6 }}>
        <FormControl fullWidth error={!!errors.gender}>
          <InputLabel>Gender</InputLabel>
          <Select
            value={formData.gender}
            label="Gender"
            onChange={(e) => handleInputChange("gender", e.target.value)}
          >
            <MenuItem value="MALE">Male</MenuItem>
            <MenuItem value="FEMALE">Female</MenuItem>
            <MenuItem value="OTHER">Other</MenuItem>
          </Select>
          {errors.gender && <FormHelperText>{errors.gender}</FormHelperText>}
        </FormControl>
      </Grid>

      <Grid size={{ xs: 12, md: 6 }}>
        <TextField
          label="CNIC / B-Form Number"
          fullWidth
          value={formData.cnic}
          onChange={(e) => handleInputChange("cnic", maskCNIC(e.target.value))}
          placeholder="XXXXX-XXXXXXX-X"
          helperText="Format: XXXXX-XXXXXXX-X"
        />
      </Grid>

      <Grid size={{ xs: 12, md: 6 }}>
        <FormControl fullWidth>
          <InputLabel>Religion</InputLabel>
          <Select
            value={formData.religion}
            label="Religion"
            onChange={(e) => handleInputChange("religion", e.target.value)}
          >
            <MenuItem value="Islam">Islam</MenuItem>
            <MenuItem value="Christianity">Christianity</MenuItem>
            <MenuItem value="Hinduism">Hinduism</MenuItem>
            <MenuItem value="Sikhism">Sikhism</MenuItem>
            <MenuItem value="Other">Other</MenuItem>
          </Select>
        </FormControl>
      </Grid>

      <Grid size={{ xs: 12, md: 6 }}>
        <TextField
          label="Nationality"
          fullWidth
          value={formData.nationality}
          onChange={(e) => handleInputChange("nationality", e.target.value)}
        />
      </Grid>

      <Grid size={{ xs: 12, md: 6 }}>
        <FormControl fullWidth>
          <InputLabel>Blood Group</InputLabel>
          <Select
            value={formData.bloodGroup}
            label="Blood Group"
            onChange={(e) => handleInputChange("bloodGroup", e.target.value)}
          >
            {["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map((bg) => (
              <MenuItem key={bg} value={bg}>{bg}</MenuItem>
            ))}
          </Select>
        </FormControl>
      </Grid>

    </Grid>
  );

  const renderAcademicStep = () => (
    <Grid container spacing={3}>
      <Grid size={{ xs: 12 }}>
        <Typography variant="h6" gutterBottom>
          Academic Details
        </Typography>
      </Grid>

      <Grid size={{ xs: 12, md: 6 }}>
        <FormControl fullWidth>
          <InputLabel shrink>Session</InputLabel>
          <Select
            notched
            value={formData.academicYearId}
            label="Session"
            onChange={(e) => handleInputChange("academicYearId", e.target.value)}
            displayEmpty
            renderValue={(v) =>
              v
                ? sessions.find((s) => s.id === v)?.name ?? "Unknown session"
                : `${currentSession?.name ?? "Active session"} (active)`
            }
          >
            <MenuItem value="">{currentSession?.name ?? "Active session"} (active)</MenuItem>
            {admissionSessions.map((s) => (
              <MenuItem key={s.id} value={s.id}>
                {s.name} (upcoming)
              </MenuItem>
            ))}
          </Select>
          <FormHelperText>
            {admissionSessions.length
              ? "Pick an upcoming session for admissions for next year"
              : "Create the next session on the Sessions page to admit for next year"}
          </FormHelperText>
        </FormControl>
      </Grid>

      <Grid size={{ xs: 12, md: 6 }}>
        <FormControl fullWidth error={!!errors.classId}>
          <InputLabel>Class</InputLabel>
          <Select
            value={formData.classId}
            label="Class"
            onChange={(e) => {
              handleInputChange("classId", e.target.value);
              handleInputChange("sectionId", "");
            }}
          >
            {classes.map((c) => (
              <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>
            ))}
          </Select>
          {errors.classId && <FormHelperText>{errors.classId}</FormHelperText>}
        </FormControl>
      </Grid>

      <Grid size={{ xs: 12, md: 6 }}>
        <FormControl fullWidth error={!!errors.sectionId} disabled={!formData.classId}>
          <InputLabel>Section</InputLabel>
          <Select
            value={formData.sectionId}
            label="Section"
            onChange={(e) => handleInputChange("sectionId", e.target.value)}
          >
            {sections.map((s) => (
              <MenuItem key={s.id} value={s.id}>{s.name}</MenuItem>
            ))}
          </Select>
          {errors.sectionId && <FormHelperText>{errors.sectionId}</FormHelperText>}
        </FormControl>
      </Grid>

      <Grid size={{ xs: 12, md: 6 }}>
        <TextField
          label="Admission Date"
          type="date"
          fullWidth
          InputLabelProps={{ shrink: true }}
          value={formData.admissionDate}
          onChange={(e) => handleInputChange("admissionDate", e.target.value)}
          error={!!errors.admissionDate}
          helperText={errors.admissionDate}
        />
      </Grid>

      <Grid size={{ xs: 12 }}>
        <Divider sx={{ my: 2 }} />
        <Typography variant="h6" gutterBottom>
          Previous Education (Optional)
        </Typography>
      </Grid>

      <Grid size={{ xs: 12, md: 6 }}>
        <TextField
          label="Previous School"
          fullWidth
          value={formData.previousSchool}
          onChange={(e) => handleInputChange("previousSchool", e.target.value)}
        />
      </Grid>

      <Grid size={{ xs: 12, md: 6 }}>
        <TextField
          label="Previous Class"
          fullWidth
          value={formData.previousClass}
          onChange={(e) => handleInputChange("previousClass", e.target.value)}
        />
      </Grid>
    </Grid>
  );

  const renderGuardianStep = () => (
    <Grid container spacing={3}>
      <Grid size={{ xs: 12 }}>
        <Typography variant="h6" gutterBottom>
          Guardian Information
        </Typography>
      </Grid>

      {/* ── Sibling / Parent match banner ──────────────────────────── */}
      {searchingParent && (
        <Grid size={{ xs: 12 }}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1, color: "text.secondary" }}>
            <CircularProgress size={16} />
            <Typography variant="body2">Checking for existing family…</Typography>
          </Box>
        </Grid>
      )}

      {!searchingParent && parentMatch?.matchedBy && hasSiblings && (
        <Grid size={{ xs: 12 }}>
          <Alert
            severity="info"
            icon={<FamilyIcon />}
            sx={{ "& .MuiAlert-message": { width: "100%" } }}
          >
            <AlertTitle fontWeight={700}>
              Existing parent found — this student will be linked as a sibling
            </AlertTitle>
            <Typography variant="body2" sx={{ mb: 1 }}>
              Parent:{" "}
              <strong>
                {parentMatch.parent?.name || parentMatch.syntheticParent?.name || "—"}
              </strong>{" "}
              (matched by {parentMatch.matchedBy.replace("_", " ")})
            </Typography>
            <Typography variant="body2" fontWeight={600} sx={{ mb: 0.5 }}>
              Siblings already enrolled ({allSiblings.length}):
            </Typography>
            <List dense disablePadding>
              {allSiblings.map((s) => (
                <ListItem
                  key={s.id}
                  disablePadding
                  sx={{ mb: 0.25 }}
                  secondaryAction={
                    <IconButton
                      size="small"
                      onClick={() => window.open(`/students/${s.id}`, "_blank")}
                    >
                      <OpenInNewIcon fontSize="small" />
                    </IconButton>
                  }
                >
                  <ListItemAvatar>
                    <Avatar src={s.photo} sx={{ width: 28, height: 28, fontSize: 12 }}>
                      {s.firstName[0]}
                    </Avatar>
                  </ListItemAvatar>
                  <ListItemText
                    primary={
                      <Typography variant="body2" fontWeight={500}>
                        {s.firstName} {s.lastName}
                      </Typography>
                    }
                    secondary={
                      <Typography variant="caption" color="text.secondary">
                        {s.registrationNo} • {s.class?.name}
                        {s.section ? ` – ${s.section.name}` : ""}
                      </Typography>
                    }
                  />
                </ListItem>
              ))}
            </List>
          </Alert>
        </Grid>
      )}

      {/* Linked by hand */}
      {formData.linkedFamily && (
        <Grid size={{ xs: 12 }}>
          <Alert
            severity="success"
            icon={<FamilyIcon />}
            action={
              <Button color="inherit" size="small" onClick={unlinkFamily}>
                Undo
              </Button>
            }
          >
            <AlertTitle fontWeight={700}>Linked to an existing family</AlertTitle>
            <Typography variant="body2">
              This student will join the family of <strong>{formData.linkedFamily.name}</strong> ({formData.linkedFamily.relation}{" "}
              of {formData.linkedFamily.children}) and be shown as their sibling.
            </Typography>
          </Alert>
        </Grid>
      )}

      {/* Possible families by guardian name: the user decides */}
      {!searchingParent && !formData.linkedFamily && parentMatch?.matchedBy === "name" && (parentMatch.candidates?.length ?? 0) > 0 && (
        <Grid size={{ xs: 12 }}>
          <Paper variant="outlined" sx={{ p: 2, borderRadius: 3, borderColor: alpha(BLUE, 0.3), bgcolor: alpha(BLUE, 0.03) }}>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 0.5 }}>
              <FamilyIcon sx={{ color: BLUE }} />
              <Typography fontWeight={800} sx={{ color: NAVY }}>
                Possible family already in the school
              </Typography>
            </Box>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
              The guardian name matches the records below. Families are linked automatically only when the CNIC matches. If this
              student is a brother or sister of these children, link them here.
            </Typography>
            <Stack spacing={1}>
              {parentMatch.candidates!.map((c) => (
                <Box
                  key={c.key}
                  sx={{
                    display: "flex",
                    alignItems: "center",
                    gap: 1.5,
                    p: 1.25,
                    borderRadius: 2.5,
                    bgcolor: "white",
                    border: 1,
                    borderColor: "divider",
                    transition: "box-shadow .2s",
                    "&:hover": { boxShadow: "0 6px 18px rgba(13,42,92,0.08)" },
                  }}
                >
                  <Avatar sx={{ bgcolor: alpha(BLUE, 0.12), color: BLUE, fontWeight: 700 }}>
                    {(c.name || "?").trim()[0]?.toUpperCase()}
                  </Avatar>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography variant="body2">
                      <strong>{c.name}</strong>
                      <Box component="span" sx={{ color: "text.secondary" }}>
                        {" "}
                        · {relationLabel(c.relation)} of {childrenText(c)}
                      </Box>
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {[c.cnic ? `CNIC ending ${maskTail(c.cnic, 3)}` : "No CNIC on record", c.phone ? `Phone ending ${maskTail(c.phone)}` : ""]
                        .filter(Boolean)
                        .join("  ·  ")}
                    </Typography>
                  </Box>
                  <Button variant="outlined" size="small" startIcon={<FamilyIcon />} onClick={() => linkFamily(c)} sx={{ borderRadius: 2.5, flexShrink: 0 }}>
                    Link as family
                  </Button>
                </Box>
              ))}
            </Stack>
          </Paper>
        </Grid>
      )}

      {!searchingParent && parentMatch?.matchedBy && !hasSiblings && parentMatch.parent && (
        <Grid size={{ xs: 12 }}>
          <Alert severity="success" icon={<CheckCircleIcon />}>
            <AlertTitle fontWeight={700}>Parent record found</AlertTitle>
            <Typography variant="body2">
              <strong>{parentMatch.parent.name}</strong> will be linked as this student&apos;s parent.
              No siblings currently enrolled.
            </Typography>
          </Alert>
        </Grid>
      )}

      <Grid size={{ xs: 12, md: 6 }}>
        <TextField
          label="First Name"
          fullWidth
          value={formData.guardian.firstName}
          onChange={(e) => handleGuardianChange("firstName", e.target.value)}
          error={!!errors["guardian.firstName"]}
          helperText={errors["guardian.firstName"]}
        />
      </Grid>

      <Grid size={{ xs: 12, md: 6 }}>
        <TextField
          label="Last Name"
          fullWidth
          value={formData.guardian.lastName}
          onChange={(e) => handleGuardianChange("lastName", e.target.value)}
          error={!!errors["guardian.lastName"]}
          helperText={errors["guardian.lastName"]}
        />
      </Grid>

      <Grid size={{ xs: 12, md: 6 }}>
        <FormControl fullWidth error={!!errors["guardian.relationship"]}>
          <InputLabel>Relationship</InputLabel>
          <Select
            value={formData.guardian.relationship}
            label="Relationship"
            onChange={(e) => handleGuardianChange("relationship", e.target.value)}
          >
            {["FATHER", "MOTHER", "GUARDIAN", "BROTHER", "SISTER", "UNCLE", "AUNT", "OTHER"].map(
              (r) => (
                <MenuItem key={r} value={r}>
                  {r.charAt(0) + r.slice(1).toLowerCase()}
                </MenuItem>
              )
            )}
          </Select>
          {errors["guardian.relationship"] && (
            <FormHelperText>{errors["guardian.relationship"]}</FormHelperText>
          )}
        </FormControl>
      </Grid>

      <Grid size={{ xs: 12, md: 6 }}>
        <TextField
          label="CNIC"
          fullWidth
          value={formData.guardian.cnic}
          onChange={(e) => handleGuardianChange("cnic", maskCNIC(e.target.value))}
          placeholder="XXXXX-XXXXXXX-X"
          error={
            !!errors["guardian.cnic"] ||
            (formData.guardian.cnic.length > 0 && !isValidCNIC(formData.guardian.cnic))
          }
          helperText={errors["guardian.cnic"] || "Format: XXXXX-XXXXXXX-X"}
          InputProps={{
            endAdornment: searchingParent ? (
              <InputAdornment position="end">
                <CircularProgress size={16} />
              </InputAdornment>
            ) : null,
          }}
        />
      </Grid>

      <Grid size={{ xs: 12 }}>
        <Typography variant="body2" color="text.secondary">
          Phone, email and address are entered once on the next step (Contact Details) and shared with the parent.
          {formData.phone ? ` Contact phone: ${formData.phone}` : ""}
        </Typography>
      </Grid>

      <Grid size={{ xs: 12, md: 6 }}>
        <Box>
          <TextField
            label="WhatsApp Number (Optional)"
            fullWidth
            value={formData.guardian.whatsapp}
            onChange={(e) => handleGuardianChange("whatsapp", maskPhone(e.target.value))}
            placeholder="03XX-XXXXXXX"
            disabled={formData.guardian.sameAsPhone}
          />
          <FormControlLabel
            control={
              <Checkbox
                checked={formData.guardian.sameAsPhone}
                onChange={(e) => {
                  handleGuardianChange("sameAsPhone", e.target.checked);
                  if (e.target.checked)
                    handleGuardianChange("whatsapp", formData.phone || formData.guardian.phone);
                }}
                size="small"
              />
            }
            label={
              <Typography variant="body2" color="text.secondary">
                Same as phone number
              </Typography>
            }
            sx={{ mt: 0.5 }}
          />
        </Box>
      </Grid>

      <Grid size={{ xs: 12, md: 6 }}>
        <TextField
          label="Occupation"
          fullWidth
          value={formData.guardian.occupation}
          onChange={(e) => handleGuardianChange("occupation", e.target.value)}
        />
      </Grid>

    </Grid>
  );

  const renderContactStep = () => (
    <Grid container spacing={3}>
      <Grid size={{ xs: 12 }}>
        <Typography variant="h6" gutterBottom>
          Contact Information
        </Typography>
        <Alert severity="info" variant="outlined" sx={{ py: 0.25, borderRadius: 2 }}>
          This is the family&apos;s contact (student and parents share it). The phone number will be used to contact the
          parent in case of any emergency or complaint, and for fee reminders. It&apos;s optional, but we recommend adding it.
        </Alert>
      </Grid>

      <Grid size={{ xs: 12 }}>
        <TextField
          label="Address"
          fullWidth
          multiline
          rows={2}
          value={formData.address}
          onChange={(e) => handleInputChange("address", e.target.value)}
          error={!!errors.address}
          helperText={errors.address}
        />
      </Grid>

      <Grid size={{ xs: 12, md: 6 }}>
        <TextField
          label="City"
          fullWidth
          value={formData.city}
          onChange={(e) => handleInputChange("city", e.target.value)}
          error={!!errors.city}
          helperText={errors.city}
        />
      </Grid>

      <Grid size={{ xs: 12, md: 6 }}>
        <TextField
          label="Phone (optional)"
          fullWidth
          value={formData.phone}
          onChange={(e) => {
            const v = maskPhone(e.target.value);
            handleInputChange("phone", v);
            if (formData.guardian.sameAsPhone) handleGuardianChange("whatsapp", v);
          }}
          placeholder="03XX-XXXXXXX"
          helperText="Used for emergencies, complaints and fee reminders. Format: 03XX-XXXXXXX"
        />
      </Grid>

      <Grid size={{ xs: 12, md: 6 }}>
        <TextField
          label="Email (optional)"
          type="email"
          fullWidth
          value={formData.email}
          onChange={(e) => handleInputChange("email", e.target.value.toLowerCase())}
        />
      </Grid>
    </Grid>
  );

  const renderFeeStep = () => (
    <Box>
      <Typography variant="h6" gutterBottom>
        Fee Structure
      </Typography>

      {/* Fee plan: monthly tuition, or one agreed fee for the whole session */}
      <Paper variant="outlined" sx={{ p: 2, mb: 3, bgcolor: "primary.50" }}>
        <Typography variant="subtitle1" fontWeight="bold" gutterBottom color="primary">
          Tuition Fee Plan
        </Typography>
        <ToggleButtonGroup
          exclusive
          size="small"
          color="primary"
          value={formData.feePlan}
          onChange={(_, v) => v && handleInputChange("feePlan", v)}
          sx={{ mb: 2 }}
        >
          <ToggleButton value="MONTHLY">Monthly fee</ToggleButton>
          <ToggleButton value="SESSION">Per session (whole year)</ToggleButton>
        </ToggleButtonGroup>

        {formData.feePlan === "MONTHLY" ? (
          <>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
              Individual monthly fee for this student (leave 0 if not applicable now).
            </Typography>
            <TextField
              label="Monthly Tuition Fee (Rs.)"
              type="number"
              value={formData.monthlyFee || ""}
              onChange={(e) => handleInputChange("monthlyFee", Number(e.target.value))}
              inputProps={{ min: 0 }}
              InputProps={{
                startAdornment: <Typography sx={{ mr: 1 }}>Rs.</Typography>,
              }}
              sx={{ maxWidth: 300 }}
            />
            <Box>
              <FormControlLabel
                sx={{ mt: 1 }}
                control={<Checkbox checked={chargeFirstMonth} onChange={(e) => setChargeFirstMonth(e.target.checked)} />}
                label={
                  <Typography variant="body2">
                    Also charge this month&apos;s tuition now (otherwise the first monthly voucher comes next month)
                  </Typography>
                }
              />
            </Box>
          </>
        ) : (
          <>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
              One agreed fee for the whole session. A session fee voucher is created now, payable from the start of
              the session and due by the session&apos;s end. Parents can pay in advance, in parts, or at the end;
              anything unpaid carries to the next session as arrears. No monthly tuition vouchers are generated.
            </Typography>
            <TextField
              label="Session Fee (Rs.)"
              type="number"
              value={formData.sessionFee || ""}
              onChange={(e) => handleInputChange("sessionFee", Math.max(0, Number(e.target.value)))}
              inputProps={{ min: 0 }}
              InputProps={{
                startAdornment: <Typography sx={{ mr: 1 }}>Rs.</Typography>,
              }}
              helperText={formData.sessionFee > 0 ? undefined : "Leave 0 to add the session fee voucher later"}
              sx={{ maxWidth: 300 }}
            />
          </>
        )}
      </Paper>

      {/* Opening Balance */}
      <Paper
        variant="outlined"
        sx={{ p: 2, mb: 3, bgcolor: "warning.50", borderColor: "warning.200" }}
      >
        <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1 }}>
          <OpenBalanceIcon color="warning" />
          <Typography variant="subtitle1" fontWeight="bold" color="warning.dark">
            Opening Balance (Previous Dues)
          </Typography>
        </Box>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          If the student has outstanding dues from a previous school or prior period,
          enter the amount here. This creates a financial ledger entry that will be
          cleared <strong>first</strong> before any monthly fees when payments are made (FIFO).
        </Typography>
        <TextField
          label="Opening Balance (Rs.)"
          type="number"
          value={formData.previousBalance || ""}
          onChange={(e) =>
            handleInputChange("previousBalance", Math.max(0, Number(e.target.value)))
          }
          inputProps={{ min: 0 }}
          InputProps={{
            startAdornment: <Typography sx={{ mr: 1 }}>Rs.</Typography>,
          }}
          helperText={
            formData.previousBalance > 0
              ? `A ledger entry of Rs. ${formatCurrency(formData.previousBalance)} will be created and cleared first when payments are received.`
              : "Leave 0 if no prior outstanding dues"
          }
          sx={{ maxWidth: 300 }}
        />
      </Paper>

      {/* Additional Fees: collapsed until opened */}
      <Box
        onClick={() => setShowExtraFees((v) => !v)}
        sx={{
          display: "flex",
          alignItems: "center",
          gap: 1.5,
          p: 1.5,
          mb: 1,
          borderRadius: 3,
          cursor: "pointer",
          border: 1,
          borderColor: "divider",
          bgcolor: showExtraFees ? alpha(BLUE, 0.05) : "transparent",
          transition: "background-color .2s",
          "&:hover": { bgcolor: alpha(BLUE, 0.06) },
        }}
      >
        <Box sx={{ flex: 1 }}>
          <Typography fontWeight={700}>Additional fees (optional)</Typography>
          <Typography variant="body2" color="text.secondary">
            {formData.fees.filter((f) => f.selected).length > 0
              ? `${formData.fees.filter((f) => f.selected).length} selected · ${formatCurrency(additionalFees)}`
              : "Admission fee, books, uniform and other one-time charges"}
          </Typography>
        </Box>
        <ExpandMoreIcon sx={{ transition: "transform .3s", transform: showExtraFees ? "rotate(180deg)" : "none", color: BLUE }} />
      </Box>

      <Collapse in={showExtraFees} timeout={280}>
      {formData.fees.length === 0 ? (
        <Alert severity="info">
          Select a class in Step 2 to see applicable fees.
        </Alert>
      ) : (
        <TableContainer component={Paper} variant="outlined">
          <Table>
            <TableHead>
              <TableRow sx={{ bgcolor: "grey.50" }}>
                <TableCell padding="checkbox">Select</TableCell>
                <TableCell>Fee Type</TableCell>
                <TableCell align="right">Amount</TableCell>
                <TableCell align="right">Discount</TableCell>
                <TableCell>Discount Reason</TableCell>
                <TableCell align="right">Net Amount</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {formData.fees.map((fee, idx) => (
                <TableRow
                  key={fee.feeStructureId}
                  sx={{ opacity: fee.selected ? 1 : 0.6 }}
                >
                  <TableCell padding="checkbox">
                    <Checkbox
                      checked={fee.selected}
                      onChange={(e) => handleFeeChange(idx, "selected", e.target.checked)}
                    />
                  </TableCell>
                  <TableCell>{fee.name}</TableCell>
                  <TableCell align="right">{formatCurrency(fee.amount)}</TableCell>
                  <TableCell align="right">
                    <TextField
                      type="number"
                      size="small"
                      value={fee.discount}
                      onChange={(e) =>
                        handleFeeChange(idx, "discount", Math.min(Number(e.target.value), fee.amount))
                      }
                      disabled={!fee.selected}
                      inputProps={{ min: 0, max: fee.amount }}
                      sx={{ width: 90 }}
                    />
                  </TableCell>
                  <TableCell>
                    <TextField
                      size="small"
                      value={fee.discountReason}
                      onChange={(e) => handleFeeChange(idx, "discountReason", e.target.value)}
                      disabled={!fee.selected || fee.discount === 0}
                      placeholder="Reason"
                      sx={{ width: 180 }}
                    />
                  </TableCell>
                  <TableCell align="right">
                    {fee.selected ? formatCurrency(fee.amount - fee.discount) : "—"}
                  </TableCell>
                </TableRow>
              ))}
              <TableRow sx={{ bgcolor: "primary.50" }}>
                <TableCell colSpan={5} align="right">
                  <Typography variant="subtitle1" fontWeight="bold">
                    Total charged now:
                  </Typography>
                </TableCell>
                <TableCell align="right">
                  <Typography variant="subtitle1" fontWeight="bold" color="primary">
                    {formatCurrency(totalFees)}
                  </Typography>
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </TableContainer>
      )}
      </Collapse>
    </Box>
  );

  const renderReviewStep = () => (
    <Box>
      <Typography variant="h6" gutterBottom>
        Review & Submit
      </Typography>
      <Alert severity="info" sx={{ mb: 3 }}>
        Please review all information before submitting.
        {formData.registrationNo
          ? ` Registration Number: ${formData.registrationNo}`
          : " A registration number will be auto-generated."}
      </Alert>

      {/* Student Info */}
      <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
        <Typography variant="subtitle1" fontWeight="bold" gutterBottom>
          Student Information
        </Typography>
        <Grid container spacing={2}>
          {[
            ["Name", `${formData.firstName} ${formData.lastName}`],
            ["Date of Birth", formData.dateOfBirth],
            ["Gender", formData.gender],
            ["CNIC", formData.cnic || "—"],
            ["Address", `${formData.address}, ${formData.city}`],
          ].map(([label, value]) => (
            <Grid key={label} size={{ xs: 6, md: 3 }}>
              <Typography variant="caption" color="text.secondary">{label}</Typography>
              <Typography variant="body2">{value}</Typography>
            </Grid>
          ))}
        </Grid>
      </Paper>

      {/* Academic */}
      <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
        <Typography variant="subtitle1" fontWeight="bold" gutterBottom>
          Academic Details
        </Typography>
        <Grid container spacing={2}>
          {[
            ["Class", selectedClass?.name || "—"],
            ["Section", sections.find((s) => s.id === formData.sectionId)?.name || "—"],
            [
              "Session",
              formData.academicYearId
                ? sessions.find((s) => s.id === formData.academicYearId)?.name ?? "—"
                : currentSession?.name ?? "—",
            ],
            ["Admission Date", formData.admissionDate],
          ].map(([label, value]) => (
            <Grid key={label} size={{ xs: 6, md: 3 }}>
              <Typography variant="caption" color="text.secondary">{label}</Typography>
              <Typography variant="body2">{value}</Typography>
            </Grid>
          ))}
        </Grid>
      </Paper>

      {/* Guardian */}
      <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
        <Typography variant="subtitle1" fontWeight="bold" gutterBottom>
          Guardian Information
        </Typography>
        <Grid container spacing={2}>
          {[
            ["Name", `${formData.guardian.firstName} ${formData.guardian.lastName}`],
            ["Relationship", formData.guardian.relationship],
            ["Phone", formData.phone || formData.guardian.phone],
            ["CNIC", formData.guardian.cnic],
          ].map(([label, value]) => (
            <Grid key={label} size={{ xs: 6, md: 3 }}>
              <Typography variant="caption" color="text.secondary">{label}</Typography>
              <Typography variant="body2">{value || "—"}</Typography>
            </Grid>
          ))}
        </Grid>
        {formData.linkedFamily && (
          <Box sx={{ mt: 1, pt: 1, borderTop: 1, borderColor: "divider" }}>
            <Typography variant="caption" color="success.main">
              <FamilyIcon sx={{ fontSize: 14, mr: 0.5, verticalAlign: "middle" }} />
              Family: {formData.linkedFamily.name} ({formData.linkedFamily.relation} of {formData.linkedFamily.children})
            </Typography>
          </Box>
        )}
        {hasSiblings && (
          <Box sx={{ mt: 1, pt: 1, borderTop: 1, borderColor: "divider" }}>
            <Typography variant="caption" color="info.main">
              <FamilyIcon sx={{ fontSize: 14, mr: 0.5, verticalAlign: "middle" }} />
              Will be linked as sibling of:{" "}
              {allSiblings.map((s) => `${s.firstName} ${s.lastName}`).join(", ")}
            </Typography>
          </Box>
        )}
      </Paper>

      {/* Fee Summary */}
      <Paper variant="outlined" sx={{ p: 2 }}>
        <Typography variant="subtitle1" fontWeight="bold" gutterBottom>
          Fee Summary
        </Typography>
        <Grid container spacing={2}>
          <Grid size={{ xs: 6, md: 3 }}>
            <Typography variant="body2" color="text.secondary">
              {formData.feePlan === "SESSION" ? "Session Fee (whole session)" : "Monthly Fee"}
            </Typography>
            <Typography variant="h6" color="primary">{formatCurrency(tuitionNow)}</Typography>
          </Grid>
          {additionalFees > 0 && (
            <Grid size={{ xs: 6, md: 3 }}>
              <Typography variant="body2" color="text.secondary">
                Additional ({formData.fees.filter((f) => f.selected).length} items)
              </Typography>
              <Typography variant="h6">{formatCurrency(additionalFees)}</Typography>
            </Grid>
          )}
          {formData.previousBalance > 0 && (
            <Grid size={{ xs: 6, md: 3 }}>
              <Typography variant="body2" color="warning.dark">
                Opening Balance
              </Typography>
              <Typography variant="h6" color="warning.dark">
                {formatCurrency(formData.previousBalance)}
              </Typography>
            </Grid>
          )}
        </Grid>
        <Divider sx={{ my: 2 }} />
        <Typography variant="body2" color="text.secondary">Total Charged Now</Typography>
        <Typography variant="h4" color="primary" fontWeight="bold">
          {formatCurrency(totalFees)}
        </Typography>
        {formData.previousBalance > 0 && (
          <Typography variant="caption" color="warning.dark" sx={{ display: "block", mt: 0.5 }}>
            + Rs. {formatCurrency(formData.previousBalance)} opening balance ledger entry
          </Typography>
        )}
      </Paper>
    </Box>
  );

  const renderStepContent = (step: number) => {
    switch (step) {
      case 0: return renderStudentInfoStep();
      case 1: return renderAcademicStep();
      case 2: return renderGuardianStep();
      case 3: return renderContactStep();
      case 4: return renderFeeStep();
      case 5: return renderReviewStep();
      default: return null;
    }
  };

  if (status === "loading" || loading) {
    return (
      <MainLayout>
        <Box sx={{ display: "flex", justifyContent: "center", alignItems: "center", height: "60vh" }}>
          <CircularProgress />
        </Box>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <Box sx={{ p: 3 }}>
        <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 1.5 }}>
          <Button startIcon={<BackIcon />} onClick={() => router.push("/students")}>
            Back to Students
          </Button>
        </Box>
        <Paper
          elevation={0}
          sx={{
            p: { xs: 2.5, md: 3.5 },
            mb: 3,
            borderRadius: 4,
            color: "white",
            position: "relative",
            overflow: "hidden",
            background: `linear-gradient(120deg, var(--hero-from) 0%, var(--hero-mid) 55%, var(--hero-to) 100%)`,
            "&::after": {
              content: '""',
              position: "absolute",
              right: -60,
              top: -60,
              width: 240,
              height: 240,
              borderRadius: "50%",
              background: "radial-gradient(circle, rgba(255,255,255,0.18), transparent 70%)",
            },
          }}
        >
          <Box sx={{ display: "flex", alignItems: "center", gap: 2.5, flexWrap: "wrap", position: "relative", zIndex: 1 }}>
            <Box
              sx={{
                width: 60,
                height: 60,
                borderRadius: 3,
                bgcolor: "rgba(255,255,255,0.15)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                border: "1px solid rgba(255,255,255,0.25)",
              }}
            >
              <PersonAddIcon sx={{ fontSize: 32 }} />
            </Box>
            <Box sx={{ flex: 1, minWidth: 240 }}>
              <Typography variant="h4" fontWeight={800} sx={{ letterSpacing: "-0.5px" }}>
                New Student Admission
              </Typography>
              <Typography sx={{ opacity: 0.85 }}>
                All fields are optional. Your progress is saved automatically as a draft.
              </Typography>
              <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap", mt: 1 }}>
            {saveState === "saving" && (
              <Chip size="small" icon={<CircularProgress size={12} sx={{ color: "inherit" }} />} label="Saving draft…" sx={{ bgcolor: "rgba(255,255,255,0.15)", color: "white" }} />
            )}
            {saveState === "saved" && lastSavedAt && (
              <Chip
                size="small"
                icon={<SavedIcon sx={{ color: "#a5d6a7 !important" }} />}
                sx={{ bgcolor: "rgba(255,255,255,0.15)", color: "white" }}
                label={`Draft saved ${formatDateTime(lastSavedAt)}`}
              />
            )}
            {saveState === "error" && (
              <Chip size="small" label="Draft not saved, will retry" sx={{ bgcolor: "rgba(255,138,128,0.3)", color: "white" }} />
            )}
            {draftId && (
              <Button size="small" startIcon={<PersonAddIcon />} onClick={startNewAdmission} sx={{ color: "white" }}>
                New admission
              </Button>
            )}
              </Box>
            </Box>
            <Button
              variant="outlined"
              startIcon={<PrintIcon />}
              onClick={() => router.push("/students/admission-form")}
              sx={{ color: "white", borderColor: "rgba(255,255,255,0.6)", "&:hover": { borderColor: "white", bgcolor: "rgba(255,255,255,0.08)" } }}
            >
              Print blank form
            </Button>
          </Box>
        </Paper>

        {drafts.filter((d) => d.id !== draftId).length > 0 && (
          <Paper variant="outlined" sx={{ p: 2, mb: 3 }}>
            <Typography variant="subtitle1" fontWeight="bold" sx={{ display: "flex", alignItems: "center", gap: 1 }}>
              <DraftIcon fontSize="small" color="primary" />
              Unfinished admissions
            </Typography>
            <List dense disablePadding>
              {drafts
                .filter((d) => d.id !== draftId)
                .map((d) => (
                  <ListItem
                    key={d.id}
                    divider
                    sx={{ pr: 20 }}
                    secondaryAction={
                      <Box sx={{ display: "flex", gap: 1 }}>
                        <Button size="small" variant="outlined" onClick={() => resumeDraft(d.id)}>
                          Resume
                        </Button>
                        <Tooltip title="Delete draft">
                          <IconButton size="small" color="error" onClick={() => deleteDraft(d.id)}>
                            <DeleteIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      </Box>
                    }
                  >
                    <ListItemText
                      primary={d.studentName || "Unnamed student"}
                      secondary={`Step ${d.currentStep + 1} of ${steps.length}: ${steps[d.currentStep] ?? ""} · saved ${formatDateTime(d.updatedAt)}${d.createdBy ? ` by ${d.createdBy.name}` : ""}`}
                    />
                  </ListItem>
                ))}
            </List>
          </Paper>
        )}

        {/* Step bar: all fields are optional, so any step can be opened directly */}
        <Paper elevation={0} sx={{ p: 1.5, mb: 3, borderRadius: 4, border: 1, borderColor: "divider" }}>
          <Box sx={{ display: "grid", gridTemplateColumns: { xs: "repeat(3, 1fr)", md: `repeat(${steps.length}, 1fr)` }, gap: 1 }}>
            {steps.map((label, index) => {
              const Icon = STEP_ICONS[index];
              const active = index === activeStep;
              const done = index < activeStep;
              return (
                <Box
                  key={label}
                  onClick={() => goToStep(index)}
                  sx={{
                    display: "flex",
                    alignItems: "center",
                    gap: 1.25,
                    p: 1.25,
                    borderRadius: 3,
                    cursor: "pointer",
                    transition: "all .25s ease",
                    color: active ? "white" : "text.primary",
                    background: active ? `linear-gradient(120deg, var(--hero-from), var(--hero-mid))` : "transparent",
                    boxShadow: active ? `0 8px 20px ${alpha(BLUE, 0.3)}` : "none",
                    "&:hover": { bgcolor: active ? undefined : alpha(BLUE, 0.06) },
                  }}
                >
                  <Box
                    sx={{
                      width: 36,
                      height: 36,
                      borderRadius: "50%",
                      flexShrink: 0,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      bgcolor: active ? "rgba(255,255,255,0.2)" : done ? "#2e7d32" : alpha(BLUE, 0.08),
                      color: active || done ? "white" : BLUE,
                      transition: "all .25s ease",
                    }}
                  >
                    {done ? <StepDoneIcon sx={{ fontSize: 20 }} /> : <Icon sx={{ fontSize: 20 }} />}
                  </Box>
                  <Box sx={{ minWidth: 0, display: { xs: "none", sm: "block" } }}>
                    <Typography sx={{ fontSize: 11, fontWeight: 700, opacity: 0.7, letterSpacing: 0.5 }}>STEP {index + 1}</Typography>
                    <Typography sx={{ fontSize: 13.5, fontWeight: 700, lineHeight: 1.2 }} noWrap>
                      {label}
                    </Typography>
                  </Box>
                </Box>
              );
            })}
          </Box>
          <Box sx={{ mt: 1.5, height: 4, borderRadius: 2, bgcolor: alpha(BLUE, 0.1), overflow: "hidden" }}>
            <Box
              sx={{
                height: "100%",
                width: `${((activeStep + 1) / steps.length) * 100}%`,
                background: `linear-gradient(90deg, var(--hero-mid), var(--hero-to))`,
                transition: "width .4s cubic-bezier(.2,.8,.2,1)",
              }}
            />
          </Box>
        </Paper>

        <Paper
          elevation={0}
          sx={{
            borderRadius: 4,
            border: 1,
            borderColor: "divider",
            overflow: "hidden",
            boxShadow: "0 10px 40px rgba(13,42,92,0.06)",
            // Modern inputs and headings inside the form
            "& .MuiOutlinedInput-root": {
              borderRadius: 2.5,
              bgcolor: "#fafbfe",
              transition: "background-color .2s, box-shadow .2s",
              "&:hover": { bgcolor: "#f4f7fd" },
              "&.Mui-focused": { bgcolor: "#fff", boxShadow: `0 0 0 4px ${alpha(BLUE, 0.12)}` },
            },
            "& .MuiTypography-h6": {
              fontWeight: 800,
              color: NAVY,
              fontSize: "1.05rem",
              display: "flex",
              alignItems: "center",
              gap: 1,
              "&::before": { content: '""', width: 4, height: 18, borderRadius: 2, background: `linear-gradient(180deg, var(--hero-mid), var(--hero-to))` },
            },
          }}
        >
          <Box
            sx={{
              px: { xs: 2.5, md: 4 },
              py: 2.5,
              display: "flex",
              alignItems: "center",
              gap: 2,
              borderBottom: 1,
              borderColor: "divider",
              background: `linear-gradient(180deg, ${alpha(BLUE, 0.05)}, transparent)`,
            }}
          >
            {(() => {
              const Icon = STEP_ICONS[activeStep];
              return (
                <Box sx={{ width: 46, height: 46, borderRadius: 3, bgcolor: alpha(BLUE, 0.1), color: BLUE, display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <Icon />
                </Box>
              );
            })()}
            <Box sx={{ flex: 1 }}>
              <Typography sx={{ fontSize: 12, fontWeight: 700, color: "text.secondary", letterSpacing: 0.5 }}>
                STEP {activeStep + 1} OF {steps.length}
              </Typography>
              <Typography sx={{ fontSize: "1.35rem", fontWeight: 800, color: NAVY, lineHeight: 1.2 }}>{steps[activeStep]}</Typography>
              <Typography variant="body2" color="text.secondary">
                {STEP_INFO[activeStep]}
              </Typography>
            </Box>
          </Box>

          <Box key={activeStep} sx={{ p: { xs: 2.5, md: 4 }, animation: "admFade .35s ease both", "@keyframes admFade": { from: { opacity: 0, transform: "translateY(8px)" }, to: { opacity: 1, transform: "none" } } }}>
            {renderStepContent(activeStep)}
          </Box>

          <Box
            sx={{
              position: "sticky",
              bottom: 0,
              zIndex: 2,
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              px: { xs: 2.5, md: 4 },
              py: 2,
              borderTop: 1,
              borderColor: "divider",
              bgcolor: "rgba(255,255,255,0.92)",
              backdropFilter: "blur(8px)",
            }}
          >
            <Button disabled={activeStep === 0} onClick={handleBack} startIcon={<BackIcon />} sx={{ borderRadius: 2.5 }}>
              Back
            </Button>
            <Typography variant="body2" color="text.secondary" sx={{ display: { xs: "none", sm: "block" } }}>
              {activeStep < steps.length - 1 ? `Next: ${steps[activeStep + 1]}` : "Ready when you are"}
            </Typography>
            <Box>
              {activeStep === steps.length - 1 ? (
                <Button
                  variant="contained"
                  onClick={handleSubmit}
                  disabled={submitting}
                  startIcon={submitting ? <CircularProgress size={20} color="inherit" /> : <SaveIcon />}
                  sx={{ borderRadius: 2.5, px: 3, background: "linear-gradient(120deg, #1b5e20, #2e7d32)", boxShadow: "0 8px 20px rgba(46,125,50,0.3)" }}
                >
                  {submitting ? "Submitting…" : "Submit Admission"}
                </Button>
              ) : (
                <Button
                  variant="contained"
                  onClick={handleNext}
                  endIcon={<NextIcon />}
                  sx={{ borderRadius: 2.5, px: 3, background: `linear-gradient(120deg, var(--hero-from), var(--hero-mid))`, boxShadow: `0 8px 20px ${alpha(BLUE, 0.3)}` }}
                >
                  Next
                </Button>
              )}
            </Box>
          </Box>
        </Paper>
      </Box>

      {/* ── All-duplicates modal (lazy-loaded) ──────────────────────────── */}
      <Dialog
        open={allDuplicatesOpen}
        onClose={() => setAllDuplicatesOpen(false)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle sx={{ display: "flex", alignItems: "center", gap: 1 }}>
          <WarningIcon color="warning" fontSize="small" />
          Students matching &ldquo;{debouncedName}&rdquo;
          <Chip
            label={`${totalSimilar} found`}
            size="small"
            color="warning"
            sx={{ ml: "auto" }}
          />
        </DialogTitle>
        <DialogContent dividers sx={{ p: 0 }}>
          {loadingAllDuplicates ? (
            <Box sx={{ display: "flex", justifyContent: "center", py: 4 }}>
              <CircularProgress />
            </Box>
          ) : (
            <List disablePadding>
              {allDuplicates.map((s, idx) => (
                <ListItem
                  key={s.id}
                  divider={idx < allDuplicates.length - 1}
                  sx={{ px: 3, py: 1.5 }}
                  secondaryAction={
                    <Tooltip title="Open profile in new tab">
                      <IconButton
                        size="small"
                        color="primary"
                        onClick={() => window.open(`/students/${s.id}`, "_blank")}
                      >
                        <OpenInNewIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  }
                >
                  <ListItemAvatar>
                    <Avatar src={s.photo} sx={{ width: 40, height: 40 }}>
                      {s.firstName[0]}
                    </Avatar>
                  </ListItemAvatar>
                  <ListItemText
                    primary={
                      <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                        <Typography variant="body1" fontWeight={600}>
                          {s.firstName} {s.lastName}
                        </Typography>
                        <Chip
                          label={s.status}
                          size="small"
                          color={s.status === "ACTIVE" ? "success" : "default"}
                          sx={{ height: 18, fontSize: 10 }}
                        />
                      </Box>
                    }
                    secondary={
                      <Typography variant="caption" color="text.secondary">
                        {s.registrationNo}
                        {s.class
                          ? ` · ${s.class.name}${s.section ? " – " + s.section.name : ""}`
                          : ""}
                      </Typography>
                    }
                  />
                </ListItem>
              ))}
            </List>
          )}
        </DialogContent>
      </Dialog>
      {/* ── Admission complete ─────────────────────────────────────────── */}
      <Dialog open={!!admitted} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ display: "flex", alignItems: "center", gap: 1 }}>
          <CheckCircleIcon color="success" />
          Student admitted
        </DialogTitle>
        <DialogContent>
          <Typography>
            <strong>{admitted?.name}</strong> was admitted with registration number{" "}
            <strong>{admitted?.registrationNo}</strong>.
          </Typography>
          {!admitted?.voucherId && (
            <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
              No fee voucher was created now (no fees were charged at admission).
            </Typography>
          )}
        </DialogContent>
        <DialogActions sx={{ flexWrap: "wrap", gap: 1, px: 3, pb: 2 }}>
          <Button
            variant="outlined"
            onClick={() => admitted && window.open(`/students/${admitted.id}/admission-form?print=1`, "_blank")}
          >
            Print admission form
          </Button>
          {admitted?.voucherId && (
            <Button variant="outlined" onClick={() => window.open(`/fees/vouchers/${admitted.voucherId}?print=1`, "_blank")}>
              Print fee voucher
            </Button>
          )}
          <Button onClick={() => admitted && router.push(`/students/${admitted.id}`)}>View profile</Button>
          <Button variant="contained" startIcon={<PersonAddIcon />} onClick={admitAnother}>
            Admit another
          </Button>
        </DialogActions>
      </Dialog>
    </MainLayout>
  );
}
