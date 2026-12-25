"use client";
import { useSchoolInfo } from "@/hooks/useSchoolInfo";

// Building blocks for 80 mm thermal printouts (receipts, balance statements,
// vouchers). Tuned for thermal paper:
//  - pure black on white, no grey fills (grey prints as speckled dots)
//  - Verdana/Tahoma bold: wide, open letters that stay sharp at small sizes
//  - the sheet fills the full printable width of the roll when printing

import { Box } from "@mui/material";
import type { ReactNode } from "react";

export const SCHOOL_NAME = "Al-Huda Public School and College Meithakheil";
export const PRINT_FONT = 'Verdana, Tahoma, "DejaVu Sans", Arial, sans-serif';

/** School logo beside the name, then the boxed title (e.g. FEE RECEIPT). */
export function PrintHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  // The school's name from Settings (the desktop app swaps this line for its own)
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const SCHOOL_NAME = useSchoolInfo().name;
  return (
    <Box sx={{ mb: "6px" }}>
      <Box sx={{ display: "flex", alignItems: "center", gap: "6px", pb: "5px", borderBottom: "2px solid #000" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/api/school-logo?bw=1" alt="" style={{ width: "15mm", height: "15mm", objectFit: "contain", flexShrink: 0 }} />
        <Box sx={{ flex: 1, textAlign: "center" }}>
          <Box sx={{ fontWeight: 900, fontSize: "15px", textTransform: "uppercase", lineHeight: 1.2, letterSpacing: "0.2px" }}>
            {SCHOOL_NAME}
          </Box>
        </Box>
      </Box>
      <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "6px", mt: "6px" }}>
        <Box
          sx={{
            px: "8px",
            py: "2px",
            bgcolor: "#000",
            color: "#fff",
            fontWeight: 900,
            fontSize: "14px",
            letterSpacing: "1px",
            WebkitPrintColorAdjust: "exact",
            printColorAdjust: "exact",
          }}
        >
          {title}
        </Box>
        {subtitle && <Box sx={{ fontSize: "12.5px", fontWeight: 700, textAlign: "right" }}>{subtitle}</Box>}
      </Box>
    </Box>
  );
}

export interface PrintRow {
  label: ReactNode;
  value?: ReactNode;
  /** Highlighted total row (white on black) */
  total?: boolean;
  /** Smaller detail row */
  muted?: boolean;
}

const cell = {
  border: "1.5px solid #000",
  padding: "4px 6px",
  verticalAlign: "top",
} as const;

/** Two-column bordered table. With `header`, the first row is a column heading. */
export function PrintTable({ rows, header }: { rows: PrintRow[]; header?: [string, string] }) {
  return (
    <Box
      component="table"
      sx={{
        width: "100%",
        borderCollapse: "collapse",
        mb: "6px",
        fontSize: "13.5px",
        fontWeight: 700,
        color: "#000",
        WebkitPrintColorAdjust: "exact",
        printColorAdjust: "exact",
      }}
    >
      {header && (
        <thead>
          <tr>
            <Box component="th" sx={{ ...cell, borderBottom: "2.5px solid #000", textAlign: "left", fontWeight: 900 }}>
              {header[0]}
            </Box>
            <Box
              component="th"
              sx={{ ...cell, borderBottom: "2.5px solid #000", textAlign: "right", fontWeight: 900, whiteSpace: "nowrap" }}
            >
              {header[1]}
            </Box>
          </tr>
        </thead>
      )}
      <tbody>
        {rows.map((r, i) => {
          const style = {
            ...cell,
            fontWeight: r.total ? 900 : 700,
            fontSize: r.muted ? "11.5px" : r.total ? "15.5px" : undefined,
            ...(r.total ? { bgcolor: "#000", color: "#fff" } : {}),
          };
          return (
            <tr key={i}>
              <Box component="td" colSpan={r.value === undefined ? 2 : 1} sx={style}>
                {r.label}
              </Box>
              {r.value !== undefined && (
                <Box component="td" sx={{ ...style, textAlign: "right", whiteSpace: "nowrap" }}>
                  {r.value}
                </Box>
              )}
            </tr>
          );
        })}
      </tbody>
    </Box>
  );
}

/** Small centred footer line(s). */
export function PrintFooter({ children }: { children: ReactNode }) {
  return (
    <Box sx={{ borderTop: "1.5px dashed #000", pt: "4px", mt: "2px", fontSize: "11.5px", fontWeight: 700, textAlign: "center" }}>
      {children}
    </Box>
  );
}

/** Outer sheet: 80 mm on screen, full printable width of the roll when printed. */
export function PrintSheet({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <Box
      id={id}
      className="print-target thermal-sheet"
      sx={{
        width: "80mm",
        boxSizing: "border-box",
        p: "8px",
        bgcolor: "#fff",
        color: "#000",
        fontFamily: PRINT_FONT,
        fontWeight: 700,
        lineHeight: 1.35,
        "@media print": { width: "100% !important", p: "0 1mm 1mm !important", m: "0 !important" },
      }}
    >
      {children}
    </Box>
  );
}
