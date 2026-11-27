"use client";

// Award emblem: a gold rosette with ribbons and a coloured medallion holding
// the category icon (cricket bat, microphone, quill...). Drawn in SVG so it
// prints sharply at any size.

import { Box } from "@mui/material";
import { EMBLEM_ICONS } from "./catalog";

function rosettePoints(cx: number, cy: number, outer: number, inner: number, n: number) {
  const pts: string[] = [];
  for (let i = 0; i < n * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = (Math.PI * i) / n - Math.PI / 2;
    pts.push(`${(cx + r * Math.cos(a)).toFixed(2)},${(cy + r * Math.sin(a)).toFixed(2)}`);
  }
  return pts.join(" ");
}

export default function Emblem({
  icon,
  color,
  accent = "#b8892b",
  size = 120,
  ribbons = true,
  label,
}: {
  icon: string;
  color: string;
  accent?: string;
  size?: number;
  ribbons?: boolean;
  /** Small text on the ribbon band, e.g. "1st" */
  label?: string;
}) {
  const id = `g${icon}${color.replace("#", "")}`;
  return (
    <Box sx={{ position: "relative", width: size, height: size * (ribbons ? 1.32 : 1), flexShrink: 0 }}>
      <svg viewBox={`0 0 100 ${ribbons ? 132 : 100}`} width={size} height={size * (ribbons ? 1.32 : 1)} style={{ display: "block" }}>
        <defs>
          <linearGradient id={`${id}-gold`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#f6dc8b" />
            <stop offset="0.45" stopColor={accent} />
            <stop offset="1" stopColor="#7a5a17" />
          </linearGradient>
          <radialGradient id={`${id}-core`} cx="0.35" cy="0.3" r="0.8">
            <stop offset="0" stopColor={color} stopOpacity="0.75" />
            <stop offset="1" stopColor={color} />
          </radialGradient>
        </defs>
        {ribbons && (
          <g>
            <path d="M34 70 L22 128 L33 120 L41 131 L48 76 Z" fill={color} />
            <path d="M66 70 L78 128 L67 120 L59 131 L52 76 Z" fill={color} />
            <path d="M34 70 L22 128 L33 120 L41 131 L48 76 Z" fill="black" opacity="0.15" />
          </g>
        )}
        <polygon points={rosettePoints(50, 50, 49, 41, 24)} fill={`url(#${id}-gold)`} />
        <circle cx="50" cy="50" r="38" fill="#fff8e1" stroke={accent} strokeWidth="1.2" />
        <circle cx="50" cy="50" r="33" fill={`url(#${id}-core)`} />
        <circle cx="50" cy="50" r="30" fill="none" stroke="#fff" strokeWidth="0.8" strokeDasharray="1.2 1.6" opacity="0.8" />
      </svg>
      <Box
        sx={{
          position: "absolute",
          left: 0,
          right: 0,
          top: size * 0.5,
          transform: "translateY(-50%)",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          color: "#fff",
          "& svg": { fontSize: size * 0.34 },
        }}
      >
        {EMBLEM_ICONS[icon]?.icon ?? EMBLEM_ICONS.trophy.icon}
        {label && (
          <Box sx={{ fontSize: size * 0.085, fontWeight: 800, letterSpacing: "0.5px", mt: "1px", textTransform: "uppercase" }}>
            {label}
          </Box>
        )}
      </Box>
    </Box>
  );
}
