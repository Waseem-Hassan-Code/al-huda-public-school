"use client";

// Printable certificates:
//  - AwardCertificate: A4 landscape, ornamental frame, school crest watermark,
//    script name, category emblem and signatures.
//  - FormalCertificate: A4 portrait on the school letterhead, for school
//    leaving and character certificates.

import { Box } from "@mui/material";
import type { ReactNode } from "react";
import { CertificateType } from "./catalog";
import Emblem from "./Emblem";
import { cinzel, fontSet, garamond, script } from "./fonts";
import { withDefaults, type CertDesign } from "./design";
import { ModernAward, ElegantAward, PlayfulAward, MinimalAward } from "./AwardStyles";
import { Letterhead } from "@/components/print/A4Document";
import { longDate } from "@/lib/school-info";
import { useSchoolInfo } from "@/hooks/useSchoolInfo";

export interface CertStudent {
  id: string;
  registrationNo: string;
  rollNo?: string | null;
  firstName: string;
  lastName: string;
  fatherName?: string | null;
  motherName?: string | null;
  cnic?: string | null;
  religion?: string | null;
  nationality?: string | null;
  address?: string | null;
  gender?: string | null;
  dateOfBirth?: string | null;
  admissionDate?: string | null;
  previousClass?: string | null;
  className?: string | null;
  sectionName?: string | null;
  admittedClass?: string | null;
  sessionName?: string | null;
  outstanding?: number;
}

export interface CertDetails {
  event: string;
  position: string;
  sport: string;
  icon: string;
  text: string;
  date: string;
  leftSignTitle: string;
  leftSignName: string;
  rightSignTitle: string;
  rightSignName: string;
  /** Formal certificates */
  leavingDate: string;
  reason: string;
  conduct: string;
  remarks: string;
  showDues: boolean;
}

export const pron = (s: CertStudent) => {
  const f = s.gender === "FEMALE";
  return { he: f ? "she" : "he", He: f ? "She" : "He", his: f ? "her" : "his", His: f ? "Her" : "His", him: f ? "her" : "him", rel: f ? "D/o" : "S/o" };
};

export function fillText(t: string, s: CertStudent, d: CertDetails): string {
  const p = pron(s);
  const year = String(new Date(d.date || Date.now()).getFullYear());
  const cls = [s.className, s.sectionName].filter(Boolean).join(" ");
  const map: Record<string, string> = {
    name: `${s.firstName} ${s.lastName}`.trim(),
    event: d.event.replace(/\{year\}/g, year).replace(/\{session\}/g, s.sessionName ?? year),
    position: d.position,
    sport: d.sport,
    class: cls || "the class",
    date: d.date ? longDate(d.date) : "",
    session: s.sessionName ?? year,
    year,
    conduct: (d.conduct || "good").toLowerCase(),
    ...p,
  };
  return t.replace(/\{(\w+)\}/g, (m, k) => map[k] ?? m);
}

const ONES = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];
const ORD = ["", "First", "Second", "Third", "Fourth", "Fifth", "Sixth", "Seventh", "Eighth", "Ninth", "Tenth", "Eleventh", "Twelfth", "Thirteenth", "Fourteenth", "Fifteenth", "Sixteenth", "Seventeenth", "Eighteenth", "Nineteenth"];
const words = (n: number): string => (n < 20 ? ONES[n] : TENS[Math.floor(n / 10)] + (n % 10 ? ` ${ONES[n % 10]}` : ""));
const ordinal = (n: number) => (n < 20 ? ORD[n] : n % 10 === 0 ? TENS[n / 10].replace(/y$/, "ieth") : `${TENS[Math.floor(n / 10)]} ${ORD[n % 10]}`);
const yearWords = (y: number) => (y >= 2000 ? `Two Thousand${y % 100 ? ` ${words(y % 100)}` : ""}` : `${words(Math.floor(y / 100))} ${words(y % 100)}`);

/** 2014-03-21 → "Twenty First March, Two Thousand Fourteen" */
export function dateInWords(d?: string | null): string {
  if (!d) return "-";
  const dt = new Date(d);
  if (isNaN(dt.getTime())) return "-";
  return `${ordinal(dt.getDate())} ${dt.toLocaleDateString("en-GB", { month: "long" })}, ${yearWords(dt.getFullYear())}`;
}

