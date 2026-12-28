"use client";

// Live checklist under a new-password box: each rule turns green when met.
import { Box, Typography } from "@mui/material";
import { CheckCircle as OkIcon, RadioButtonUnchecked as TodoIcon } from "@mui/icons-material";
import { passwordChecks } from "@/lib/password-rules";

export default function PasswordRules({ value }: { value: string }) {
  return (
    <Box sx={{ display: "flex", flexWrap: "wrap", gap: 2, mt: 0.75, mb: 2, ml: 0.5 }}>
      {passwordChecks(value).map((c) => (
        <Box key={c.label} sx={{ display: "flex", alignItems: "center", gap: 0.5, color: c.ok ? "#15803d" : "text.secondary", transition: "color .2s" }}>
          {c.ok ? <OkIcon sx={{ fontSize: 16 }} /> : <TodoIcon sx={{ fontSize: 16 }} />}
          <Typography variant="caption" sx={{ fontWeight: c.ok ? 700 : 500 }}>
            {c.label}
          </Typography>
        </Box>
      ))}
    </Box>
  );
}
