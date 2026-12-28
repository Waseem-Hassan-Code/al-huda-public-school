// A password change must reach the cloud at once, so the new password works on
// every computer and online. Here (the web app) the database is the cloud, so
// there is nothing to do. The desktop app replaces this file (overlay): it
// refuses the change when offline and sends it to the cloud straight away.

/** null: go ahead. A message: refuse the change with it. */
export async function beforePasswordChange(): Promise<string | null> {
  return null;
}

/** The new password is saved here: send it to the cloud now. */
export async function afterPasswordChange(): Promise<void> {}
