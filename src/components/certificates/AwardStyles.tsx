"use client";

// More formats for award certificates (A4 landscape): Modern, Elegant, Playful and
// Minimal. Classic is AwardCertificate in Certificates.tsx. Every format uses the
// design's colours, fonts and choices (logo, watermark, emblem, number...).
import { Box } from "@mui/material";
import type { CertificateType } from "./catalog";
import type { CertDesign } from "./design";
import Emblem from "./Emblem";
import { fontSet } from "./fonts";
import { Frame, Signature, fillText, pageBackground, pron, shortPos, type CertDetails, type CertStudent } from "./Certificates";
import { longDate } from "@/lib/school-info";
import { useSchoolInfo } from "@/hooks/useSchoolInfo";

type Props = { type: CertificateType; student: CertStudent; details: CertDetails; number?: string; design: CertDesign };

function facts(type: CertificateType, student: CertStudent, details: CertDetails) {
  const p = pron(student);
  const name = `${student.firstName} ${student.lastName}`.trim();
  const cls = [student.className, student.sectionName].filter(Boolean).join(" · ");
  const kind = type.id === "sports" && details.sport ? `ACHIEVEMENT IN ${details.sport.toUpperCase()}` : type.kind;
  const line = [student.fatherName ? `${p.rel} ${student.fatherName}` : "", cls ? `Class ${cls.replace(/^class\s+/i, "")}` : "", student.registrationNo ? `Reg. ${student.registrationNo}` : ""]
    .filter(Boolean)
    .join("   ·   ");
  return { name, kind, line, text: fillText(details.text, student, details) };
}

const page = (bg: string) => ({
  width: "297mm",
  height: "210mm",
  boxSizing: "border-box" as const,
  position: "relative" as const,
  overflow: "hidden",
  color: "#1d1d1d",
  background: bg,
  WebkitPrintColorAdjust: "exact",
  printColorAdjust: "exact",
});

function Logo({ show, size }: { show: boolean; size: string }) {
  if (!show) return null;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src="/api/school-logo" alt="" style={{ width: size, height: size, objectFit: "contain" }} />;
}
function Watermark({ show, left = "50%", top = "52%", width = "118mm" }: { show: boolean; left?: string; top?: string; width?: string }) {
  if (!show) return null;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src="/api/school-logo" alt="" style={{ position: "absolute", left, top, width, transform: "translate(-50%,-50%)", opacity: 0.05 }} />;
}
function FooterLine({ d, details, number, font }: { d: CertDesign; details: CertDetails; number?: string; font: string }) {
  return (
    <Box sx={{ width: "100%", display: "flex", justifyContent: "space-between", mt: "2mm", fontFamily: font, fontSize: "12.5px", color: "#555" }}>
      <span>Date: {details.date ? longDate(details.date) : ""}</span>
      {d.showNumber && <span>Certificate No: {number ?? "assigned on printing"}</span>}
    </Box>
  );
}