/** Gold flourish for frame corners */
function Corner({ color, style }: { color: string; style: React.CSSProperties }) {
  return (
    <svg viewBox="0 0 100 100" width="34mm" height="34mm" style={{ position: "absolute", ...style }}>
      <g fill="none" stroke={color} strokeWidth="1.6" strokeLinecap="round">
        <path d="M6 94 L6 22 Q6 6 22 6 L94 6" />
        <path d="M14 94 L14 28 Q14 14 28 14 L94 14" strokeWidth="0.8" />
        <path d="M22 40 Q22 22 40 22" />
        <path d="M30 6 Q36 20 22 26 Q8 32 6 44" strokeWidth="1" />
        <path d="M6 30 Q20 36 26 22 Q32 8 44 6" strokeWidth="1" />
      </g>
      <circle cx="22" cy="22" r="4.2" fill={color} />
      <circle cx="22" cy="22" r="1.6" fill="#fff" />
      <path d="M40 22 l5 -3 l5 3 l-5 3 z M22 40 l-3 5 l3 5 l3 -5 z" fill={color} />
    </svg>
  );
}

export function Signature({ title, name, font }: { title: string; name: string; font?: string }) {
  return (
    <Box sx={{ width: "62mm", textAlign: "center" }}>
      <Box sx={{ height: "10mm", fontFamily: script.style.fontFamily, fontSize: "26px", color: "#333", lineHeight: "10mm" }}>
        {" "}
      </Box>
      <Box sx={{ borderTop: "1.3px solid #333", pt: "1.5mm", fontFamily: font ?? cinzel.style.fontFamily, fontWeight: 700, fontSize: "12.5px", letterSpacing: "1px" }}>
        {title}
      </Box>
      {name && <Box sx={{ fontFamily: garamond.style.fontFamily, fontSize: "14px", fontStyle: "italic", color: "#444" }}>{name}</Box>}
    </Box>
  );
}

/** Page background for a design */
export function pageBackground(d: CertDesign, tint: string) {
  if (d.background === "white") return "#ffffff";
  if (d.background === "parchment") return "radial-gradient(ellipse at center, #fffdf6 0%, #fbf3df 70%, #f3e6c4 100%)";
  return `radial-gradient(ellipse at center, #ffffff 0%, #ffffff 45%, ${tint} 100%)`;
}

/** The border of a certificate: ornate (three lines), double, simple or none */
export function Frame({ d, primary, accent, inset = 6 }: { d: CertDesign; primary: string; accent: string; inset?: number }) {
  if (d.border === "none") return null;
  if (d.border === "simple") return <Box sx={{ position: "absolute", inset: `${inset + 2}mm`, border: `0.8mm solid ${primary}` }} />;
  if (d.border === "double")
    return (
      <>
        <Box sx={{ position: "absolute", inset: `${inset}mm`, border: `1.6mm solid ${primary}` }} />
        <Box sx={{ position: "absolute", inset: `${inset + 3}mm`, border: `0.4mm solid ${accent}` }} />
      </>
    );
  return (
    <>
      <Box sx={{ position: "absolute", inset: `${inset}mm`, border: `2.5mm solid ${primary}` }} />
      <Box sx={{ position: "absolute", inset: `${inset + 3.5}mm`, border: `0.6mm solid ${accent}` }} />
      <Box sx={{ position: "absolute", inset: `${inset + 5}mm`, border: `0.25mm solid ${accent}` }} />
    </>
  );
}

export const shortPos = (p: string) =>
  /first|winner|1st/i.test(p) ? "1st" : /second|runner|2nd/i.test(p) ? "2nd" : /third|3rd/i.test(p) ? "3rd" : /best|man of/i.test(p) ? "Best" : "";

