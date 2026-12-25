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
import { Toaster } from "sonner";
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
                <Toaster
                  position="top-right"
                  expand={true}
                  richColors
                  toastOptions={{
                    duration: 4000,
                    style: {
                      fontFamily: "var(--font-inter)",
                      padding: "16px",
                      borderRadius: "12px",
                      fontSize: "14px",
                      boxShadow: "0 10px 40px rgba(0,0,0,0.15)",
                    },
                    classNames: {
                      toast: "toast-custom",
                      title: "toast-title",
                      description: "toast-description",
                      success: "toast-success",
                      error: "toast-error",
                      warning: "toast-warning",
                      info: "toast-info",
                    },
                  }}
                />
              </I18nProvider>
            </ThemeProvider>
          </ReduxProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
