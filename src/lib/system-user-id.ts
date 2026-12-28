// The app's own account for work nobody does by hand (monthly fee vouchers,
// attendance saved from the teachers' mobile app). Disabled, with no usable
// password: nobody can sign in with it, and it cannot be changed or deleted,
// because those records point to it. Safe to import in the browser.
export const SYSTEM_USER_ID = "00000000-0000-0000-0000-000000000000";

export const SYSTEM_USER_LOCKED =
  "This is the app's built-in account for automatic work (such as monthly fee vouchers). It cannot be changed or deleted, and nobody can sign in with it.";

export const isSystemUser = (id: string | null | undefined) => id === SYSTEM_USER_ID;