export function AwardCertificate({
  type,
  student,
  details,
  number,
  design,
}: {
  type: CertificateType;
  student: CertStudent;
  details: CertDetails;
  number?: string;
  design?: CertDesign;
}) {
  const school = useSchoolInfo();
  const d = design ?? withDefaults(type);
  const f = fontSet(d.font);
  const t = type.theme;
  const p = pron(student);
  const name = `${student.firstName} ${student.lastName}`.trim();
  const cls = [student.className, student.sectionName].filter(Boolean).join(" · ");
  const kind = type.id === "sports" && details.sport ? `ACHIEVEMENT IN ${details.sport.toUpperCase()}` : type.kind;
  return (
    <Box
      className="cert-page cert-landscape"
      sx={{
        width: "297mm",
        height: "210mm",
        boxSizing: "border-box",
        position: "relative",
        overflow: "hidden",
        color: "#1d1d1d",
        background: pageBackground(d, t.tint),
        WebkitPrintColorAdjust: "exact",
        printColorAdjust: "exact",
      }}
    >
      {/* Frame */}
      <Frame d={d} primary={t.primary} accent={t.accent} />
      {d.border === "ornate" && (
        <>
          <Corner color={t.accent} style={{ left: "11mm", top: "11mm" }} />
          <Corner color={t.accent} style={{ right: "11mm", top: "11mm", transform: "scaleX(-1)" }} />
          <Corner color={t.accent} style={{ left: "11mm", bottom: "11mm", transform: "scaleY(-1)" }} />
          <Corner color={t.accent} style={{ right: "11mm", bottom: "11mm", transform: "scale(-1,-1)" }} />
        </>
      )}

      {/* Crest watermark */}
      {d.showWatermark && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src="/api/school-logo"
          alt=""
          style={{ position: "absolute", left: "50%", top: "52%", width: "118mm", transform: "translate(-50%,-50%)", opacity: 0.055 }}
        />
      )}

      <Box sx={{ position: "absolute", inset: "16mm 24mm 14mm", display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center" }}>
        {/* School */}
        <Box sx={{ display: "flex", alignItems: "center", gap: "5mm" }}>
          {d.showLogo && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src="/api/school-logo" alt="" style={{ width: "21mm", height: "21mm", objectFit: "contain" }} />
          )}
          <Box>
            <Box sx={{ fontFamily: f.head, fontWeight: 800, fontSize: "21px", color: t.primary, letterSpacing: "1.5px" }}>
              {school.name.toUpperCase()}
            </Box>
            <Box sx={{ fontSize: "15px", color: t.primary, direction: "rtl", mt: "1px" }}>{school.nameUrdu}</Box>
          </Box>
        </Box>

        {/* Title */}
        <Box sx={{ mt: "5mm", fontFamily: f.head, fontWeight: 800, fontSize: d.title.length > 14 ? "44px" : "58px", letterSpacing: d.title.length > 14 ? "5px" : "10px", color: t.primary, lineHeight: 1 }}>
          {d.title}
        </Box>
        <Box sx={{ position: "relative", mt: "3mm", px: "12mm", py: "1.6mm", background: `linear-gradient(90deg, ${t.accent}, #e9c46a, ${t.accent})`, color: "#fff", clipPath: "polygon(0 0, 100% 0, 96% 50%, 100% 100%, 0 100%, 4% 50%)" }}>
          <Box sx={{ fontFamily: f.head, fontWeight: 700, fontSize: "14px", letterSpacing: "4px" }}>{d.subtitle.trim() ? d.subtitle : `OF ${kind}`}</Box>
        </Box>

        <Box sx={{ mt: "6mm", fontFamily: f.body, fontStyle: f.italic ? "italic" : "normal", fontSize: `${19 * d.textScale}px`, color: "#444" }}>
          {d.presented}
        </Box>
        <Box
          sx={{
            mt: "1mm",
            fontFamily: f.name,
            fontWeight: f.nameWeight,
            fontSize: name.length > 22 ? (f.italic ? "50px" : "40px") : f.italic ? "60px" : "48px",
            color: t.primary,
            lineHeight: 1.15,
            px: "10mm",
            borderBottom: `1px solid ${t.accent}`,
            minWidth: "150mm",
          }}
        >
          {name}
        </Box>
        <Box sx={{ mt: "2mm", fontFamily: f.head, fontSize: "12.5px", letterSpacing: "1.5px", color: "#555", display: d.showStudentLine ? "block" : "none" }}>
          {[student.fatherName ? `${p.rel} ${student.fatherName}` : "", cls ? `Class ${cls.replace(/^class\s+/i, "")}` : "", student.registrationNo ? `Reg. ${student.registrationNo}` : ""]
            .filter(Boolean)
            .join("   ·   ")}
        </Box>
        <Box sx={{ mt: "4mm", maxWidth: "205mm", fontFamily: f.body, fontSize: `${19.5 * d.textScale}px`, lineHeight: 1.5, color: "#2a2a2a" }}>
          {fillText(details.text, student, details)}
        </Box>

        <Box sx={{ flex: 1 }} />

        {/* Signatures + emblem */}
        <Box sx={{ width: "100%", display: "flex", alignItems: "flex-end", justifyContent: "space-between" }}>
          <Signature title={details.leftSignTitle} name={details.leftSignName} font={f.head} />
          <Box sx={{ display: "flex", flexDirection: "column", alignItems: "center", mb: "-2mm", visibility: d.showEmblem ? "visible" : "hidden" }}>
            <Emblem icon={details.icon || type.icon} color={t.primary} accent={t.accent} size={92} label={type.showPosition ? shortPos(details.position) : ""} />
          </Box>
          <Signature title={details.rightSignTitle} name={details.rightSignName} font={f.head} />
        </Box>
        <Box sx={{ width: "100%", display: "flex", justifyContent: "space-between", mt: "2mm", fontFamily: f.body, fontSize: "13px", color: "#555" }}>
          <span>Date: {details.date ? longDate(details.date) : ""}</span>
          {d.showNumber && <span>Certificate No: {number ?? "assigned on printing"}</span>}
        </Box>
      </Box>
    </Box>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <tr>
      <Box component="td" sx={{ py: "1.8mm", pr: "4mm", width: "62mm", fontWeight: 700, color: "#0d2a5c", verticalAlign: "top", whiteSpace: "nowrap" }}>
        {label}
      </Box>
      <Box component="td" sx={{ py: "1.8mm", borderBottom: "1px dotted #8a96ad", verticalAlign: "top" }}>
        {children || " "}
      </Box>
    </tr>
  );
}

