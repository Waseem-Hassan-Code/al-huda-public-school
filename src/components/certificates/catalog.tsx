"use client";

// Certificate types offered on Students > Certificates, with their wording,
// colours and emblem icons. Award certificates print on A4 landscape; school
// leaving and character certificates are formal A4 portrait documents.

import type { ReactNode } from "react";
import {
  AutoStories,
  Brush,
  Calculate,
  Computer,
  Create,
  DirectionsRun,
  Diversity3,
  EmojiEvents,
  EventAvailable,
  Groups,
  HistoryEdu,
  MenuBook,
  Mic,
  MilitaryTech,
  MusicNote,
  Palette,
  Pool,
  Psychology,
  Quiz,
  RecordVoiceOver,
  Science,
  SportsBasketball,
  SportsCricket,
  SportsGymnastics,
  SportsHandball,
  SportsHockey,
  SportsKabaddi,
  SportsMartialArts,
  SportsSoccer,
  SportsTennis,
  SportsVolleyball,
  Star,
  TheaterComedy,
  Verified,
  VolunteerActivism,
  WorkspacePremium,
  ExitToApp,
} from "@mui/icons-material";

/** Icons that can be used on an emblem (editable per certificate). */
export const EMBLEM_ICONS: Record<string, { label: string; icon: ReactNode }> = {
  trophy: { label: "Trophy", icon: <EmojiEvents /> },
  medal: { label: "Medal", icon: <MilitaryTech /> },
  ribbon: { label: "Award ribbon", icon: <WorkspacePremium /> },
  star: { label: "Star", icon: <Star /> },
  cricket: { label: "Cricket", icon: <SportsCricket /> },
  football: { label: "Football", icon: <SportsSoccer /> },
  hockey: { label: "Hockey", icon: <SportsHockey /> },
  racket: { label: "Badminton / Tennis", icon: <SportsTennis /> },
  volleyball: { label: "Volleyball", icon: <SportsVolleyball /> },
  basketball: { label: "Basketball", icon: <SportsBasketball /> },
  athletics: { label: "Athletics / Race", icon: <DirectionsRun /> },
  swimming: { label: "Swimming", icon: <Pool /> },
  kabaddi: { label: "Kabaddi / Wrestling", icon: <SportsKabaddi /> },
  handball: { label: "Handball / Throwball", icon: <SportsHandball /> },
  martial: { label: "Martial arts", icon: <SportsMartialArts /> },
  gymnastics: { label: "Gymnastics / PT", icon: <SportsGymnastics /> },
  singing: { label: "Singing (mic)", icon: <Mic /> },
  music: { label: "Music note", icon: <MusicNote /> },
  writing: { label: "Writing (quill)", icon: <HistoryEdu /> },
  pen: { label: "Pen", icon: <Create /> },
  reading: { label: "Reading (book)", icon: <AutoStories /> },
  quran: { label: "Recitation", icon: <MenuBook /> },
  speech: { label: "Speech / Debate", icon: <RecordVoiceOver /> },
  quiz: { label: "Quiz", icon: <Quiz /> },
  brain: { label: "General knowledge", icon: <Psychology /> },
  art: { label: "Art (palette)", icon: <Palette /> },
  brush: { label: "Drawing (brush)", icon: <Brush /> },
  science: { label: "Science", icon: <Science /> },
  maths: { label: "Mathematics", icon: <Calculate /> },
  computer: { label: "Computer / IT", icon: <Computer /> },
  drama: { label: "Drama", icon: <TheaterComedy /> },
  attendance: { label: "Attendance", icon: <EventAvailable /> },
  team: { label: "Team / Participation", icon: <Groups /> },
  helping: { label: "Helping hand", icon: <VolunteerActivism /> },
  community: { label: "Community", icon: <Diversity3 /> },
  verified: { label: "Seal (verified)", icon: <Verified /> },
  leaving: { label: "Leaving", icon: <ExitToApp /> },
};

