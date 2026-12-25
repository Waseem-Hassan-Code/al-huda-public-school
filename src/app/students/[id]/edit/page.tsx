"use client";

import { useState, useEffect, use } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import {
  Box,
  Typography,
  Paper,
  Button,
  TextField,
  Grid,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  CircularProgress,
  Checkbox,
  FormControlLabel,
  Stack,
  Collapse,
  Tooltip,
} from "@mui/material";
import { keyframes } from "@mui/material/styles";
import {
  ArrowBack as BackIcon,
  Save as SaveIcon,
  Person as PersonIcon,
  ContactPhone as ContactIcon,
  School as SchoolIcon,
  FamilyRestroom as FamilyIcon,
  AccountBalanceWallet as WalletIcon,
  ExpandMore as ExpandIcon,
} from "@mui/icons-material";
import MainLayout from "@/components/layout/MainLayout";
import ImageUpload from "@/components/common/ImageUpload";
import { maskCNIC, maskPhone, capitalizeFirst } from "@/lib/utils";
import { toast } from "sonner";
import FamilyLinkPanel from "@/components/students/FamilyLinkPanel";

interface ClassOption {
  id: string;
  name: string;
  sections: { id: string; name: string }[];
}

interface FormData {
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
  status: string;
  // Parent / guardian
  fatherName: string;
  motherName: string;
  guardianName: string;
  guardianRelation: string;
  guardianCnic: string;
  guardianPhone: string;
  guardianWhatsapp: string;
  guardianPhone2: string;
  guardianEmail: string;
  guardianOccupation: string;
  guardianAddress: string;
}

const GUARDIAN_RELATIONS = ["FATHER", "MOTHER", "GUARDIAN", "BROTHER", "SISTER", "UNCLE", "AUNT", "OTHER"];

interface FamilyInfo {
  parentId: string;
  siblingCount: number;
}