/** Clean, with a coloured band down the left side holding the emblem */
export function ModernAward({ type, student, details, number, design: d }: Props) {
  const school = useSchoolInfo();
  const t = type.theme;
  const f = fontSet(d.font === "classic" ? "modern" : d.font);
  const x = facts(type, student, details);
  return (
    <Box className="cert-page cert-landscape" sx={page(d.background === "parchment" ? pageBackground(d, t.tint) : "#ffffff")}>
      <Box sx={{ position: "absolute", left: 0, top: 0, bottom: 0, width: "72mm", background: `linear-gradient(160deg, ${t.primary}, ${t.primary}dd)` }} />
      <Box sx={{ position: "absolute", left: "72mm", top: 0, bottom: 0, width: "3mm", bgcolor: t.accent }} />
      {d.border !== "none" && <Box sx={{ position: "absolute", inset: "8mm 8mm 8mm 83mm", border: `0.5mm solid ${t.primary}33` }} />}
      <Watermark show={d.showWatermark} left="62%" />

      <Box sx={{ position: "absolute", left: 0, top: 0, bottom: 0, width: "72mm", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "space-between", py: "16mm", color: "#fff" }}>
        <Box sx={{ textAlign: "center" }}>
          <Box sx={{ bgcolor: "#fff", borderRadius: "50%", p: "2.5mm", display: d.showLogo ? "inline-flex" : "none" }}>
            <Logo show={d.showLogo} size="24mm" />
          </Box>
          <Box sx={{ mt: "4mm", fontFamily: f.head, fontWeight: 800, fontSize: "15px", letterSpacing: "1px", px: "6mm", lineHeight: 1.3 }}>{school.name.toUpperCase()}</Box>
          {school.nameUrdu && <Box sx={{ mt: "1mm", direction: "rtl", fontSize: "14px", opacity: 0.9 }}>{school.nameUrdu}</Box>}
        </Box>
        {d.showEmblem && <Emblem icon={details.icon || type.icon} color={t.primary} accent={t.accent} size={100} label={type.showPosition ? shortPos(details.position) : ""} />}
      </Box>

      <Box sx={{ position: "absolute", left: "92mm", right: "18mm", top: "20mm", bottom: "14mm", display: "flex", flexDirection: "column" }}>
        <Box sx={{ fontFamily: f.head, fontWeight: 800, fontSize: d.title.length > 14 ? "46px" : "62px", lineHeight: 1, letterSpacing: "2px", color: t.primary }}>{d.title}</Box>
        <Box sx={{ mt: "3mm", display: "inline-flex", alignSelf: "flex-start", bgcolor: t.accent, color: "#fff", px: "5mm", py: "1.4mm", borderRadius: "1.5mm", fontFamily: f.head, fontWeight: 700, fontSize: "13px", letterSpacing: "3px" }}>
          {d.subtitle.trim() ? d.subtitle : `OF ${x.kind}`}
        </Box>
        <Box sx={{ mt: "10mm", fontFamily: f.body, fontSize: `${17 * d.textScale}px`, color: "#555", letterSpacing: "0.5px" }}>{d.presented}</Box>
        <Box sx={{ mt: "2mm", fontFamily: f.name, fontWeight: f.nameWeight, fontSize: x.name.length > 22 ? (f.italic ? "48px" : "38px") : f.italic ? "58px" : "46px", color: "#111", lineHeight: 1.1 }}>{x.name}</Box>
        <Box sx={{ width: "40mm", height: "1.2mm", bgcolor: t.accent, mt: "3mm" }} />
        {d.showStudentLine && <Box sx={{ mt: "3mm", fontFamily: f.body, fontSize: "13px", color: "#666", letterSpacing: "0.5px" }}>{x.line}</Box>}
        <Box sx={{ mt: "5mm", fontFamily: f.body, fontSize: `${18 * d.textScale}px`, lineHeight: 1.55, color: "#2a2a2a", maxWidth: "175mm" }}>{x.text}</Box>
        <Box sx={{ flex: 1 }} />
        <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
          <Signature title={details.leftSignTitle} name={details.leftSignName} font={f.head} />
          <Signature title={details.rightSignTitle} name={details.rightSignName} font={f.head} />
        </Box>
        <FooterLine d={d} details={details} number={number} font={f.body} />
      </Box>
    </Box>
  );
}

