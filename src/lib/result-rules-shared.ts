// Result & promotion rules: types, defaults and the pass/grade calculation.
// Safe for both pages and API routes (no database access here), so every
// screen works out results the same way.

export type Calculation = "FINAL_ONLY" | "WEIGHTED" | "EACH_EXAM" | "SELECTED";
export type SubjectRule = "ALL" | "ALLOW_SOME" | "OVERALL_ONLY";

export interface GradeBand {
  min: number;
  grade: string;
}

/** One exam chosen for the session result: an exam group id (same exam for many classes) or an exam id. */
export interface SelectedExam {
  key: string;
  weight: number;
}

export interface RuleConfig {
  calculation: Calculation;
  /** Exams averaged for the session result, used when calculation = SELECTED */
  selectedExams: SelectedExam[];
  /** Positions (1st, 2nd...) only for students who passed */
  positionsPassedOnly: boolean;
  /** Weight per exam type, used when calculation = WEIGHTED */
  weights: Record<string, number>;
  overallPassPercent: number;
  subjectPassPercent: number;
  subjectRule: SubjectRule;
  allowedFailedSubjects: number;
  graceMarks: number;
  absentAsZero: boolean;
  minAttendancePercent: number | null;
  gradeScale: GradeBand[];
}

export const DEFAULT_GRADES: GradeBand[] = [
  { min: 90, grade: "A+" },
  { min: 80, grade: "A" },
  { min: 70, grade: "B" },
  { min: 60, grade: "C" },
  { min: 50, grade: "D" },
  { min: 33, grade: "E" },
];

export const EXAM_TYPE_LABELS: Record<string, string> = {
  FINAL_TERM: "Final term",
  MID_TERM: "Mid term",
  MONTHLY_TEST: "Monthly tests",
  WEEKLY_TEST: "Weekly tests",
  SURPRISE_TEST: "Surprise tests",
  PRACTICAL: "Practicals",
  ASSIGNMENT: "Assignments",
  PROJECT: "Projects",
};

export const DEFAULT_RULE: RuleConfig = {
  calculation: "FINAL_ONLY",
  selectedExams: [],
  positionsPassedOnly: true,
  weights: { FINAL_TERM: 60, MID_TERM: 30, MONTHLY_TEST: 10 },
  overallPassPercent: 33,
  subjectPassPercent: 33,
  subjectRule: "ALL",
  allowedFailedSubjects: 0,
  graceMarks: 0,
  absentAsZero: true,
  minAttendancePercent: null,
  gradeScale: DEFAULT_GRADES,
};

/** Fills missing values from the defaults (rules saved in the database). */
export function normalizeRule(r: Partial<RuleConfig> | null | undefined): RuleConfig {
  const x = { ...DEFAULT_RULE, ...(r ?? {}) } as RuleConfig;
  const scale = Array.isArray(x.gradeScale) && x.gradeScale.length ? x.gradeScale : DEFAULT_GRADES;
  return {
    ...x,
    weights: x.weights && typeof x.weights === "object" ? x.weights : DEFAULT_RULE.weights,
    selectedExams: Array.isArray(x.selectedExams)
      ? x.selectedExams.filter((e) => e && typeof e.key === "string" && Number(e.weight) > 0).map((e) => ({ key: e.key, weight: Number(e.weight) }))
      : [],
    positionsPassedOnly: x.positionsPassedOnly !== false,
    gradeScale: [...scale].sort((a, b) => b.min - a.min),
    minAttendancePercent: x.minAttendancePercent ?? null,
  };
}

const r1 = (n: number) => Math.round(n * 10) / 10;

export function gradeFor(percentage: number, scale: GradeBand[] = DEFAULT_GRADES): string {
  for (const b of [...scale].sort((a, b) => b.min - a.min)) if (percentage >= b.min) return b.grade;
  return "F";
}

// ---------------------------------------------------------------------------
// One exam (or one combined set of percentages) for one student
// ---------------------------------------------------------------------------

export interface SubjectScore {
  subjectId: string;
  name: string;
  /** Marks (null when not entered yet) */
  obtained: number | null;
  total: number;
  isAbsent: boolean;
}

export interface SubjectResult {
  subjectId: string;
  name: string;
  percentage: number;
  passed: boolean;
  /** Passed only because of grace marks */
  graced: boolean;
  absent: boolean;
}

