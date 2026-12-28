// One rule for every new or changed password, checked on the page (with a live
// checklist) and again on the server.
export const PASSWORD_MIN = 6;

export function passwordChecks(p: string) {
  return [
    { label: `At least ${PASSWORD_MIN} characters`, ok: p.length >= PASSWORD_MIN },
    { label: "At least one number", ok: /\d/.test(p) },
  ];
}

/** What is wrong with the password, or null when it is fine */
export function passwordProblem(p: string | null | undefined): string | null {
  const v = p ?? "";
  if (v.length < PASSWORD_MIN) return `The password must be at least ${PASSWORD_MIN} characters`;
  if (!/\d/.test(v)) return "The password must contain at least one number";
  if (v.length > 200) return "The password is too long";
  return null;
}
