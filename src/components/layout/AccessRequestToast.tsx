"use client";

// The pop-up for new mobile app access requests: who asked, as what, and a way to review.
import { toast } from "sonner";

type Fresh = { id: string; role: "STUDENT" | "PARENT" | "TEACHER"; user: { name: string } };

const ROLE: Record<string, { label: string; color: string; bg: string }> = {
  STUDENT: { label: "Student", color: "#1d4ed8", bg: "rgba(59,130,246,0.12)" },
  PARENT: { label: "Parent", color: "#b45309", bg: "rgba(245,158,11,0.14)" },
  TEACHER: { label: "Teacher", color: "#047857", bg: "rgba(16,185,129,0.13)" },
};
const AVATAR = ["#6366f1", "#0ea5e9", "#f59e0b", "#10b981", "#ec4899", "#8b5cf6"];
const DURATION = 12_000;

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("") || "?";

function Card({ id, fresh, open }: { id: string | number; fresh: Fresh[]; open: () => void }) {
  const shown = fresh.slice(0, 3);
  const more = fresh.length - shown.length;
  const title = fresh.length === 1 ? "New app access request" : `${fresh.length} new app access requests`;
  return (
    <div className="ar-toast" role="status">
      <div className="ar-toast__glow" />
      <div className="ar-toast__head">
        <div className="ar-toast__icon" aria-hidden>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="6" y="2" width="12" height="20" rx="3" />
            <path d="M11 18h2" />
          </svg>
          <span className="ar-toast__dot" />
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="ar-toast__kicker">Mobile app</div>
          <div className="ar-toast__title">{title}</div>
        </div>
        <button className="ar-toast__close" aria-label="Close" onClick={() => toast.dismiss(id)}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
            <path d="M18 6 6 18M6 6l12 12" />
          </svg>
        </button>
      </div>

      <ul className="ar-toast__list">
        {shown.map((f, i) => {
          const r = ROLE[f.role] ?? { label: f.role, color: "#475569", bg: "rgba(100,116,139,0.12)" };
          return (
            <li key={f.id} className="ar-toast__row" style={{ animationDelay: `${120 + i * 70}ms` }}>
              <span className="ar-toast__avatar" style={{ background: AVATAR[i % AVATAR.length] }}>
                {initials(f.user.name)}
              </span>
              <span className="ar-toast__name">{f.user.name}</span>
              <span className="ar-toast__role" style={{ color: r.color, background: r.bg }}>
                {r.label}
              </span>
            </li>
          );
        })}
        {more > 0 ? <li className="ar-toast__more">and {more} more</li> : null}
      </ul>

      <div className="ar-toast__actions">
        <button className="ar-toast__later" onClick={() => toast.dismiss(id)}>
          Later
        </button>
        <button
          className="ar-toast__review"
          onClick={() => {
            toast.dismiss(id);
            open();
          }}
        >
          Review {fresh.length === 1 ? "request" : "requests"}
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
            <path d="M5 12h14M13 6l6 6-6 6" />
          </svg>
        </button>
      </div>
      <div className="ar-toast__timer" style={{ animationDuration: `${DURATION}ms` }} />
    </div>
  );
}

/** Shows the pop-up; one at a time (a newer one replaces it) */
export function showAccessRequestToast(fresh: Fresh[], open: () => void) {
  toast.custom((id) => <Card id={id} fresh={fresh} open={open} />, {
    id: "app-access-requests",
    duration: DURATION,
    unstyled: true,
    // The toaster's own padding and shadow (set for every toast in layout.tsx) would draw a second box
    style: { padding: 0, background: "transparent", boxShadow: "none", border: 0, width: "auto" },
  });
}