/** Sports offered on the sports certificate, with their icon. Editable. */
export const SPORTS: { name: string; icon: string }[] = [
  { name: "Cricket", icon: "cricket" },
  { name: "Football", icon: "football" },
  { name: "Hockey", icon: "hockey" },
  { name: "Badminton", icon: "racket" },
  { name: "Table Tennis", icon: "racket" },
  { name: "Volleyball", icon: "volleyball" },
  { name: "Basketball", icon: "basketball" },
  { name: "Athletics (100m race)", icon: "athletics" },
  { name: "Relay Race", icon: "athletics" },
  { name: "Long Jump", icon: "athletics" },
  { name: "Swimming", icon: "swimming" },
  { name: "Kabaddi", icon: "kabaddi" },
  { name: "Tug of War", icon: "team" },
  { name: "Martial Arts", icon: "martial" },
  { name: "Gymnastics", icon: "gymnastics" },
];

export const POSITIONS = [
  "First Position",
  "Second Position",
  "Third Position",
  "Winner",
  "Runner-up",
  "Best Player",
  "Man of the Match",
  "Honourable Mention",
  "Participation",
];

export interface CertTheme {
  /** Main colour (border, title) */
  primary: string;
  /** Accent (seal, ornaments) */
  accent: string;
  /** Very light background tint */
  tint: string;
}

const GOLD = "#b8892b";

export type CertLayout = "award" | "leaving" | "character" | "birth";

export interface CertificateType {
  id: string;
  title: string;
  /** Small line above/below the main word "CERTIFICATE" */
  kind: string;
  category: "Documents" | "Sports" | "Arts & Literature" | "Academic" | "Character & Conduct";
  description: string;
  layout: CertLayout;
  icon: string;
  theme: CertTheme;
  /** Default wording; {name}, {event}, {position}, {sport}, {class}, {date}, {session} are filled in */
  defaultText: string;
  defaultEvent?: string;
  defaultPosition?: string;
  showSport?: boolean;
  showPosition?: boolean;
  showEvent?: boolean;
}