export function FormalCertificate({
  type,
  student,
  details,
  number,
  design,
}: {
  type: CertificateType;
  student: CertStudent;
  details: CertDetails;
  number?: string;
  design?: CertDesign;
}) {
  const school = useSchoolInfo();
  const d = design ?? withDefaults(type);
  const f = fontSet(d.font);
  const t = type.theme;
  const p = pron(student);
  const name = `${student.firstName} ${student.lastName}`.trim();
  const cls = [student.className, student.sectionName].filter(Boolean).join(" ");
  const isLeaving = type.layout === "leaving";
  const isBirth = type.layout === "birth";
  const titleCase = (v?: string | null) => (v ? v.charAt(0) + v.slice(1).toLowerCase() : "-");
  const dues =
    student.outstanding && student.outstanding > 0 ? `Rs. ${Math.round(student.outstanding).toLocaleString()} outstanding` : "All dues cleared";

  return (
    <Box
      className="cert-page cert-portrait"
      sx={{
        width: "210mm",
        height: "297mm",
        boxSizing: "border-box",
        position: "relative",
        background: d.background === "white" ? "#fff" : pageBackground(d, t.tint),
        p: "10mm",
        fontFamily: f.body,
        fontSize: `${d.textScale * 100}%`,
        color: "#111",
        WebkitPrintColorAdjust: "exact",
        printColorAdjust: "exact",
      }}
    >
      {d.format !== "minimal" && <Frame d={d} primary={t.primary} accent={t.accent} inset={7} />}
      {d.showWatermark && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src="/api/school-logo" alt="" style={{ position: "absolute", left: "50%", top: "55%", width: "120mm", transform: "translate(-50%,-50%)", opacity: 0.05 }} />
      )}

      <Box sx={{ position: "relative", height: "100%", p: "8mm 12mm", boxSizing: "border-box", display: "flex", flexDirection: "column" }}>
        {d.format === "modern" ? (
          <Box sx={{ mx: "-12mm", mt: "-8mm", mb: "5mm", px: "12mm", pt: "6mm", pb: "1mm", background: `linear-gradient(180deg, ${t.primary}14, ${t.primary}05)`, borderBottom: `2mm solid ${t.primary}` }}>
            <Letterhead />
          </Box>
        ) : (
          <Letterhead />
        )}
        <Box sx={{ display: "flex", justifyContent: "space-between", fontSize: "15px", mb: "6mm" }}>
          <span style={{ visibility: d.showNumber ? "visible" : "hidden" }}>
            <strong>Certificate No:</strong> {number ?? "assigned on printing"}
          </span>
          <span>
            <strong>Date:</strong> {details.date ? longDate(details.date) : ""}
          </span>
        </Box>
        <Box sx={{ textAlign: "center", mb: "7mm" }}>
          <Box
            sx={{
              display: "inline-block",
              fontFamily: f.head,
              fontWeight: 800,
              fontSize: "26px",
              letterSpacing: "4px",
              color: d.format === "modern" ? "#fff" : t.primary,
              bgcolor: d.format === "modern" ? t.primary : "transparent",
              px: d.format === "modern" ? "8mm" : 0,
              py: d.format === "modern" ? "2mm" : 0,
              borderRadius: d.format === "modern" ? "2mm" : 0,
              borderBottom: d.format === "modern" ? "none" : `2px solid ${t.accent}`,
              pb: d.format === "modern" ? "2mm" : "1mm",
            }}
          >
            {d.title || (isLeaving ? "SCHOOL LEAVING CERTIFICATE" : isBirth ? "BIRTH CERTIFICATE" : "CHARACTER CERTIFICATE")}
          </Box>
        </Box>

        {isBirth ? (
          <>
            <Box sx={{ fontSize: "16.5px", lineHeight: 1.8, textAlign: "justify", mb: "5mm" }}>
              This is to certify that according to the admission register of <strong>{school.name}</strong>, the particulars of{" "}
              <strong>{name}</strong> are as follows:
            </Box>
            <Box component="table" sx={{ width: "100%", borderCollapse: "collapse", fontSize: "15.5px" }}>
              <tbody>
                <Row label="Name of student">
                  <strong>{name}</strong>
                </Row>
                <Row label="Father's name">{student.fatherName || "-"}</Row>
                {student.motherName && <Row label="Mother's name">{student.motherName}</Row>}
                <Row label="Gender">{titleCase(student.gender)}</Row>
                <Row label="Date of birth (figures)">
                  <strong>{student.dateOfBirth ? longDate(student.dateOfBirth) : "-"}</strong>
                </Row>
                <Row label="Date of birth (words)">{dateInWords(student.dateOfBirth)}</Row>
                {student.cnic && <Row label="B-Form / CNIC No">{student.cnic}</Row>}
                <Row label="Admission / Reg. No">{student.registrationNo}</Row>
                <Row label="Date of admission">{student.admissionDate ? longDate(student.admissionDate) : "-"}</Row>
                <Row label="Present class">{cls || "-"}</Row>
                {student.religion && <Row label="Religion">{titleCase(student.religion)}</Row>}
                {student.nationality && <Row label="Nationality">{student.nationality}</Row>}
                {student.address && <Row label="Address">{student.address}</Row>}
                {details.remarks && <Row label="Remarks">{details.remarks}</Row>}
              </tbody>
            </Box>
            <Box sx={{ mt: "7mm", fontSize: "16.5px", lineHeight: 1.7, textAlign: "justify" }}>{fillText(details.text, student, details)}</Box>
          </>
        ) : isLeaving ? (
          <>
            <Box component="table" sx={{ width: "100%", borderCollapse: "collapse", fontSize: "15.5px" }}>
              <tbody>
                <Row label="Name of student">
                  <strong>{name}</strong>
                </Row>
                <Row label="Father's name">{student.fatherName}</Row>
                <Row label="Admission / Reg. No">{student.registrationNo}</Row>
                <Row label="Date of birth (figures)">{student.dateOfBirth ? longDate(student.dateOfBirth) : "-"}</Row>
                <Row label="Date of birth (words)">{dateInWords(student.dateOfBirth)}</Row>
                <Row label="Date of admission">{student.admissionDate ? longDate(student.admissionDate) : "-"}</Row>
                <Row label="Class at admission">{student.admittedClass || student.className || "-"}</Row>
                <Row label="Class at leaving">{cls || "-"}</Row>
                <Row label="Date of leaving">{details.leavingDate ? longDate(details.leavingDate) : "-"}</Row>
                <Row label="Reason for leaving">{details.reason}</Row>
                <Row label="Conduct">{details.conduct}</Row>
                {details.showDues && <Row label="School dues">{dues}</Row>}
                {details.remarks && <Row label="Remarks">{details.remarks}</Row>}
              </tbody>
            </Box>
            <Box sx={{ mt: "7mm", fontSize: "16.5px", lineHeight: 1.7, textAlign: "justify" }}>{fillText(details.text, student, details)}</Box>
          </>
        ) : (
          <Box sx={{ fontSize: "18px", lineHeight: 2, textAlign: "justify", "& p": { m: 0, mb: "5mm" } }}>
            <p>
              This is to certify that <strong>{name}</strong>
              {student.fatherName ? (
                <>
                  {" "}
                  {p.rel} <strong>{student.fatherName}</strong>
                </>
              ) : null}
              , bearing Registration No. <strong>{student.registrationNo}</strong>, has been a bonafide student of{" "}
              <strong>{school.name}</strong>
              {student.admissionDate ? ` from ${longDate(student.admissionDate)}` : ""}
              {details.leavingDate ? ` to ${longDate(details.leavingDate)}` : " till date"}
              {cls ? `, studying in ${cls}` : ""}
              {student.dateOfBirth ? `. According to the school record, ${p.his} date of birth is ${longDate(student.dateOfBirth)}` : ""}.
            </p>
            <p>{fillText(details.text, student, details)}</p>
            {details.remarks && <p>{details.remarks}</p>}
          </Box>
        )}

        <Box sx={{ flex: 1 }} />
        <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
          <Box sx={{ width: "32mm", height: "32mm", borderRadius: "50%", border: "1.5px dashed #999", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "12px", color: "#999" }}>
            School Stamp
          </Box>
          <Box sx={{ display: "flex", gap: "10mm" }}>
            {(isLeaving || isBirth) && (
              <Box sx={{ textAlign: "center", minWidth: "48mm" }}>
                <Box sx={{ borderTop: "1.3px solid #111", pt: "1.5mm", fontWeight: 700, fontSize: "14.5px" }}>{details.leftSignName || " "}</Box>
                <Box sx={{ fontSize: "14px" }}>{details.leftSignTitle}</Box>
              </Box>
            )}
            <Box sx={{ textAlign: "center", minWidth: "56mm" }}>
              <Box sx={{ borderTop: "1.3px solid #111", pt: "1.5mm", fontWeight: 700, fontSize: "14.5px" }}>{details.rightSignName || " "}</Box>
              <Box sx={{ fontSize: "14px" }}>{details.rightSignTitle}</Box>
            </Box>
          </Box>
        </Box>
        <Box sx={{ mt: "5mm", pt: "2mm", borderTop: `1px solid ${t.accent}`, fontSize: "12px", color: "#555", textAlign: "center" }}>
          This certificate is valid only with the school stamp and the Principal&apos;s signature.
        </Box>
      </Box>
    </Box>
  );
}

/** A very light version of a colour, for backgrounds */
function tintOf(hex: string) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return "#f5f7fb";
  const n = parseInt(m[1], 16);
  const mix = (c: number) => Math.round(c + (255 - c) * 0.9);
  return `rgb(${mix((n >> 16) & 255)}, ${mix((n >> 8) & 255)}, ${mix(n & 255)})`;
}

export function CertificateView(props: { type: CertificateType; student: CertStudent; details: CertDetails; number?: string; design?: Partial<CertDesign> | null }) {
  const design = withDefaults(props.type, props.design);
  // The design's colours replace the certificate's own
  const type: CertificateType = { ...props.type, theme: { primary: design.primary, accent: design.accent, tint: tintOf(design.primary) } };
  const p = { ...props, type, design };
  if (type.layout !== "award") return <FormalCertificate {...p} />;
  if (design.format === "modern") return <ModernAward {...p} />;
  if (design.format === "elegant") return <ElegantAward {...p} />;
  if (design.format === "playful") return <PlayfulAward {...p} />;
  if (design.format === "minimal") return <MinimalAward {...p} />;
  return <AwardCertificate {...p} />;
}
