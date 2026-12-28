// The school's main admin: the first Super Admin, made when the school was
// approved on Campusly (the account the school signs in with first). It always
// stays Super Admin and cannot be switched off or deleted; its name, phone and
// password can still be changed. Other admins the school adds work as usual.
// Safe to import in the browser; the lookup is in main-admin-server.ts.
export const MAIN_ADMIN_LOCKED =
  "This is the school's main admin account, made when the school joined Campusly. It always stays Super admin and cannot be switched off or deleted. You can still change its name, phone and password.";