export interface Evaluation {
  percentage: number;
  /** Unrounded percentage, used to decide positions */
  score?: number;
  grade: string;
  passed: boolean;
  failedSubjects: number;
  subjects: SubjectResult[];
  reasons: string[];
  /** No marks entered yet */
  pending: boolean;
}

/** Applies the subject, overall and grace rules to a list of subject percentages. */
function judge(
  subjects: { subjectId: string; name: string; percentage: number; weight: number; absent: boolean }[],
  rule: RuleConfig,
  graceAsPercent: (s: { percentage: number; weight: number }) => number
): Evaluation {
  if (subjects.length === 0) {
    return { percentage: 0, grade: "-", passed: false, failedSubjects: 0, subjects: [], reasons: ["No marks entered yet"], pending: true };
  }
  const results: SubjectResult[] = subjects.map((s) => {
    const passed = s.percentage + 1e-9 >= rule.subjectPassPercent;
    const graced = !passed && rule.graceMarks > 0 && s.percentage + graceAsPercent(s) + 1e-9 >= rule.subjectPassPercent;
    return { subjectId: s.subjectId, name: s.name, percentage: r1(s.percentage), passed: passed || graced, graced, absent: s.absent };
  });
  const totalWeight = subjects.reduce((n, s) => n + s.weight, 0);
  const score = totalWeight > 0 ? subjects.reduce((n, s) => n + s.percentage * s.weight, 0) / totalWeight : 0;
  const percentage = r1(score);
  const failed = results.filter((s) => !s.passed);
  const reasons: string[] = [];
  if (percentage + 1e-9 < rule.overallPassPercent) reasons.push(`Overall ${percentage}% is below ${rule.overallPassPercent}%`);
  if (rule.subjectRule === "ALL" && failed.length > 0) reasons.push(`Failed in ${failed.map((f) => f.name).join(", ")}`);
  if (rule.subjectRule === "ALLOW_SOME" && failed.length > rule.allowedFailedSubjects) {
    reasons.push(`Failed in ${failed.length} subjects (${rule.allowedFailedSubjects} allowed): ${failed.map((f) => f.name).join(", ")}`);
  }
  const passed = reasons.length === 0;
  return {
    percentage,
    score,
    grade: passed ? gradeFor(percentage, rule.gradeScale) : "F",
    passed,
    failedSubjects: failed.length,
    subjects: results,
    reasons,
    pending: false,
  };
}

/** Result of one exam for one student. */
export function evaluateExam(scores: SubjectScore[], rule: RuleConfig): Evaluation {
  const counted = scores
    .filter((s) => (s.isAbsent ? rule.absentAsZero : s.obtained !== null) && s.total > 0)
    .map((s) => ({
      subjectId: s.subjectId,
      name: s.name,
      percentage: ((s.isAbsent ? 0 : s.obtained ?? 0) / s.total) * 100,
      weight: s.total,
      absent: s.isAbsent,
    }));
  // Grace marks are in marks of that subject
  return judge(counted, rule, (s) => (s.weight > 0 ? (rule.graceMarks / s.weight) * 100 : 0));
}

// ---------------------------------------------------------------------------
// The year's (annual) result from several exams
// ---------------------------------------------------------------------------

export interface ExamScores {
  examId: string;
  /** Same id for one exam made for many classes */
  groupId?: string | null;
  name: string;
  examType: string;
  date: string | Date | null;
  scores: SubjectScore[];
}

export interface AnnualResult extends Evaluation {
  /** How it was worked out, e.g. "Final term" or "Final term 60%, Mid term 40%" */
  basis: string;
  attendancePercent: number | null;
  /** Promotion decision (result plus attendance rule) */
  promote: boolean;
}

const time = (d: string | Date | null) => (d ? new Date(d).getTime() : 0);

