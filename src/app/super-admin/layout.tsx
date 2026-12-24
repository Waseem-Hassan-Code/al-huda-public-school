import type { Metadata } from "next";

// The super admin portal has its own look and sign-in; none of the school
// portal's menu, top bar or data is loaded here.
export const metadata: Metadata = {
  title: "Campusly Super Admin",
  robots: { index: false, follow: false },
};

export default function SuperAdminLayout({ children }: { children: React.ReactNode }) {
  return children;
}
