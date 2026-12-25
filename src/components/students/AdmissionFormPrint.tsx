"use client";

// A4 admission form. With a student it prints their filled-in record (for the
// file); without one it prints a blank form for parents to fill by hand.

import { Box } from "@mui/material";
import type { ReactNode } from "react";
import { A4Page, GOLD, Letterhead, NAVY } from "@/components/print/A4Document";
import { longDate } from "@/lib/school-info";
import { useSchoolInfo } from "@/hooks/useSchoolInfo";

export interface AdmissionStudent {
  registrationNo?: string;
  rollNo?: string | null;
  firstName?: string;
  lastName?: string;
  fatherName?: string | null;
  motherName?: string | null;
  dateOfBirth?: string | null;
  gender?: string | null;
  cnic?: string | null;
  religion?: string | null;
  nationality?: string | null;
  bloodGroup?: string | null;
  address?: string | null;
  city?: string | null;
  phone?: string | null;
  photo?: string | null;
  class?: { name: string } | null;
  section?: { name: string } | null;
  academicYear?: { name: string } | null;
  admissionDate?: string | null;
  previousSchool?: string | null;
  previousClass?: string | null;
  guardianName?: string | null;
  guardianRelation?: string | null;
  guardianCnic?: string | null;
  guardianPhone?: string | null;
  guardianWhatsapp?: string | null;
  guardianPhone2?: string | null;
  guardianEmail?: string | null;
  guardianOccupation?: string | null;
  guardianAddress?: string | null;
  feePlan?: string | null;
  monthlyFee?: number | null;
  sessionFee?: number | null;
  openingBalance?: number | null;
}

const pretty = (v?: string | null) =>
  v ? v.replace(/_POSITIVE$/, "+").replace(/_NEGATIVE$/, "-").replace(/_/g, " ").toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()) : "";
const money = (n?: number | null) => (n && n > 0 ? `Rs. ${Math.round(n).toLocaleString()}` : "");

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Box sx={{ mb: "3mm" }}>
      <Box
        sx={{
          bgcolor: NAVY,
          color: "#fff",
          px: "3mm",
          py: "1mm",
          fontWeight: 700,
          fontSize: "12.5px",
          letterSpacing: "1.5px",
          mb: "2mm",
          borderLeft: `4px solid ${GOLD}`,
          WebkitPrintColorAdjust: "exact",
          printColorAdjust: "exact",
        }}
      >
        {title}
      </Box>
      <Box sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", columnGap: "6mm", rowGap: "1.2mm" }}>{children}</Box>
    </Box>
  );
}

/** Label with the value written on a line (an empty line when blank). */
function Field({ label, value, wide }: { label: string; value?: ReactNode; wide?: boolean }) {
  return (
    <Box sx={{ gridColumn: wide ? "1 / -1" : undefined, display: "flex", alignItems: "flex-end", gap: "2mm", minHeight: "6.2mm" }}>
      <Box sx={{ fontSize: "12.5px", fontWeight: 700, color: "#333", whiteSpace: "nowrap" }}>{label}:</Box>
      <Box sx={{ flex: 1, borderBottom: "1px solid #777", fontSize: "13.5px", pb: "0.5mm", minHeight: "5mm", fontFamily: "Arial, sans-serif" }}>
        {value || " "}
      </Box>
    </Box>
  );
}

function Check({ label, on }: { label: string; on?: boolean }) {
  return (
    <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: "1.2mm", mr: "4mm" }}>
      <Box component="span" sx={{ width: "3.4mm", height: "3.4mm", border: "1px solid #333", display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: "10px", lineHeight: 1 }}>
        {on ? "✓" : ""}
      </Box>
      {label}
    </Box>
  );
}

