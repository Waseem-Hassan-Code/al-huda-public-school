// What changed in each release, shown once in a "What's new" window after the
// app updates (newest first). Add the next release at the top of RELEASES when
// you publish. A feature with a `path` also puts a NEW tag on that menu item until
// the person opens it once. `permission`: only people who can open that page see
// the feature. `desktopOnly`: only in the desktop app.
import { Permission } from "@/lib/permissions";

export type ReleaseFeature = {
  title: string;
  text: string;
  /** Menu page this feature lives on (gets the NEW tag) */
  path?: string;
  permission?: Permission;
  desktopOnly?: boolean;
  /** Icon name from the What's new window's set */
  icon: "mail" | "badge" | "family" | "person" | "settings" | "history" | "dashboard" | "lock" | "update";
};

export type Release = {
  /** Unique and newer than the one before (the date works): what is remembered as seen */
  id: string;
  date: string;
  title: string;
  intro: string;
  features: ReleaseFeature[];
  fixes: { text: string; desktopOnly?: boolean }[];
};

export const RELEASES: Release[] = [
  {
    id: "2026-12-28",
    date: "28 December 2026",
    title: "A faster, clearer school office",
    intro: "Here is what has changed since your last update. Sections with something new carry a NEW tag in the menu until you open them.",
    features: [
      {
        icon: "mail",
        title: "Applications from parents and students",
        text: "Each application is its own conversation. You can see at a glance which are new, waiting or answered, and when the family has read your reply. Every conversation is also kept in your school's own records.",
        path: "/applications",
        permission: Permission.VIEW_STUDENTS,
      },
      {
        icon: "badge",
        title: "Counts in the menu",
        text: "The menu now shows how many items are new or waiting in each section: applications, app access requests, leave requests, complaints, posts to approve and new fee receipts.",
      },
      {
        icon: "family",
        title: "One app access request per parent",
        text: "A parent with several children now sends a single request. Approve all the children at once, or untick a child before approving.",
        path: "/app-access",
        permission: Permission.UPDATE_STUDENT,
      },
      {
        icon: "person",
        title: "Sign-in emails made for you",
        text: "When you add a user, choose their department and the app creates a unique sign-in email for them. The Users page and the Add user window are also easier to use.",
        path: "/users",
        permission: Permission.VIEW_USERS,
      },
      {
        icon: "settings",
        title: "Settings in clear sections",
        text: "Settings are grouped into sections, and each one opens only when you need it.",
        path: "/settings",
        permission: Permission.VIEW_SETTINGS,
      },
      {
        icon: "history",
        title: "Transaction logs",
        text: "See who changed what and when, with filters to find an entry quickly.",
        path: "/logs",
        permission: Permission.VIEW_LOGS,
      },
      {
        icon: "dashboard",
        title: "Dashboard figures for administrators",
        text: "Amounts and counts on the dashboard are shown to administrators only. Other staff still see the charts, with the figures hidden.",
        path: "/dashboard",
        permission: Permission.VIEW_DASHBOARD,
      },
      {
        icon: "lock",
        title: "Stay signed in",
        text: "This computer keeps you signed in for 30 days, even after it is switched off. Use Sign out before someone else uses it.",
        desktopOnly: true,
      },
    ],
    fixes: [
      { text: "An update can no longer leave the app without its data or asking for the access key again.", desktopOnly: true },
      { text: "Generate email in the Add user window works again." },
      { text: "Notifications and pop-ups are easier to read." },
      { text: "Updates show a clear progress bar with the download speed and time left.", desktopOnly: true },
    ],
  },
];

// ------------------------------------------------------------ remembered per person, on this computer

const seenKey = (user: string) => `whats-new:seen:v1:${user}`;
const newKey = (user: string) => `whats-new:pages:v1:${user}`;

function read<T>(key: string, fallback: T): T {
  try {
    const v = localStorage.getItem(key);
    return v ? (JSON.parse(v) as T) : fallback;
  } catch {
    return fallback;
  }
}
function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // private mode or storage full: shown again next time
  }
  window.dispatchEvent(new Event("campusly:whats-new"));
}

export const isDesktopApp = () => typeof navigator !== "undefined" && /Electron/i.test(navigator.userAgent);

/** Releases this person has not seen yet (newest first) */
export function unseenReleases(user: string): Release[] {
  const seen = read<string>(seenKey(user), "");
  return RELEASES.filter((r) => r.id > seen);
}

/** The window was shown: remember it, and tag the new pages in the menu until visited */
export function markReleasesSeen(user: string, releases: Release[]) {
  if (!releases.length) return;
  const pages = read<Record<string, string>>(newKey(user), {});
  for (const r of releases) for (const f of r.features) if (f.path && !pages[f.path]) pages[f.path] = r.id;
  write(newKey(user), pages);
  write(seenKey(user), releases[0].id);
}

/** Menu pages with a NEW tag */
export function newPages(user: string): Set<string> {
  return new Set(Object.keys(read<Record<string, string>>(newKey(user), {})));
}

/** The page was opened: its NEW tag goes */
export function visitedPage(user: string, pathname: string) {
  const pages = read<Record<string, string>>(newKey(user), {});
  const hit = Object.keys(pages).filter((p) => pathname === p || pathname.startsWith(`${p}/`));
  if (!hit.length) return;
  for (const p of hit) delete pages[p];
  write(newKey(user), pages);
}