export const CERTIFICATES: CertificateType[] = [
  {
    id: "leaving",
    title: "School Leaving Certificate",
    kind: "SCHOOL LEAVING",
    category: "Documents",
    description: "Official leaving certificate with admission and leaving details, for students moving to another school.",
    layout: "leaving",
    icon: "leaving",
    theme: { primary: "#0d2a5c", accent: GOLD, tint: "#f4f6fb" },
    defaultText:
      "Certified that the above particulars are correct according to the school admission register. The student has cleared all dues and bears a good moral character.",
  },
  {
    id: "character",
    title: "Character Certificate",
    kind: "CHARACTER",
    category: "Documents",
    description: "Certifies the student's conduct and character during their time at the school.",
    layout: "character",
    icon: "verified",
    theme: { primary: "#0d2a5c", accent: GOLD, tint: "#f4f6fb" },
    defaultText:
      "During the stay at this institution, {he} remained a regular and obedient student. {His} conduct and character have been {conduct}. {He} did not take part in any activity against the discipline of the school. We wish {him} every success in life.",
  },
  {
    id: "birth",
    title: "Birth Certificate",
    kind: "DATE OF BIRTH",
    category: "Documents",
    description: "Confirms the student's date of birth and family details as recorded in the school admission register.",
    layout: "birth",
    icon: "verified",
    theme: { primary: "#0d2a5c", accent: GOLD, tint: "#f4f6fb" },
    defaultText:
      "Certified that the above particulars, including the date of birth, are correct according to the admission register of this school. This certificate is issued on request for official purposes.",
  },
  {
    id: "sports",
    title: "Sports Certificate",
    kind: "ACHIEVEMENT IN SPORTS",
    category: "Sports",
    description: "For cricket, football, hockey, athletics and more. Choose the sport and its emblem.",
    layout: "award",
    icon: "cricket",
    theme: { primary: "#1b5e20", accent: GOLD, tint: "#f3f9f2" },
    defaultText: "for securing {position} in {sport} at the {event}, displaying outstanding skill, teamwork and true sportsmanship.",
    defaultEvent: "Annual Sports Gala {year}",
    defaultPosition: "First Position",
    showSport: true,
    showPosition: true,
    showEvent: true,
  },
  {
    id: "singing",
    title: "Singing Competition",
    kind: "EXCELLENCE IN SINGING",
    category: "Arts & Literature",
    description: "Singing, national songs, naat and poem recitation competitions.",
    layout: "award",
    icon: "singing",
    theme: { primary: "#6a1b9a", accent: GOLD, tint: "#f8f2fb" },
    defaultText: "for securing {position} in the {event}, with a melodious voice and a confident, graceful performance.",
    defaultEvent: "Inter-Class Singing Competition {year}",
    defaultPosition: "First Position",
    showPosition: true,
    showEvent: true,
  },
  {
    id: "writing",
    title: "Writing Competition",
    kind: "EXCELLENCE IN WRITING",
    category: "Arts & Literature",
    description: "Essay, creative writing, story and handwriting competitions.",
    layout: "award",
    icon: "writing",
    theme: { primary: "#8d3b12", accent: GOLD, tint: "#fbf5f0" },
    defaultText: "for securing {position} in the {event}, for original ideas expressed with clarity, creativity and beautiful language.",
    defaultEvent: "Essay Writing Competition {year}",
    defaultPosition: "First Position",
    showPosition: true,
    showEvent: true,
  },
  {
    id: "reading",
    title: "Reading Competition",
    kind: "EXCELLENCE IN READING",
    category: "Arts & Literature",
    description: "Reading, spelling bee and book reading challenges.",
    layout: "award",
    icon: "reading",
    theme: { primary: "#004d61", accent: GOLD, tint: "#f0f8fa" },
    defaultText: "for securing {position} in the {event}, reading with fluency, expression and excellent pronunciation.",
    defaultEvent: "Reading Competition {year}",
    defaultPosition: "First Position",
    showPosition: true,
    showEvent: true,
  },
  {
    id: "recitation",
    title: "Qirat & Naat",
    kind: "EXCELLENCE IN RECITATION",
    category: "Arts & Literature",
    description: "Qirat, Naat and Hamd competitions.",
    layout: "award",
    icon: "quran",
    theme: { primary: "#00695c", accent: GOLD, tint: "#eff8f6" },
    defaultText: "for securing {position} in the {event}, for a beautiful and correct recitation delivered with devotion.",
    defaultEvent: "Qirat and Naat Competition {year}",
    defaultPosition: "First Position",
    showPosition: true,
    showEvent: true,
  },
  {
    id: "speech",
    title: "Speech & Debate",
    kind: "EXCELLENCE IN SPEECH",
    category: "Arts & Literature",
    description: "Speech, debate and declamation contests in English or Urdu.",
    layout: "award",
    icon: "speech",
    theme: { primary: "#b71c1c", accent: GOLD, tint: "#fcf2f2" },
    defaultText: "for securing {position} in the {event}, for a confident, well-argued and inspiring delivery.",
    defaultEvent: "Declamation Contest {year}",
    defaultPosition: "First Position",
    showPosition: true,
    showEvent: true,
  },
  {
    id: "art",
    title: "Art & Drawing",
    kind: "EXCELLENCE IN ART",
    category: "Arts & Literature",
    description: "Drawing, painting, calligraphy and craft competitions.",
    layout: "award",
    icon: "art",
    theme: { primary: "#ad1457", accent: GOLD, tint: "#fcf1f6" },
    defaultText: "for securing {position} in the {event}, for imagination, colour and fine artistic skill.",
    defaultEvent: "Art and Drawing Competition {year}",
    defaultPosition: "First Position",
    showPosition: true,
    showEvent: true,
  },
  {
    id: "quiz",
    title: "Quiz Competition",
    kind: "EXCELLENCE IN QUIZ",
    category: "Academic",
    description: "General knowledge, science and Islamic quiz competitions.",
    layout: "award",
    icon: "brain",
    theme: { primary: "#283593", accent: GOLD, tint: "#f2f3fb" },
    defaultText: "for securing {position} in the {event}, showing sharp knowledge, quick thinking and presence of mind.",
    defaultEvent: "Inter-Class Quiz Competition {year}",
    defaultPosition: "First Position",
    showPosition: true,
    showEvent: true,
  },
  {
    id: "academic",
    title: "Academic Excellence",
    kind: "ACADEMIC EXCELLENCE",
    category: "Academic",
    description: "Position holders in class or board examinations.",
    layout: "award",
    icon: "ribbon",
    theme: { primary: "#0d2a5c", accent: GOLD, tint: "#f4f6fb" },
    defaultText: "for securing {position} in {class} in the {event}, through hard work, dedication and consistent excellence.",
    defaultEvent: "Annual Examination {session}",
    defaultPosition: "First Position",
    showPosition: true,
    showEvent: true,
  },
  {
    id: "science",
    title: "Science Exhibition",
    kind: "EXCELLENCE IN SCIENCE",
    category: "Academic",
    description: "Science fair projects and models.",
    layout: "award",
    icon: "science",
    theme: { primary: "#01579b", accent: GOLD, tint: "#f0f6fb" },
    defaultText: "for securing {position} in the {event}, for an innovative project presented with curiosity and understanding.",
    defaultEvent: "Science Exhibition {year}",
    defaultPosition: "First Position",
    showPosition: true,
    showEvent: true,
  },
  {
    id: "attendance",
    title: "Perfect Attendance",
    kind: "PERFECT ATTENDANCE",
    category: "Character & Conduct",
    description: "For students with full or outstanding attendance in the session.",
    layout: "award",
    icon: "attendance",
    theme: { primary: "#2e7d32", accent: GOLD, tint: "#f2f9f2" },
    defaultText: "for outstanding regularity and punctuality, maintaining perfect attendance throughout the academic session {session}.",
    showEvent: false,
  },
  {
    id: "discipline",
    title: "Best Conduct",
    kind: "GOOD CONDUCT",
    category: "Character & Conduct",
    description: "For discipline, good manners and leadership.",
    layout: "award",
    icon: "star",
    theme: { primary: "#4e342e", accent: GOLD, tint: "#f8f4f2" },
    defaultText: "for exemplary discipline, good manners and a positive attitude that set an example for fellow students during the session {session}.",
    showEvent: false,
  },
  {
    id: "participation",
    title: "Participation",
    kind: "PARTICIPATION",
    category: "Character & Conduct",
    description: "For taking part in any event, competition or activity.",
    layout: "award",
    icon: "team",
    theme: { primary: "#37474f", accent: GOLD, tint: "#f3f5f6" },
    defaultText: "for active and enthusiastic participation in the {event}.",
    defaultEvent: "Annual Function {year}",
    showEvent: true,
  },
  {
    id: "appreciation",
    title: "Appreciation",
    kind: "APPRECIATION",
    category: "Character & Conduct",
    description: "A general certificate of appreciation, with your own wording.",
    layout: "award",
    icon: "helping",
    theme: { primary: "#c62828", accent: GOLD, tint: "#fcf3f3" },
    defaultText: "in recognition of {his} valuable contribution, dedication and helpful attitude towards the school and fellow students.",
    showEvent: false,
  },
];

export const CERT_CATEGORIES = ["Documents", "Sports", "Arts & Literature", "Academic", "Character & Conduct"] as const;

export const certById = (id: string) => CERTIFICATES.find((c) => c.id === id);
