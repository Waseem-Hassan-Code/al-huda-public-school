// Sign-in emails for staff, made from the school and the department instead of typed:
//   john.doe@ahbs_zj6m7u.user.at.finance.campusly.app
// Only for signing in to the school's web and desktop app (no mailbox behind them).

/** "Muhammad Ali" -> "muhammad.ali"; letters and digits only */
export function emailPart(...names: (string | null | undefined)[]): string {
  return names
    .join(" ")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .join(".")
    .slice(0, 40)
    .replace(/\.+$/, "");
}

/** "Fee & Accounts" -> "fee-accounts" */
export function departmentPart(department: string): string {
  return department
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 30);
}

export function staffEmailDomain(schoolCode: string, department: string): string {
  return `${String(schoolCode).toLowerCase()}.user.at.${departmentPart(department)}.campusly.app`;
}

export const DEPARTMENTS = [
  { name: "Administration", detail: "Principal, management" },
  { name: "Finance", detail: "Fees, payments, expenses" },
  { name: "Accounts", detail: "Salaries, ledgers" },
  { name: "Admissions", detail: "New students, enquiries" },
  { name: "Examinations", detail: "Exams, results" },
  { name: "Academics", detail: "Classes, timetable, teachers" },
  { name: "Reception", detail: "Front desk, visitors" },
  { name: "IT", detail: "Computers, the app" },
  { name: "Library", detail: "Books, issue and return" },
  { name: "Transport", detail: "Vans, routes" },
] as const;
