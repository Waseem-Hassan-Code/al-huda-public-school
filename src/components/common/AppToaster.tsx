"use client";

// The app's toasts (sonner): a clean white card with a coloured round icon, the
// message, and a slim line that runs out with the time left. Looks are in
// globals.css ("TOASTS"); this sets the icons, the place and the timing.
import { Toaster } from "sonner";

const svg = (path: React.ReactNode) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {path}
  </svg>
);

const icons = {
  success: svg(<path d="M5 12.5l4.5 4.5L19 7.5" />),
  error: svg(
    <>
      <path d="M8 8l8 8" />
      <path d="M16 8l-8 8" />
    </>
  ),
  warning: svg(
    <>
      <path d="M12 7v6" />
      <path d="M12 17h.01" />
    </>
  ),
  info: svg(
    <>
      <path d="M12 11v6" />
      <path d="M12 7h.01" />
    </>
  ),
  loading: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" className="app-toast-spin" aria-hidden="true">
      <path d="M12 4a8 8 0 1 0 8 8" />
    </svg>
  ),
};

export default function AppToaster() {
  return (
    <Toaster
      position="top-right"
      // Below the top bar, not on top of it
      offset={{ top: 84, right: 24 }}
      mobileOffset={{ top: 72, right: 12, left: 12 }}
      expand
      gap={10}
      visibleToasts={4}
      icons={icons}
      toastOptions={{ duration: 4000 }}
    />
  );
}
