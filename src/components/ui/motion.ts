// Small shared animations (CSS only, no extra library): pages and lists fade up into
// place, chips pop in, live dots pulse and loading rows shimmer.
import { keyframes } from "@mui/material/styles";

export const fadeUp = keyframes`
  from { opacity: 0; transform: translateY(10px); }
  to { opacity: 1; transform: none; }
`;
export const pop = keyframes`
  0% { opacity: 0; transform: scale(.85); }
  70% { opacity: 1; transform: scale(1.03); }
  100% { transform: scale(1); }
`;
export const pulse = keyframes`
  0% { box-shadow: 0 0 0 0 rgba(74,222,128,.55); }
  70% { box-shadow: 0 0 0 9px rgba(74,222,128,0); }
  100% { box-shadow: 0 0 0 0 rgba(74,222,128,0); }
`;
export const shimmer = keyframes`
  0% { background-position: -400px 0; }
  100% { background-position: 400px 0; }
`;

/** Fade up, the nth item a little later than the one before (capped so long lists stay quick) */
export const enter = (i = 0, step = 40) => ({
  animation: `${fadeUp} .42s cubic-bezier(.2,.7,.2,1) both`,
  animationDelay: `${Math.min(i, 12) * step}ms`,
  "@media (prefers-reduced-motion: reduce)": { animation: "none" },
});

/** A grey placeholder bar that shimmers while data loads */
export const skeleton = {
  borderRadius: "8px",
  background: "linear-gradient(90deg, #eef2f7 0px, #f8fafc 120px, #eef2f7 240px)",
  backgroundSize: "800px 100%",
  animation: `${shimmer} 1.3s linear infinite`,
};

/** A card that lifts a little on hover */
export const lift = {
  transition: "transform .18s ease, box-shadow .18s ease, border-color .18s ease",
  "&:hover": { transform: "translateY(-1px)", boxShadow: "0 10px 26px rgba(13,42,92,.09)" },
};