/** Parchment, fine gold lines, the name in script, a laurel under it */
export function ElegantAward({ type, student, details, number, design: d }: Props) {
  const school = useSchoolInfo();
  const t = type.theme;
  const f = fontSet(d.font === "classic" ? "elegant" : d.font);
  const x = facts(type, student, details);
  const bg = d.background === "tint" ? pageBackground({ ...d, background: "parchment" }, t.tint) : pageBackground(d, t.tint);
  return (
    <Box className="cert-page cert-landscape" sx={page(bg)}>
      {d.border !== "none" && (
        <>
          <Box sx={{ position: "absolute", inset: "8mm", border: `0.5mm solid ${t.accent}` }} />
          <Box sx={{ position: "absolute", inset: "10mm", border: `0.25mm solid ${t.accent}` }} />
          {d.border !== "simple" && <Box sx={{ position: "absolute", inset: "13mm", border: `0.8mm double ${t.primary}55` }} />}
        </>
      )}
      <Watermark show={d.showWatermark} />
      <Box sx={{ position: "absolute", inset: "18mm 28mm 15mm", display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center" }}>
        <Logo show={d.showLogo} size="20mm" />
        <Box sx={{ mt: "2mm", fontFamily: f.head, fontWeight: 700, fontSize: "18px", letterSpacing: "4px", color: t.primary }}>{school.name.toUpperCase()}</Box>
        <Box sx={{ mt: "6mm", fontFamily: f.name, fontSize: d.title.length > 14 ? "54px" : "72px", color: t.primary, lineHeight: 1 }}>{d.title.charAt(0) + d.title.slice(1).toLowerCase()}</Box>
        <Box sx={{ mt: "2mm", fontFamily: f.head, fontSize: "14px", letterSpacing: "6px", color: t.accent, fontWeight: 700 }}>{d.subtitle.trim() ? d.subtitle : `OF ${x.kind}`}</Box>
        <Box sx={{ mt: "7mm", fontFamily: f.body, fontStyle: "italic", fontSize: `${18 * d.textScale}px`, color: "#555" }}>{d.presented}</Box>
        <Box sx={{ mt: "1mm", fontFamily: f.name, fontWeight: f.nameWeight, fontSize: x.name.length > 22 ? "50px" : "62px", color: "#1d1d1d", lineHeight: 1.15 }}>{x.name}</Box>
        <svg width="120mm" height="6mm" viewBox="0 0 240 12" style={{ marginTop: "1mm" }}>
          <path d="M0 6 H95 M145 6 H240" stroke={t.accent} strokeWidth="1" />
          <path d="M120 1 l5 5 l-5 5 l-5 -5 z" fill={t.accent} />
          <circle cx="104" cy="6" r="2" fill={t.accent} />
          <circle cx="136" cy="6" r="2" fill={t.accent} />
        </svg>
        {d.showStudentLine && <Box sx={{ mt: "2mm", fontFamily: f.body, fontSize: "14px", color: "#666" }}>{x.line}</Box>}
        <Box sx={{ mt: "4mm", maxWidth: "200mm", fontFamily: f.body, fontSize: `${19 * d.textScale}px`, lineHeight: 1.5, color: "#2a2a2a" }}>{x.text}</Box>
        <Box sx={{ flex: 1 }} />
        <Box sx={{ width: "100%", display: "flex", alignItems: "flex-end", justifyContent: "space-between" }}>
          <Signature title={details.leftSignTitle} name={details.leftSignName} font={f.head} />
          {d.showEmblem ? <Emblem icon={details.icon || type.icon} color={t.primary} accent={t.accent} size={80} ribbons={false} label={type.showPosition ? shortPos(details.position) : ""} /> : <span />}
          <Signature title={details.rightSignTitle} name={details.rightSignName} font={f.head} />
        </Box>
        <FooterLine d={d} details={details} number={number} font={f.body} />
      </Box>
    </Box>
  );
}

/** Bright and friendly for juniors: rounded frame, stars, big rounded letters */
export function PlayfulAward({ type, student, details, number, design: d }: Props) {
  const school = useSchoolInfo();
  const t = type.theme;
  const f = fontSet(d.font === "classic" ? "playful" : d.font);
  const x = facts(type, student, details);
  const stars = [
    [20, 24, 9],
    [46, 14, 6],
    [262, 20, 8],
    [276, 46, 5],
    [16, 150, 6],
    [15, 170, 8],
    [281, 150, 7],
    [282, 168, 5],
    [150, 12, 5],
  ];
  return (
    <Box className="cert-page cert-landscape" sx={page(d.background === "white" ? "#fff" : `linear-gradient(135deg, ${t.tint}, #ffffff 45%, ${t.accent}22)`)}>
      {d.border !== "none" && (
        <Box sx={{ position: "absolute", inset: "7mm", borderRadius: "10mm", border: `${d.border === "simple" ? 1.2 : 3}mm ${d.border === "ornate" ? "dashed" : "solid"} ${t.primary}`, outline: d.border === "double" ? `1mm solid ${t.accent}` : "none", outlineOffset: "-5mm" }} />
      )}
      <svg width="297mm" height="210mm" viewBox="0 0 297 210" style={{ position: "absolute", inset: 0 }}>
        {stars.map(([cx, cy, r], i) => (
          <path
            key={i}
            transform={`translate(${cx} ${cy}) scale(${r / 10})`}
            d="M0 -10 L2.9 -3.1 L10 -3.1 L4.3 1.2 L6.2 8.1 L0 4 L-6.2 8.1 L-4.3 1.2 L-10 -3.1 L-2.9 -3.1 Z"
            fill={i % 2 ? t.accent : t.primary}
            opacity={0.85}
          />
        ))}
      </svg>
      <Watermark show={d.showWatermark} />
      <Box sx={{ position: "absolute", inset: "17mm 26mm 15mm", display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center" }}>
        <Box sx={{ display: "flex", alignItems: "center", gap: "4mm" }}>
          <Logo show={d.showLogo} size="18mm" />
          <Box sx={{ fontFamily: f.head, fontWeight: 700, fontSize: "20px", color: t.primary }}>{school.name}</Box>
        </Box>
        <Box sx={{ mt: "5mm", fontFamily: f.head, fontWeight: 700, fontSize: d.title.length > 14 ? "48px" : "64px", lineHeight: 1, color: t.primary, letterSpacing: "1px", textShadow: `3px 3px 0 ${t.accent}55` }}>{d.title}</Box>
        <Box sx={{ mt: "3mm", bgcolor: t.accent, color: "#fff", borderRadius: "999px", px: "8mm", py: "1.6mm", fontFamily: f.head, fontWeight: 700, fontSize: "15px", letterSpacing: "1px" }}>
          {d.subtitle.trim() ? d.subtitle : `OF ${x.kind}`}
        </Box>
        <Box sx={{ mt: "6mm", fontFamily: f.body, fontSize: `${18 * d.textScale}px`, color: "#555" }}>{d.presented}</Box>
        <Box sx={{ mt: "1mm", fontFamily: f.name, fontWeight: f.nameWeight, fontSize: x.name.length > 22 ? "44px" : "56px", color: t.primary, lineHeight: 1.1 }}>{x.name}</Box>
        {d.showStudentLine && <Box sx={{ mt: "2mm", fontFamily: f.body, fontSize: "13.5px", color: "#666" }}>{x.line}</Box>}
        <Box sx={{ mt: "4mm", maxWidth: "200mm", fontFamily: f.body, fontSize: `${18.5 * d.textScale}px`, lineHeight: 1.5, color: "#2a2a2a" }}>{x.text}</Box>
        <Box sx={{ flex: 1 }} />
        <Box sx={{ width: "100%", display: "flex", alignItems: "flex-end", justifyContent: "space-between" }}>
          <Signature title={details.leftSignTitle} name={details.leftSignName} font={f.head} />
          {d.showEmblem ? <Emblem icon={details.icon || type.icon} color={t.primary} accent={t.accent} size={88} label={type.showPosition ? shortPos(details.position) : ""} /> : <span />}
          <Signature title={details.rightSignTitle} name={details.rightSignName} font={f.head} />
        </Box>
        <FooterLine d={d} details={details} number={number} font={f.body} />
      </Box>
    </Box>
  );
}

/** Simple lines and plenty of white space */
export function MinimalAward({ type, student, details, number, design: d }: Props) {
  const school = useSchoolInfo();
  const t = type.theme;
  const f = fontSet(d.font === "classic" ? "modern" : d.font);
  const x = facts(type, student, details);
  return (
    <Box className="cert-page cert-landscape" sx={page(d.background === "white" || d.background === "tint" ? "#ffffff" : pageBackground(d, t.tint))}>
      {d.border !== "none" && <Frame d={{ ...d, border: d.border === "ornate" ? "simple" : d.border }} primary={t.primary} accent={t.accent} inset={10} />}
      <Watermark show={d.showWatermark} />
      <Box sx={{ position: "absolute", inset: "24mm 34mm 20mm", display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center" }}>
        <Logo show={d.showLogo} size="16mm" />
        <Box sx={{ mt: "2mm", fontFamily: f.head, fontWeight: 600, fontSize: "13px", letterSpacing: "5px", color: "#666" }}>{school.name.toUpperCase()}</Box>
        <Box sx={{ mt: "9mm", fontFamily: f.head, fontWeight: 300, fontSize: d.title.length > 14 ? "40px" : "52px", letterSpacing: "14px", color: t.primary, lineHeight: 1 }}>{d.title}</Box>
        <Box sx={{ mt: "3mm", fontFamily: f.head, fontSize: "12.5px", letterSpacing: "5px", color: t.accent, fontWeight: 600 }}>{d.subtitle.trim() ? d.subtitle : `OF ${x.kind}`}</Box>
        <Box sx={{ mt: "10mm", fontFamily: f.body, fontSize: `${15 * d.textScale}px`, letterSpacing: "1px", color: "#777", textTransform: "uppercase" }}>{d.presented}</Box>
        <Box sx={{ mt: "3mm", fontFamily: f.name, fontWeight: f.nameWeight === 400 ? 400 : 600, fontSize: x.name.length > 22 ? "40px" : "50px", color: "#111", lineHeight: 1.1 }}>{x.name}</Box>
        <Box sx={{ width: "24mm", height: "0.6mm", bgcolor: t.primary, mt: "4mm" }} />
        {d.showStudentLine && <Box sx={{ mt: "3mm", fontFamily: f.body, fontSize: "12.5px", color: "#777" }}>{x.line}</Box>}
        <Box sx={{ mt: "5mm", maxWidth: "190mm", fontFamily: f.body, fontSize: `${16.5 * d.textScale}px`, lineHeight: 1.6, color: "#333" }}>{x.text}</Box>
        <Box sx={{ flex: 1 }} />
        <Box sx={{ width: "100%", display: "flex", alignItems: "flex-end", justifyContent: "space-between" }}>
          <Signature title={details.leftSignTitle} name={details.leftSignName} font={f.head} />
          {d.showEmblem ? <Emblem icon={details.icon || type.icon} color={t.primary} accent={t.accent} size={64} ribbons={false} label={type.showPosition ? shortPos(details.position) : ""} /> : <span />}
          <Signature title={details.rightSignTitle} name={details.rightSignName} font={f.head} />
        </Box>
        <FooterLine d={d} details={details} number={number} font={f.body} />
      </Box>
    </Box>
  );
}
