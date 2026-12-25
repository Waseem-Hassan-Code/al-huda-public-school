"use client";

// A4 letterhead for formal documents (experience letters, salary slips).
// Printed alone via #a4-document-print (see globals.css). Use an A4 printer
// and set Margins: None in the print dialog; the page has its own margins.

import { Box } from "@mui/material";
import type { ReactNode } from "react";
import { useSchoolInfo } from "@/hooks/useSchoolInfo";

export const NAVY = "#0d2a5c";
export const GOLD = "#b8892b";
export const SERIF = 'Georgia, "Times New Roman", Times, serif';

export function Letterhead({ compact = false }: { compact?: boolean }) {
  const school = useSchoolInfo();
  return (
    <Box sx={{ mb: compact ? "4mm" : "7mm" }}>
      <Box sx={{ display: "flex", alignItems: "center", gap: compact ? "4mm" : "6mm" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/api/school-logo"
          alt="School logo"
          style={{ width: compact ? "20mm" : "27mm", height: "auto", flexShrink: 0 }}
        />
        <Box sx={{ flex: 1, textAlign: "center" }}>
          <Box
            sx={{
              fontFamily: SERIF,
              fontWeight: 700,
              fontSize: compact ? "19px" : "25px",
              color: NAVY,
              letterSpacing: "0.5px",
              lineHeight: 1.15,
              textTransform: "uppercase",
            }}
          >
            {school.name}
          </Box>
          <Box sx={{ fontSize: compact ? "15px" : "19px", color: NAVY, mt: "2px", direction: "rtl" }}>{school.nameUrdu}</Box>
          <Box sx={{ fontSize: compact ? "11px" : "12.5px", color: "#333", mt: "2px", letterSpacing: "0.3px" }}>
            {school.address}
          </Box>
        </Box>
        {/* keeps the name centred between logo and edge */}
        <Box sx={{ width: compact ? "20mm" : "27mm", flexShrink: 0 }} />
      </Box>
      <Box sx={{ mt: compact ? "3mm" : "4mm", borderTop: `3px solid ${NAVY}` }} />
      <Box sx={{ mt: "1.2mm", borderTop: `1.5px solid ${GOLD}` }} />
    </Box>
  );
}

/** Full A4 page with a thin decorative frame. */
export function A4Page({ children, id = "a4-document-print" }: { children: ReactNode; id?: string }) {
  return (
    <Box
      id={id}
      className="print-target"
      sx={{
        width: "210mm",
        minHeight: "297mm",
        boxSizing: "border-box",
        bgcolor: "#fff",
        color: "#111",
        p: "10mm",
        fontFamily: SERIF,
        WebkitPrintColorAdjust: "exact",
        printColorAdjust: "exact",
        "@media print": { minHeight: "296mm" },
      }}
    >
      <Box
        sx={{
          minHeight: "inherit",
          height: "100%",
          boxSizing: "border-box",
          border: `1.5px solid ${NAVY}`,
          outline: `0.6px solid ${GOLD}`,
          outlineOffset: "-2.2mm",
          p: "9mm 12mm",
          display: "flex",
          flexDirection: "column",
          "@media print": { minHeight: "276mm" },
        }}
      >
        {children}
      </Box>
    </Box>
  );
}
