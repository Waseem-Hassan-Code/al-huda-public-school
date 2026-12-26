"use client";
// Phone numbers typed by hand (send an SMS to someone who is not a student's parent).
// Pakistani mobiles only, masked as 03XX-XXXXXXX while typing; +92 / 92 / 3XX... and
// pasted lists ("0300 1234567, 0321-7654321") are understood. Enter, comma or space
// turns a complete number into a chip; several numbers are allowed.
import { useRef, useState } from "react";
import { Box, Chip, IconButton, InputBase, Stack, Typography } from "@mui/material";
import { Add as AddIcon, PhoneIphone as PhoneIcon } from "@mui/icons-material";
import { pop } from "@/components/ui/motion";

/** Any way of writing a Pakistani mobile → "03XXXXXXXXX", or null */
export function pkMobile(raw: string): string | null {
  let d = raw.replace(/\D/g, "");
  if (d.startsWith("0092")) d = d.slice(4);
  else if (d.startsWith("92") && d.length === 12) d = d.slice(2);
  if (d.length === 10 && d.startsWith("3")) d = `0${d}`;
  return /^03\d{9}$/.test(d) ? d : null;
}

/** "03001234567" → "0300-1234567" */
export const pkMasked = (d: string) => (d.length > 4 ? `${d.slice(0, 4)}-${d.slice(4, 11)}` : d);

/** What is typed, masked as it grows: digits only, starts with 03, at most 11 digits */
function mask(raw: string): string {
  let d = raw.replace(/\D/g, "");
  if (d.startsWith("0092")) d = `0${d.slice(4)}`;
  else if (d.startsWith("92") && d.length > 2) d = `0${d.slice(2)}`;
  else if (d.startsWith("3")) d = `0${d}`;
  if (d && d[0] !== "0") d = "";
  if (d.length > 1 && d[1] !== "3") d = "0";
  return pkMasked(d.slice(0, 11));
}

export default function PhoneNumbersField({ value, onChange, max = 50, autoFocus }: { value: string[]; onChange: (v: string[]) => void; max?: number; autoFocus?: boolean }) {
  const [text, setText] = useState("");
  const [bad, setBad] = useState(false);
  const ref = useRef<HTMLInputElement>(null);
  const digits = text.replace(/\D/g, "");

  const add = (list: string[]) => {
    const next = [...value];
    for (const n of list) if (!next.includes(n) && next.length < max) next.push(n);
    onChange(next);
  };
  const commit = () => {
    const n = pkMobile(text);
    if (!n) {
      if (digits) setBad(true);
      return false;
    }
    add([n]);
    setText("");
    setBad(false);
    return true;
  };

  return (
    <Box
      onClick={() => ref.current?.focus()}
      sx={{
        p: 1,
        borderRadius: "14px",
        border: "1.5px solid",
        borderColor: bad ? "error.main" : "rgba(13,42,92,0.14)",
        bgcolor: "#fbfcfe",
        transition: "border-color .2s, box-shadow .2s",
        "&:focus-within": { borderColor: bad ? "error.main" : "primary.main", boxShadow: "0 0 0 4px rgba(26,79,176,.10)", bgcolor: "white" },
        cursor: "text",
      }}
    >
      <Stack direction="row" flexWrap="wrap" useFlexGap spacing={0.75} alignItems="center">
        {value.map((n) => (
          <Chip
            key={n}
            icon={<PhoneIcon sx={{ fontSize: 16 }} />}
            label={pkMasked(n)}
            onDelete={() => onChange(value.filter((x) => x !== n))}
            sx={{ fontWeight: 700, fontVariantNumeric: "tabular-nums", bgcolor: "#e8f0ff", color: "#1a3f86", animation: `${pop} .25s ease both`, "& .MuiChip-icon": { color: "#1a4fb0" } }}
          />
        ))}
        <Stack direction="row" alignItems="center" sx={{ flex: 1, minWidth: 190 }}>
          <InputBase
            inputRef={ref}
            autoFocus={autoFocus}
            value={text}
            placeholder={value.length ? "Add another number" : "03XX-XXXXXXX"}
            inputProps={{ inputMode: "tel", "aria-label": "Phone number", maxLength: 16 }}
            onChange={(e) => {
              setBad(false);
              setText(mask(e.target.value));
            }}
            onPaste={(e) => {
              const raw = e.clipboardData.getData("text");
              const found = (raw.match(/(?:\+?92|0)?[\s-]*3\d{2}[\s-]*\d{7}/g) ?? []).map(pkMobile).filter((x): x is string => !!x);
              if (found.length > 1) {
                e.preventDefault();
                add(found);
              }
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === "," || e.key === " " || e.key === "Tab") {
                if (digits && commit()) e.preventDefault();
                else if (e.key !== "Tab" && digits) e.preventDefault();
              } else if (e.key === "Backspace" && !text && value.length) {
                onChange(value.slice(0, -1));
              }
            }}
            onBlur={() => {
              if (digits.length === 11) commit();
            }}
            sx={{ flex: 1, px: 0.75, fontSize: 15, fontWeight: 600, letterSpacing: ".4px", fontVariantNumeric: "tabular-nums" }}
          />
          {pkMobile(text) && (
            <IconButton size="small" color="primary" onClick={() => commit()} sx={{ animation: `${pop} .2s ease both` }}>
              <AddIcon fontSize="small" />
            </IconButton>
          )}
        </Stack>
      </Stack>
      {bad && (
        <Typography variant="caption" color="error" sx={{ display: "block", px: 0.75, pt: 0.5 }}>
          Enter a full mobile number: 03 then 9 digits
        </Typography>
      )}
    </Box>
  );
}
