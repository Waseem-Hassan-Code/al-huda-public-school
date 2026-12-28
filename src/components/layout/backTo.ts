// Pages reached from another page (not from the side menu) and where their Back
// button in the top bar goes. Add a line here for a new page of that kind.
// ":x" matches one part of the address and is carried over to the parent.
const PAGES: [page: string, parent: string, label: string][] = [
  ["/users/:id/permissions", "/users", "Users"],
  ["/students/admission", "/students", "Students"],
  ["/students/admission-form", "/students", "Students"],
  ["/students/approvals", "/students", "Students"],
  ["/students/certificates/:type", "/students/certificates", "Certificates"],
  ["/students/:id/edit", "/students/:id", "Student profile"],
  ["/students/:id/admission-form", "/students/:id", "Student profile"],
  ["/students/:id", "/students", "Students"],
  ["/teachers/:id/edit", "/teachers/:id", "Teacher profile"],
  ["/teachers/:id/experience-letter", "/teachers/:id", "Teacher profile"],
  ["/teachers/:id", "/teachers", "Teachers"],
  ["/fees/vouchers/print", "/fees/vouchers", "Vouchers"],
  ["/fees/vouchers/:id", "/fees/vouchers", "Vouchers"],
  ["/fees/receipts/:no", "/fees/payments", "Payments"],
  ["/salary/:id/slip", "/salary", "Salaries"],
  ["/classes/:classId/sections/:sectionId/subjects", "/classes", "Classes"],
];

/** Where Back goes from this page, or null for pages in the side menu */
export function backTarget(pathname: string | null): { href: string; label: string } | null {
  if (!pathname) return null;
  const parts = pathname.replace(/\/+$/, "").split("/").filter(Boolean);
  for (const [page, parent, label] of PAGES) {
    const want = page.split("/").filter(Boolean);
    if (want.length !== parts.length) continue;
    const vars: Record<string, string> = {};
    if (!want.every((w, i) => (w.startsWith(":") ? ((vars[w] = parts[i]), true) : w === parts[i]))) continue;
    const href = parent.replace(/:\w+/g, (k) => vars[k] ?? k);
    return { href, label };
  }
  return null;
}