export default function EditStudentPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { data: session, status } = useSession();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [classes, setClasses] = useState<ClassOption[]>([]);
  const [mounted, setMounted] = useState(false);
  // Only one section is open at a time (the first one to start with)
  const [openSection, setOpenSection] = useState("personal");
  const [initialSnapshot, setInitialSnapshot] = useState("");

  const [formData, setFormData] = useState<FormData>({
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
    status: "ACTIVE",
    fatherName: "",
    motherName: "",
    guardianName: "",
    guardianRelation: "",
    guardianCnic: "",
    guardianPhone: "",
    guardianWhatsapp: "",
    guardianPhone2: "",
    guardianEmail: "",
    guardianOccupation: "",
    guardianAddress: "",
  });
  // Siblings share one family (Parent) record; offer to update it with them
  const [family, setFamily] = useState<FamilyInfo | null>(null);
  const [applyToFamily, setApplyToFamily] = useState(true);
  // Opening balance (previous dues): saved separately as its ledger entry
  const [openingBalance, setOpeningBalance] = useState<{ total: number; paid: number } | null>(null);
  const [openingBalanceValue, setOpeningBalanceValue] = useState("");

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (status === "unauthenticated") {
      router.push("/login");
    }
  }, [status, router]);

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const [studentRes, classesRes] = await Promise.all([
          fetch(`/api/students/${id}`),
          fetch("/api/classes"),
        ]);

        if (studentRes.ok) {
          const student = await studentRes.json();
          const loaded: FormData = {
            firstName: student.firstName || "",
            lastName: student.lastName || "",
            dateOfBirth: student.dateOfBirth?.split("T")[0] || "",
            gender: student.gender || "",
            cnic: student.cnic || "",
            religion: student.religion || "",
            nationality: student.nationality || "Pakistani",
            bloodGroup: student.bloodGroup || "",
            address: student.address || "",
            city: student.city || "",
            phone: student.phone || "",
            email: student.email || "",
            photo: student.photo || "",
            classId: student.class?.id || "",
            sectionId: student.section?.id || "",
            status: student.status || "ACTIVE",
            fatherName: student.fatherName || "",
            motherName: student.motherName || "",
            guardianName: student.guardianName || "",
            guardianRelation: student.guardianRelation || "",
            guardianCnic: student.guardianCnic || "",
            guardianPhone: student.guardianPhone || "",
            guardianWhatsapp: student.guardianWhatsapp || "",
            guardianPhone2: student.guardianPhone2 || "",
            guardianEmail: student.guardianEmail || "",
            guardianOccupation: student.guardianOccupation || "",
            guardianAddress: student.guardianAddress || "",
          };
          setFormData(loaded);
          const ob = (student.feeVouchers || []).find(
            (v: { isOpeningBalance?: boolean; status?: string }) => v.isOpeningBalance && v.status !== "CANCELLED"
          );
          setOpeningBalance(ob ? { total: ob.totalAmount, paid: ob.paidAmount } : null);
          setOpeningBalanceValue(ob ? String(ob.totalAmount) : "");
          // Remember what was loaded, to show the save bar only after a change
          setInitialSnapshot(JSON.stringify({ ...loaded, ob: ob ? String(ob.totalAmount) : "" }));
          setFamily(
            student.parent
              ? { parentId: student.parent.id, siblingCount: student.parent.students?.length ?? 0 }
              : null
          );
        } else {
          toast.error("Failed to load student");
          router.push("/students");
        }

        if (classesRes.ok) {
          const data = await classesRes.json();
          setClasses(data.classes || data.data || []);
        }
      } catch (error) {
        toast.error("An error occurred");
        router.push("/students");
      } finally {
        setLoading(false);
      }
    };

    if (status === "authenticated" && id) {
      fetchData();
    }
  }, [status, id, router]);

  // Opened from the profile's guardian card (#guardian): scroll to that section
  useEffect(() => {
    if (!loading && window.location.hash === "#guardian") {
      setOpenSection("guardian");
      setTimeout(() => document.getElementById("guardian")?.scrollIntoView({ behavior: "smooth", block: "start" }), 350);
    }
  }, [loading]);

  const handleInputChange = (field: string, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleClassChange = (classId: string) => {
    setFormData((prev) => ({ ...prev, classId, sectionId: "" }));
  };

  const handleSave = async () => {
    // Same rule as admission: only the first name is required
    if (!formData.firstName.trim()) {
      setOpenSection("personal");
      toast.error("First name is required");
      return;
    }

    const obAmount = Math.round((parseFloat(openingBalanceValue) || 0) * 100) / 100;
    const obChanged = obAmount !== (openingBalance?.total ?? 0);
    if (obAmount < 0) {
      toast.error("Opening balance can't be negative");
      return;
    }
    if (openingBalance && obAmount + 0.005 < openingBalance.paid) {
      toast.error(`Rs. ${openingBalance.paid.toLocaleString()} was already received, so the opening balance can't be lower`);
      return;
    }

    setSaving(true);
    try {
      // Capitalize names before sending
      const dataToSend = {
        ...formData,
        firstName: capitalizeFirst(formData.firstName),
        lastName: formData.lastName ? capitalizeFirst(formData.lastName) : "",
        guardianName: formData.guardianName.trim(),
        guardianEmail: formData.guardianEmail.trim().toLowerCase(),
        applyToFamily: !!family && applyToFamily,
      };

      const res = await fetch(`/api/students/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(dataToSend),
      });

      if (res.ok && obChanged) {
        const obRes = await fetch("/api/fee-vouchers", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            studentId: id,
            isOpeningBalance: true,
            month: 0,
            year: 0,
            feeItems: [{ feeType: "OTHER", description: "Opening Balance (Previous Dues)", amount: obAmount }],
          }),
        });
        if (!obRes.ok) {
          const d = await obRes.json().catch(() => ({}));
          toast.error("Student saved, but the opening balance was not updated", { description: d.error });
        }
      }

      if (res.ok) {
        const saved = await res.json().catch(() => ({}));
        const fam = saved?.family;
        toast.success("Student updated successfully", {
          description:
            fam && (fam.changed || fam.newlyLinked > 0) && fam.siblingCount > 0
              ? `Linked as sibling of ${fam.siblingCount} student${fam.siblingCount === 1 ? "" : "s"} with the same guardian CNIC`
              : undefined,
        });
        router.push(`/students/${id}`);
      } else {
        const data = await res.json();
        toast.error(data.error || "Failed to update student", {
          description: data.details,
        });
      }
    } catch (error) {
      toast.error("An error occurred");
    } finally {
      setSaving(false);
    }
  };

  const selectedClass = classes.find((c) => c.id === formData.classId);
  const sections = selectedClass?.sections || [];

  if (!mounted || status === "loading" || loading) {
    return (
      <MainLayout>
        <Box
          sx={{
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            height: "60vh",
          }}
        >
          <CircularProgress />
        </Box>
      </MainLayout>
    );
  }

  const fullName = `${formData.firstName} ${formData.lastName}`.trim();
  const isDirty = !!initialSnapshot && JSON.stringify({ ...formData, ob: openingBalanceValue }) !== initialSnapshot;
  const SECTIONS = [
    { id: "personal", label: "Personal", icon: <PersonIcon fontSize="small" /> },
    { id: "contact", label: "Contact", icon: <ContactIcon fontSize="small" /> },
    { id: "academic", label: "Academic", icon: <SchoolIcon fontSize="small" /> },
    { id: "guardian", label: "Guardian & family", icon: <FamilyIcon fontSize="small" /> },
    { id: "balance", label: "Opening balance", icon: <WalletIcon fontSize="small" /> },
  ];
  // Open the chosen section (closing the others) and bring it into view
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
              <Box
                sx={{
                  flexShrink: 0,
                  lineHeight: 0,
                  // Hide the upload hint text under the photo: the tooltip says it
                  "& .MuiTypography-root": { display: "none" },
                  "& .MuiAvatar-root": { border: "2px solid rgba(255,255,255,0.7)" },
                }}
              >
                <ImageUpload
                  value={formData.photo}
                  onChange={(path) => handleInputChange("photo", path || "")}
                  type="student"
                  size={64}
                  name={fullName}
                />
              </Box>
            </Tooltip>
            <Box sx={{ flex: 1, minWidth: 200 }}>
              <Box
                onClick={() => router.push(`/students/${id}`)}
                sx={{ display: "inline-flex", alignItems: "center", gap: 0.5, cursor: "pointer", opacity: 0.8, fontSize: 13, fontWeight: 600, "&:hover": { opacity: 1 } }}
              >
                <BackIcon sx={{ fontSize: 16 }} /> Back to profile
              </Box>
              <Typography sx={{ fontSize: { xs: "1.25rem", md: "1.45rem" }, fontWeight: 800, letterSpacing: "-0.3px", lineHeight: 1.2, mt: 0.25 }}>
                {fullName || "Edit student"}
              </Typography>
              <Typography sx={{ opacity: 0.75, fontSize: 13 }}>Only the first name is required.</Typography>
            </Box>
            <Box sx={{ display: "flex", gap: 1 }}>
              <Button
                onClick={() => router.push(`/students/${id}`)}
                size="small"
                sx={{ color: "white", border: "1px solid rgba(255,255,255,0.4)", borderRadius: "10px", px: 2, "&:hover": { bgcolor: "rgba(255,255,255,0.12)" } }}
              >
                Cancel
              </Button>
              <Button
                variant="contained"
                startIcon={saving ? <CircularProgress size={16} color="inherit" /> : <SaveIcon />}
                onClick={handleSave}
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
              sx={{
                position: "sticky",
                top: 88,
                p: 1.25,
                borderRadius: "18px",
                border: "1px solid rgba(13,42,92,0.08)",
                boxShadow: "0 8px 30px rgba(13,42,92,0.06)",
              }}
            >
              <Typography sx={{ px: 1.25, pt: 0.75, pb: 1, fontSize: 11, fontWeight: 800, letterSpacing: "1px", color: "text.secondary" }}>
                SECTIONS
              </Typography>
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
                  {s.label}
                </Box>
              ))}
            </Paper>
          </Grid>

          <Grid size={{ xs: 12, md: 9 }}>
            <Stack spacing={3}>
              <EditSection id="personal" open={openSection === "personal"} onToggle={() => toggle("personal")} title="Personal information" subtitle="Name, birth and identity" icon={<PersonIcon />} delay={0.05}>
                <Grid container spacing={2}>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <TextField label="First Name" fullWidth required value={formData.firstName} onChange={(e) => handleInputChange("firstName", e.target.value)} />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <TextField label="Last Name" fullWidth value={formData.lastName} onChange={(e) => handleInputChange("lastName", e.target.value)} />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6, md: 4 }}>
                    <TextField
                      label="Date of Birth"
                      type="date"
                      fullWidth
                      InputLabelProps={{ shrink: true }}
                      value={formData.dateOfBirth}
                      onChange={(e) => handleInputChange("dateOfBirth", e.target.value)}
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6, md: 4 }}>
                    <FormControl fullWidth>
                      <InputLabel>Gender</InputLabel>
                      <Select value={formData.gender} label="Gender" onChange={(e) => handleInputChange("gender", e.target.value)}>
                        <MenuItem value="">Not set</MenuItem>
                        <MenuItem value="MALE">Male</MenuItem>
                        <MenuItem value="FEMALE">Female</MenuItem>
                        <MenuItem value="OTHER">Other</MenuItem>
                      </Select>
                    </FormControl>
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6, md: 4 }}>
                    <TextField
                      label="CNIC / B-Form"
                      fullWidth
                      value={formData.cnic}
                      onChange={(e) => handleInputChange("cnic", maskCNIC(e.target.value))}
                      placeholder="XXXXX-XXXXXXX-X"
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6, md: 4 }}>
                    <FormControl fullWidth>
                      <InputLabel>Religion</InputLabel>
                      <Select value={formData.religion} label="Religion" onChange={(e) => handleInputChange("religion", e.target.value)}>
                        <MenuItem value="ISLAM">Islam</MenuItem>
                        <MenuItem value="CHRISTIANITY">Christianity</MenuItem>
                        <MenuItem value="HINDUISM">Hinduism</MenuItem>
                        <MenuItem value="SIKHISM">Sikhism</MenuItem>
                        <MenuItem value="OTHER">Other</MenuItem>
                      </Select>
                    </FormControl>
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6, md: 4 }}>
                    <TextField label="Nationality" fullWidth value={formData.nationality} onChange={(e) => handleInputChange("nationality", e.target.value)} />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6, md: 4 }}>
                    <FormControl fullWidth>
                      <InputLabel>Blood Group</InputLabel>
                      <Select value={formData.bloodGroup} label="Blood Group" onChange={(e) => handleInputChange("bloodGroup", e.target.value)}>
                        <MenuItem value="A_POSITIVE">A+</MenuItem>
                        <MenuItem value="A_NEGATIVE">A-</MenuItem>
                        <MenuItem value="B_POSITIVE">B+</MenuItem>
                        <MenuItem value="B_NEGATIVE">B-</MenuItem>
                        <MenuItem value="AB_POSITIVE">AB+</MenuItem>
                        <MenuItem value="AB_NEGATIVE">AB-</MenuItem>
                        <MenuItem value="O_POSITIVE">O+</MenuItem>
                        <MenuItem value="O_NEGATIVE">O-</MenuItem>
                      </Select>
                    </FormControl>
                  </Grid>
                </Grid>
              </EditSection>

              <EditSection id="contact" open={openSection === "contact"} onToggle={() => toggle("contact")} title="Contact details" subtitle="Address, phone and email" icon={<ContactIcon />} delay={0.1}>
                <Grid container spacing={2}>
                  <Grid size={{ xs: 12, md: 8 }}>
                    <TextField label="Address" fullWidth value={formData.address} onChange={(e) => handleInputChange("address", e.target.value)} />
                  </Grid>
                  <Grid size={{ xs: 12, md: 4 }}>
                    <TextField label="City" fullWidth value={formData.city} onChange={(e) => handleInputChange("city", e.target.value)} />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <TextField
                      label="Phone"
                      fullWidth
                      value={formData.phone}
                      onChange={(e) => handleInputChange("phone", maskPhone(e.target.value))}
                      placeholder="03XX-XXXXXXX"
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <TextField label="Email" type="email" fullWidth value={formData.email} onChange={(e) => handleInputChange("email", e.target.value)} />
                  </Grid>
                </Grid>
              </EditSection>

              <EditSection id="academic" open={openSection === "academic"} onToggle={() => toggle("academic")} title="Academic details" subtitle="Class, section and status" icon={<SchoolIcon />} delay={0.15}>
                <Grid container spacing={2}>
                  <Grid size={{ xs: 12, sm: 4 }}>
                    <FormControl fullWidth>
                      <InputLabel>Class</InputLabel>
                      <Select value={formData.classId} label="Class" onChange={(e) => handleClassChange(e.target.value)}>
                        {classes.map((cls) => (
                          <MenuItem key={cls.id} value={cls.id}>
                            {cls.name}
                          </MenuItem>
                        ))}
                      </Select>
                    </FormControl>
                  </Grid>
                  <Grid size={{ xs: 12, sm: 4 }}>
                    <FormControl fullWidth disabled={!formData.classId}>
                      <InputLabel>Section</InputLabel>
                      <Select value={formData.sectionId} label="Section" onChange={(e) => handleInputChange("sectionId", e.target.value)}>
                        {sections.map((sec) => (
                          <MenuItem key={sec.id} value={sec.id}>
                            {sec.name}
                          </MenuItem>
                        ))}
                      </Select>
                    </FormControl>
                  </Grid>
                  <Grid size={{ xs: 12, sm: 4 }}>
                    <FormControl fullWidth>
                      <InputLabel>Status</InputLabel>
                      <Select value={formData.status} label="Status" onChange={(e) => handleInputChange("status", e.target.value)}>
                        <MenuItem value="ACTIVE">Active</MenuItem>
                        <MenuItem value="INACTIVE">Inactive</MenuItem>
                        <MenuItem value="GRADUATED">Graduated</MenuItem>
                        <MenuItem value="TRANSFERRED">Transferred</MenuItem>
                        <MenuItem value="EXPELLED">Expelled</MenuItem>
                      </Select>
                    </FormControl>
                  </Grid>
                </Grid>
              </EditSection>

              <EditSection id="guardian" open={openSection === "guardian"} onToggle={() => toggle("guardian")} title="Parent / guardian" subtitle="Family details and sibling links" icon={<FamilyIcon />} delay={0.2}>
                <Grid container spacing={2}>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <TextField fullWidth label="Father Name" value={formData.fatherName} onChange={(e) => handleInputChange("fatherName", e.target.value)} />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <TextField fullWidth label="Mother Name" value={formData.motherName} onChange={(e) => handleInputChange("motherName", e.target.value)} />
                  </Grid>
                  <Grid size={{ xs: 12 }}>
                    <SubHeading>Guardian</SubHeading>
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6, md: 4 }}>
                    <TextField fullWidth label="Guardian Name" value={formData.guardianName} onChange={(e) => handleInputChange("guardianName", e.target.value)} />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6, md: 4 }}>
                    <FormControl fullWidth>
                      <InputLabel>Relationship</InputLabel>
                      <Select value={formData.guardianRelation} label="Relationship" onChange={(e) => handleInputChange("guardianRelation", e.target.value)}>
                        <MenuItem value="">Not set</MenuItem>
                        {/* Keep older values (e.g. from the mobile app) selectable */}
                        {[
                          ...GUARDIAN_RELATIONS,
                          ...(formData.guardianRelation && !GUARDIAN_RELATIONS.includes(formData.guardianRelation)
                            ? [formData.guardianRelation]
                            : []),
                        ].map((r) => (
                          <MenuItem key={r} value={r}>
                            {r.charAt(0) + r.slice(1).toLowerCase()}
                          </MenuItem>
                        ))}
                      </Select>
                    </FormControl>
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6, md: 4 }}>
                    <TextField
                      fullWidth
                      label="Guardian CNIC"
                      placeholder="XXXXX-XXXXXXX-X"
                      value={formData.guardianCnic}
                      onChange={(e) => handleInputChange("guardianCnic", maskCNIC(e.target.value))}
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6, md: 4 }}>
                    <TextField
                      fullWidth
                      label="Guardian Phone (optional)"
                      placeholder="03XX-XXXXXXX"
                      value={formData.guardianPhone}
                      onChange={(e) => handleInputChange("guardianPhone", maskPhone(e.target.value))}
                      helperText="For emergencies and complaints"
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6, md: 4 }}>
                    <TextField
                      fullWidth
                      label="WhatsApp Number"
                      placeholder="03XX-XXXXXXX"
                      value={formData.guardianWhatsapp}
                      onChange={(e) => handleInputChange("guardianWhatsapp", maskPhone(e.target.value))}
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6, md: 4 }}>
                    <TextField
                      fullWidth
                      label="Emergency Contact"
                      placeholder="03XX-XXXXXXX"
                      value={formData.guardianPhone2}
                      onChange={(e) => handleInputChange("guardianPhone2", maskPhone(e.target.value))}
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6, md: 4 }}>
                    <TextField fullWidth label="Guardian Email" type="email" value={formData.guardianEmail} onChange={(e) => handleInputChange("guardianEmail", e.target.value)} />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6, md: 4 }}>
                    <TextField fullWidth label="Occupation" value={formData.guardianOccupation} onChange={(e) => handleInputChange("guardianOccupation", e.target.value)} />
                  </Grid>
                  <Grid size={{ xs: 12, md: 4 }}>
                    <TextField fullWidth label="Guardian Address" value={formData.guardianAddress} onChange={(e) => handleInputChange("guardianAddress", e.target.value)} />
                  </Grid>
                  {family && (
                    <Grid size={{ xs: 12 }}>
                      <Box
                        sx={{
                          px: 2,
                          py: 1,
                          borderRadius: "12px",
                          bgcolor: "rgba(26,74,156,0.06)",
                          border: "1px solid rgba(26,74,156,0.15)",
                        }}
                      >
                        <FormControlLabel
                          control={<Checkbox checked={applyToFamily} onChange={(e) => setApplyToFamily(e.target.checked)} />}
                          label={
                            <Typography variant="body2" fontWeight={600} color="#0d2a5c">
                              {family.siblingCount > 0
                                ? `Also update the family record and the guardian details of ${family.siblingCount} sibling${family.siblingCount === 1 ? "" : "s"}`
                                : "Also update the linked family (parent) record"}
                            </Typography>
                          }
                        />
                      </Box>
                    </Grid>
                  )}
                  <Grid size={{ xs: 12 }}>
                    <FamilyLinkPanel studentId={id} defaultName={(formData.guardianName || formData.fatherName || "").trim()} />
                  </Grid>
                </Grid>
              </EditSection>

              <EditSection id="balance" open={openSection === "balance"} onToggle={() => toggle("balance")} title="Opening balance" subtitle="Dues from before the student was added" icon={<WalletIcon />} delay={0.25}>
                <Grid container spacing={2} alignItems="center">
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <TextField
                      label="Previous dues (Rs.)"
                      type="number"
                      fullWidth
                      value={openingBalanceValue}
                      onChange={(e) => setOpeningBalanceValue(e.target.value)}
                      inputProps={{ min: openingBalance?.paid ?? 0, step: "any" }}
                      placeholder="0"
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <Typography variant="body2" color="text.secondary">
                      {openingBalance
                        ? `Rs. ${openingBalance.paid.toLocaleString()} received so far, Rs. ${Math.max(
                            0,
                            openingBalance.total - openingBalance.paid
                          ).toLocaleString()} left.${openingBalance.paid > 0 ? "" : " Enter 0 to remove it."}`
                        : "Cleared first when fees are paid. Leave empty if there are no previous dues."}
                    </Typography>
                  </Grid>
                </Grid>
              </EditSection>
            </Stack>
          </Grid>
        </Grid>

        {/* Save bar: appears once something has been changed */}
        {isDirty && (
        <Paper
          elevation={0}
          sx={{
            position: "fixed",
            bottom: 16,
            left: 0,
            right: 0,
            mx: "auto",
            width: "fit-content",
            maxWidth: "calc(100% - 32px)",
            zIndex: 20,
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
          <Button onClick={() => router.push(`/students/${id}`)} sx={{ borderRadius: "10px" }}>
            Cancel
          </Button>
          <Button
            variant="contained"
            startIcon={saving ? <CircularProgress size={16} color="inherit" /> : <SaveIcon />}
            onClick={handleSave}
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
      <Typography sx={{ fontSize: 11, fontWeight: 800, letterSpacing: "1px", color: "text.secondary", textTransform: "uppercase" }}>
        {children}
      </Typography>
      <Box sx={{ flex: 1, height: "1px", bgcolor: "rgba(13,42,92,0.1)" }} />
    </Box>
  );
}