export default function AdmissionFormPrint({ student }: { student?: AdmissionStudent | null }) {
  const school = useSchoolInfo();
  const s = student ?? {};
  const blank = !student;
  const name = `${s.firstName ?? ""} ${s.lastName ?? ""}`.trim();
  const date = (d?: string | null) => (d ? longDate(d) : "");
  const sessionFee = s.feePlan === "SESSION";

  return (
    <A4Page>
      <Letterhead compact />
      <Box sx={{ display: "flex", gap: "6mm", alignItems: "flex-start", mb: "3mm" }}>
        <Box sx={{ flex: 1 }}>
          <Box sx={{ fontSize: "24px", fontWeight: 800, letterSpacing: "4px", color: NAVY }}>ADMISSION FORM</Box>
          <Box sx={{ fontSize: "13px", color: "#444", mt: "1mm" }}>
            Session: <strong>{s.academicYear?.name ?? "____________"}</strong>
          </Box>
          <Box sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", columnGap: "6mm", mt: "2mm" }}>
            <Field label="Registration No" value={s.registrationNo} />
            <Field label="Admission date" value={date(s.admissionDate)} />
            <Field label="Class" value={[s.class?.name, s.section?.name].filter(Boolean).join(" · ")} />
            <Field label="Roll No" value={s.rollNo} />
          </Box>
        </Box>
        <Box
          sx={{
            width: "33mm",
            height: "42mm",
            border: `1.5px solid ${NAVY}`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            textAlign: "center",
            fontSize: "11px",
            color: "#888",
            overflow: "hidden",
            flexShrink: 0,
          }}
        >
          {s.photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={s.photo} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
          ) : (
            <span>
              Paste recent
              <br />
              passport-size
              <br />
              photograph
            </span>
          )}
        </Box>
      </Box>

      <Section title="STUDENT INFORMATION">
        <Field label="Full name" value={name} wide />
        <Field label="Date of birth" value={date(s.dateOfBirth)} />
        <Field label="B-Form / CNIC" value={s.cnic} />
        <Box sx={{ display: "flex", alignItems: "center", fontSize: "12.5px", minHeight: "6.2mm" }}>
          <strong style={{ marginRight: "3mm" }}>Gender:</strong>
          <Check label="Male" on={s.gender === "MALE"} />
          <Check label="Female" on={s.gender === "FEMALE"} />
        </Box>
        <Field label="Blood group" value={pretty(s.bloodGroup)} />
        <Field label="Religion" value={blank ? "" : pretty(s.religion)} />
        <Field label="Nationality" value={blank ? "" : s.nationality} />
        <Field label="Home address" value={[s.address, s.city].filter(Boolean).join(", ")} wide />
        <Field label="Previous school" value={s.previousSchool} />
        <Field label="Previous class" value={s.previousClass} />
      </Section>

      <Section title="PARENT / GUARDIAN INFORMATION">
        <Field label="Father's name" value={s.fatherName} />
        <Field label="Mother's name" value={s.motherName} />
        <Field label="Guardian's name" value={s.guardianName} />
        <Field label="Relation" value={pretty(s.guardianRelation)} />
        <Field label="Guardian CNIC" value={s.guardianCnic} />
        <Field label="Occupation" value={s.guardianOccupation} />
        <Field label="Phone" value={s.guardianPhone} />
        <Field label="WhatsApp" value={s.guardianWhatsapp} />
        <Field label="Emergency phone" value={s.guardianPhone2} />
        <Field label="Email" value={s.guardianEmail} />
        <Field label="Address (if different)" value={s.guardianAddress} wide />
      </Section>

      <Section title="FEE DETAILS (OFFICE USE)">
        <Box sx={{ display: "flex", alignItems: "center", fontSize: "12.5px", minHeight: "6.2mm" }}>
          <strong style={{ marginRight: "3mm" }}>Fee plan:</strong>
          <Check label="Monthly" on={!blank && !sessionFee} />
          <Check label="Per session" on={!blank && sessionFee} />
        </Box>
        <Field label={sessionFee ? "Session fee" : "Monthly fee"} value={money(sessionFee ? s.sessionFee : s.monthlyFee)} />
        <Field label="Previous balance" value={money(s.openingBalance)} />
        <Field label="Admission fee received" value="" />
      </Section>

      <Box sx={{ border: `1px solid ${GOLD}`, p: "3mm", fontSize: "12px", lineHeight: 1.6, mb: "3mm" }}>
        <strong>Declaration by parent / guardian:</strong> I certify that the information given above is correct. I agree to
        follow the rules of {school.name}, pay the fees on time, and inform the school of any change in contact details. The
        phone number above will be used to contact me in case of any emergency or complaint.
      </Box>

      <Box sx={{ flex: 1 }} />
      <Box sx={{ display: "flex", justifyContent: "space-between", gap: "10mm", mt: "10mm" }}>
        {["Parent / Guardian signature", "Admission In-charge", "Principal"].map((l) => (
          <Box key={l} sx={{ flex: 1, textAlign: "center", borderTop: "1.2px solid #111", pt: "1.5mm", fontSize: "12px", fontWeight: 600 }}>
            {l}
          </Box>
        ))}
      </Box>
      <Box sx={{ mt: "3mm", fontSize: "10px", color: "#666", textAlign: "center" }}>
        {blank ? "Please write clearly in capital letters." : `Printed from the school record on ${longDate(new Date())}.`}
      </Box>
    </A4Page>
  );
}