export function evaluateAnnual(exams: ExamScores[], rule: RuleConfig, attendancePercent: number | null): AnnualResult {
  const withMarks = exams.filter((e) => e.scores.some((s) => s.obtained !== null || s.isAbsent));
  let base: Evaluation;
  let basis: string;

  if (rule.calculation === "WEIGHTED") {
    // Per exam type: average each subject's percentage over that type's exams;
    // then combine the types by their weights (types with no exams are skipped).
    const types = Object.entries(rule.weights).filter(([t, w]) => w > 0 && withMarks.some((e) => e.examType === t));
    const bySubject = new Map<string, { name: string; sum: number; w: number; absent: boolean }>();
    for (const [type, w] of types) {
      const per = new Map<string, { name: string; pcts: number[]; absent: boolean }>();
      for (const e of withMarks.filter((x) => x.examType === type)) {
        for (const s of e.scores) {
          if (s.total <= 0 || (!s.isAbsent && s.obtained === null) || (s.isAbsent && !rule.absentAsZero)) continue;
          const p = ((s.isAbsent ? 0 : s.obtained ?? 0) / s.total) * 100;
          const cur = per.get(s.subjectId) ?? { name: s.name, pcts: [], absent: false };
          cur.pcts.push(p);
          cur.absent = cur.absent || s.isAbsent;
          per.set(s.subjectId, cur);
        }
      }
      for (const [sid, v] of per) {
        const avg = v.pcts.reduce((a, b) => a + b, 0) / v.pcts.length;
        const cur = bySubject.get(sid) ?? { name: v.name, sum: 0, w: 0, absent: false };
        cur.sum += avg * w;
        cur.w += w;
        cur.absent = cur.absent || v.absent;
        bySubject.set(sid, cur);
      }
    }
    const subjects = [...bySubject.entries()].map(([subjectId, v]) => ({
      subjectId,
      name: v.name,
      percentage: v.w > 0 ? v.sum / v.w : 0,
      weight: 1,
      absent: v.absent,
    }));
    // Grace marks count as percentage points here (subjects are combined from several exams)
    base = judge(subjects, rule, () => rule.graceMarks);
    const totalW = types.reduce((n, [, w]) => n + w, 0);
    basis = types.length
      ? types.map(([t, w]) => `${EXAM_TYPE_LABELS[t] ?? t} ${Math.round((w / totalW) * 100)}%`).join(", ")
      : "No weighted exams have marks yet";
  } else if (rule.calculation === "SELECTED") {
    // Chosen exams, each with a weight: every subject's percentage is the weighted
    // average of that subject over the chosen exams that have its marks.
    const chosen = rule.selectedExams
      .map((sel) => ({ sel, exam: withMarks.find((e) => e.groupId === sel.key || e.examId === sel.key) }))
      .filter((x): x is { sel: SelectedExam; exam: ExamScores } => !!x.exam);
    const bySubject = new Map<string, { name: string; sum: number; w: number; absent: boolean }>();
    for (const { sel, exam } of chosen) {
      for (const s of exam.scores) {
        if (s.total <= 0 || (!s.isAbsent && s.obtained === null) || (s.isAbsent && !rule.absentAsZero)) continue;
        const p = ((s.isAbsent ? 0 : s.obtained ?? 0) / s.total) * 100;
        const cur = bySubject.get(s.subjectId) ?? { name: s.name, sum: 0, w: 0, absent: false };
        cur.sum += p * sel.weight;
        cur.w += sel.weight;
        cur.absent = cur.absent || s.isAbsent;
        bySubject.set(s.subjectId, cur);
      }
    }
    const subjects = [...bySubject.entries()].map(([subjectId, v]) => ({
      subjectId,
      name: v.name,
      percentage: v.w > 0 ? v.sum / v.w : 0,
      weight: 1,
      absent: v.absent,
    }));
    base = judge(subjects, rule, () => rule.graceMarks);
    const totalW = chosen.reduce((n, c) => n + c.sel.weight, 0);
    basis = chosen.length
      ? chosen.map((c) => `${c.exam.name} ${Math.round((c.sel.weight / totalW) * 100)}%`).join(", ")
      : "None of the chosen exams has marks yet";
  } else {
    const sorted = [...withMarks].sort((a, b) => time(b.date) - time(a.date));
    const exam = rule.calculation === "FINAL_ONLY" ? sorted.find((e) => e.examType === "FINAL_TERM") : sorted[0];
    base = exam ? evaluateExam(exam.scores, rule) : evaluateExam([], rule);
    basis = exam ? exam.name : rule.calculation === "FINAL_ONLY" ? "No final-term marks yet" : "No exam marks yet";
  }

  const reasons = [...base.reasons];
  let promote = base.passed;
  if (rule.minAttendancePercent !== null && attendancePercent !== null && attendancePercent + 1e-9 < rule.minAttendancePercent) {
    reasons.push(`Attendance ${attendancePercent}% is below ${rule.minAttendancePercent}%`);
    promote = false;
  }
  return { ...base, reasons, basis, attendancePercent, promote };
}

