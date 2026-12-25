// How a certificate looks: its format and the school's own changes (colours,
// fonts, border, title, what to show). Saved per certificate type, so every
// certificate of that type prints the same way until the school changes it.
import type { CertificateType } from "./catalog";

export type AwardFormat = "classic" | "modern" | "elegant" | "playful" | "minimal";
export type DocumentFormat = "classic" | "modern" | "minimal";

export interface CertDesign {
  /** Award certificates: one of five formats. Documents (leaving, character, birth): three. */
  format: AwardFormat;
  primary: string;
  accent: string;
  font: "classic" | "modern" | "elegant" | "playful";
  border: "ornate" | "double" | "simple" | "none";
  background: "tint" | "white" | "parchment";
  /** Big word at the top (award) or the document heading */
  title: string;
  /** Line under the title, e.g. "OF ACHIEVEMENT IN CRICKET" (award only) */
  subtitle: string;
  /** "This certificate is proudly presented to" (award only) */
  presented: string;
  showLogo: boolean;
  showWatermark: boolean;
  showEmblem: boolean;
  showNumber: boolean;
  showStudentLine: boolean;
  /** 0.85 to 1.2: makes the wording smaller or larger */
  textScale: number;
}

export const AWARD_FORMATS: { id: AwardFormat; name: string; note: string }[] = [
  { id: "classic", name: "Classic", note: "Ornate frame, ribbon and rosette" },
  { id: "modern", name: "Modern", note: "Clean, with a coloured side band" },
  { id: "elegant", name: "Elegant", note: "Parchment, fine gold lines, script name" },
  { id: "playful", name: "Playful", note: "Bright and friendly, for juniors" },
  { id: "minimal", name: "Minimal", note: "Simple lines, lots of white space" },
];
export const DOCUMENT_FORMATS: { id: DocumentFormat; name: string; note: string }[] = [
  { id: "classic", name: "Classic", note: "Framed, formal letterhead" },
  { id: "modern", name: "Modern", note: "Coloured heading band" },
  { id: "minimal", name: "Minimal", note: "No frame, plain and official" },
];

export const COLOUR_SETS: { name: string; primary: string; accent: string }[] = [
  { name: "Royal blue", primary: "#0d2a5c", accent: "#b8892b" },
  { name: "Emerald", primary: "#14532d", accent: "#b8892b" },
  { name: "Maroon", primary: "#7f1d1d", accent: "#c9a227" },
  { name: "Purple", primary: "#4c1d95", accent: "#d4a017" },
  { name: "Teal", primary: "#115e59", accent: "#d97706" },
  { name: "Charcoal", primary: "#1f2937", accent: "#9ca3af" },
  { name: "Sky", primary: "#0369a1", accent: "#f59e0b" },
  { name: "Rose", primary: "#9d174d", accent: "#f472b6" },
];

const TITLES: Record<string, string> = { leaving: "SCHOOL LEAVING CERTIFICATE", birth: "BIRTH CERTIFICATE", character: "CHARACTER CERTIFICATE" };

export function defaultDesign(type: CertificateType): CertDesign {
  const award = type.layout === "award";
  return {
    format: "classic",
    primary: type.theme.primary,
    accent: type.theme.accent,
    font: "classic",
    border: award ? "ornate" : "double",
    background: award ? "tint" : "white",
    title: award ? "CERTIFICATE" : TITLES[type.layout] ?? "CERTIFICATE",
    subtitle: "", // empty = automatic ("OF MERIT", "OF ACHIEVEMENT IN CRICKET"...)
    presented: "This certificate is proudly presented to",
    showLogo: true,
    showWatermark: true,
    showEmblem: true,
    showNumber: true,
    showStudentLine: true,
    textScale: 1,
  };
}

/** A saved design on top of the defaults (older saves miss newer fields) */
export function withDefaults(type: CertificateType, saved?: Partial<CertDesign> | null): CertDesign {
  const d = { ...defaultDesign(type), ...(saved ?? {}) };
  if (type.layout !== "award" && !["classic", "modern", "minimal"].includes(d.format)) d.format = "classic";
  d.textScale = Math.min(1.2, Math.max(0.85, Number(d.textScale) || 1));
  return d;
}
