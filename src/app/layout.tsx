import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import {
  AuthProvider,
  ThemeProvider,
  I18nProvider,
  AcademicSessionProvider,
} from "@/components/providers";
import { ReduxProvider } from "@/store/ReduxProvider";
import AppToaster from "@/components/common/AppToaster";
import AppShell from "@/components/layout/AppShell";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: process.env.MULTI_SCHOOL?.trim() === "1" ? "Campusly" : "Al-Huda Public School and College Meithakheil",
  description: process.env.MULTI_SCHOOL?.trim() === "1" ? "Campusly school management" : "Complete school management system for Al-Huda Public School and College Meithakheil",
  icons: {
    icon: [
      { url: "/api/school-logo?round=1", type: "image/png" },
    ],
    shortcut: "/api/school-logo?round=1",
    apple: "/api/school-logo?round=1",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${inter.variable} antialiased`}
        suppressHydrationWarning
      >
        <AuthProvider>
          <ReduxProvider>
            <ThemeProvider>
              <I18nProvider>
                <AcademicSessionProvider>
                  <AppShell>{children}</AppShell>
                </AcademicSessionProvider>
                <AppToaster />
              </I18nProvider>
            </ThemeProvider>
          </ReduxProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