/** One-line description of a rule, for screens. */
export function describeRule(rule: RuleConfig): string {
  const calc =
    rule.calculation === "FINAL_ONLY"
      ? "Year result = final-term exam"
      : rule.calculation === "EACH_EXAM"
        ? "Each exam judged on its own (year = latest exam)"
        : rule.calculation === "SELECTED"
          ? `Session result = average of ${rule.selectedExams.length} chosen exam${rule.selectedExams.length === 1 ? "" : "s"}`
        : `Year result = ${Object.entries(rule.weights)
            .filter(([, w]) => w > 0)
            .map(([t, w]) => `${EXAM_TYPE_LABELS[t] ?? t} ${w}%`)
            .join(" + ")}`;
  const subj =
    rule.subjectRule === "ALL"
      ? `pass every subject (${rule.subjectPassPercent}%)`
      : rule.subjectRule === "ALLOW_SOME"
        ? `pass all but up to ${rule.allowedFailedSubjects} subject(s) (${rule.subjectPassPercent}%)`
        : "subjects not checked";
  return `${calc}. Pass: overall ${rule.overallPassPercent}% and ${subj}${rule.graceMarks ? `, grace up to ${rule.graceMarks} marks` : ""}${
    rule.minAttendancePercent !== null ? `, attendance at least ${rule.minAttendancePercent}%` : ""
  }.`;
}

// ---------------------------------------------------------------------------
// Positions (1st, 2nd, 3rd...) with ties decided by the teacher
// ---------------------------------------------------------------------------

export interface RankRow {
  studentId: string;
  /** Higher is better (unrounded percentage) */
  score: number;
  /** Takes part in positions (has marks, and passed when the rule asks for it) */
  eligible: boolean;
}

export interface Placement {
  position: number | null;
  /** Shares the position with others and the teacher has not decided the order yet */
  tied: boolean;
}

export interface TieGroup {
  /** The position the tied students share */
  position: number;
  studentIds: string[];
  /** The teacher has put these students in order */
  decided: boolean;
}

const SAME = 1e-6;

/**
 * Orders students by score. Students with the same score share a position until
 * the teacher decides their order (order: studentId -> 1, 2, 3 inside the tie).
 * Positions after a tie skip numbers (1, 2, 2, 4) until the tie is decided.
 */
export function placeStudents(rows: RankRow[], order: Record<string, number> = {}): { places: Map<string, Placement>; ties: TieGroup[] } {
  const places = new Map<string, Placement>();
  const ties: TieGroup[] = [];
  for (const r of rows) if (!r.eligible) places.set(r.studentId, { position: null, tied: false });
  const ranked = rows.filter((r) => r.eligible).sort((a, b) => b.score - a.score);
  let pos = 1;
  for (let i = 0; i < ranked.length; ) {
    let j = i + 1;
    while (j < ranked.length && Math.abs(ranked[j].score - ranked[i].score) < SAME) j++;
    const group = ranked.slice(i, j);
    if (group.length === 1) {
      places.set(group[0].studentId, { position: pos, tied: false });
    } else {
      const ranks = group.map((g) => order[g.studentId]);
      const decided = ranks.every((n) => typeof n === "number") && new Set(ranks).size === ranks.length;
      if (decided) {
        [...group]
          .sort((a, b) => order[a.studentId] - order[b.studentId])
          .forEach((g, k) => places.set(g.studentId, { position: pos + k, tied: false }));
      } else {
        for (const g of group) places.set(g.studentId, { position: pos, tied: true });
      }
      ties.push({
        position: pos,
        studentIds: decided ? [...group].sort((a, b) => order[a.studentId] - order[b.studentId]).map((g) => g.studentId) : group.map((g) => g.studentId),
        decided,
      });
    }
    pos += group.length;
    i = j;
  }
  return { places, ties };
}

/** 1 -> "1st", 2 -> "2nd", 11 -> "11th" */
export function ordinal(n: number): string {
  const t = n % 100;
  if (t >= 11 && t <= 13) return `${n}th`;
  return `${n}${["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
}
