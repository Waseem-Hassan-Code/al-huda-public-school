"use client";

// "3. Design" on the certificate builder: pick a format, colours, font, border and
// background, change the wording at the top, choose what to show, and save it as
// this certificate's look for everyone.
import { Box, Button, FormControlLabel, MenuItem, Paper, Slider, Stack, Switch, TextField, Tooltip, Typography, alpha } from "@mui/material";
import { Check as CheckIcon, RestartAlt as ResetIcon, Save as SaveIcon } from "@mui/icons-material";
import type { CertificateType } from "./catalog";
import { AWARD_FORMATS, COLOUR_SETS, DOCUMENT_FORMATS, defaultDesign, type CertDesign } from "./design";

const FONTS: { id: CertDesign["font"]; name: string }[] = [
  { id: "classic", name: "Classic" },
  { id: "modern", name: "Modern" },
  { id: "elegant", name: "Elegant" },
  { id: "playful", name: "Playful" },
];
const BORDERS: { id: CertDesign["border"]; name: string }[] = [
  { id: "ornate", name: "Ornate" },
  { id: "double", name: "Double line" },
  { id: "simple", name: "Single line" },
  { id: "none", name: "No border" },
];
const BACKGROUNDS: { id: CertDesign["background"]; name: string }[] = [
  { id: "tint", name: "Soft colour" },
  { id: "white", name: "White" },
  { id: "parchment", name: "Parchment" },
];

/** A tiny drawing of each format, so the cards show what they look like */
function Thumb({ id, primary, accent, award }: { id: string; primary: string; accent: string; award: boolean }) {
  const w = award ? 84 : 46;
  const h = award ? 60 : 64;
  const bar = (y: number, ww: number, c = "#c9ced6", x = (w - ww) / 2) => <rect x={x} y={y} width={ww} height={2.4} rx={1.2} fill={c} />;
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{ display: "block" }}>
      <rect width={w} height={h} rx={3} fill={id === "elegant" ? "#fbf3df" : "#fff"} />
      {id === "classic" && (
        <>
          <rect x={3} y={3} width={w - 6} height={h - 6} fill="none" stroke={primary} strokeWidth={2.5} />
          <rect x={6} y={6} width={w - 12} height={h - 12} fill="none" stroke={accent} strokeWidth={0.8} />
        </>
      )}
      {id === "modern" && (award ? <rect x={0} y={0} width={22} height={h} fill={primary} /> : <rect x={0} y={0} width={w} height={14} fill={alpha(primary, 0.15)} stroke={primary} strokeWidth={0} />)}
      {id === "modern" && !award && <rect x={0} y={13} width={w} height={2} fill={primary} />}
      {id === "elegant" && <rect x={4} y={4} width={w - 8} height={h - 8} fill="none" stroke={accent} strokeWidth={0.8} />}
      {id === "playful" && <rect x={4} y={4} width={w - 8} height={h - 8} rx={8} fill="none" stroke={primary} strokeWidth={2} strokeDasharray="4 2.5" />}
      {id === "minimal" && <rect x={5} y={5} width={w - 10} height={h - 10} fill="none" stroke={primary} strokeWidth={0.6} />}
      {award ? (
        id === "modern" ? (
          <>
            <circle cx={11} cy={h - 14} r={6} fill={accent} />
            {bar(12, 36, primary, 30)}
            {bar(19, 18, accent, 30)}
            {bar(30, 30, "#444", 30)}
            {bar(37, 44, undefined, 30)}
          </>
        ) : (
          <>
            {bar(13, id === "minimal" ? 30 : 40, primary)}
            {bar(20, 24, accent)}
            {bar(30, 34, "#444")}
            {bar(37, 50)}
            {id === "playful" && <circle cx={12} cy={12} r={3} fill={accent} />}
            {id !== "minimal" && <circle cx={w / 2} cy={h - 12} r={5} fill={accent} />}
          </>
        )
      ) : (
        <>
          {bar(id === "modern" ? 5 : 9, 26, id === "modern" ? primary : "#888")}
          {bar(21, 30, primary)}
          {bar(30, 34)}
          {bar(35, 34)}
          {bar(40, 34)}
          {bar(45, 24)}
        </>
      )}
    </svg>
  );
}

export default function DesignPanel({
  type,
  design,
  onChange,
  onSave,
  onReset,
  saving,
  dirty,
  canSave,
}: {
  type: CertificateType;
  design: CertDesign;
  onChange: (patch: Partial<CertDesign>) => void;
  onSave: () => void;
  onReset: () => void;
  saving: boolean;
  dirty: boolean;
  canSave: boolean;
}) {
  const award = type.layout === "award";
  const formats = award ? AWARD_FORMATS : DOCUMENT_FORMATS;
  const def = defaultDesign(type);
  const toggles: { key: keyof CertDesign; label: string; award?: boolean }[] = [
    { key: "showLogo", label: "School logo", award: true },
    { key: "showWatermark", label: "Logo watermark" },
    { key: "showEmblem", label: "Emblem / rosette", award: true },
    { key: "showStudentLine", label: "Father, class and Reg. line", award: true },
    { key: "showNumber", label: "Certificate number" },
  ];

  return (
    <Paper sx={{ p: 2, borderRadius: 3 }}>
      <Box sx={{ display: "flex", alignItems: "center", mb: 1.5 }}>
        <Typography variant="subtitle1" fontWeight={700} sx={{ flex: 1 }}>
          3. Design
        </Typography>
        <Tooltip title="Back to the built-in look">
          <Button size="small" color="inherit" startIcon={<ResetIcon />} onClick={onReset}>
            Reset
          </Button>
        </Tooltip>
      </Box>

      <Typography variant="caption" color="text.secondary" fontWeight={700}>
        FORMAT
      </Typography>
      <Box sx={{ display: "grid", gridTemplateColumns: award ? "repeat(auto-fill, minmax(108px, 1fr))" : "repeat(3, 1fr)", gap: 1, mt: 0.75, mb: 2 }}>
        {formats.map((f) => {
          const on = design.format === f.id;
          return (
            <Box
              key={f.id}
              role="button"
              tabIndex={0}
              onClick={() => onChange({ format: f.id })}
              onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && onChange({ format: f.id })}
              title={f.note}
              sx={{
                position: "relative",
                cursor: "pointer",
                p: 1,
                borderRadius: 2,
                border: "2px solid",
                borderColor: on ? "primary.main" : "divider",
                bgcolor: on ? (t) => alpha(t.palette.primary.main, 0.06) : "background.paper",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 0.75,
                transition: "all .15s",
                "&:hover": { borderColor: on ? "primary.main" : "text.disabled", transform: "translateY(-1px)" },
              }}
            >
              <Box sx={{ borderRadius: 1, overflow: "hidden", boxShadow: "0 1px 4px rgba(0,0,0,.15)" }}>
                <Thumb id={f.id} primary={design.primary} accent={design.accent} award={award} />
              </Box>
              <Typography variant="caption" fontWeight={700}>
                {f.name}
              </Typography>
              {on && (
                <Box sx={{ position: "absolute", top: 4, right: 4, width: 18, height: 18, borderRadius: "50%", bgcolor: "primary.main", color: "#fff", display: "grid", placeItems: "center" }}>
                  <CheckIcon sx={{ fontSize: 13 }} />
                </Box>
              )}
            </Box>
          );
        })}
      </Box>

      <Typography variant="caption" color="text.secondary" fontWeight={700}>
        COLOURS
      </Typography>
      <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.75, mt: 0.75 }}>
        {[{ name: "Certificate's own", primary: def.primary, accent: def.accent }, ...COLOUR_SETS.filter((c) => c.primary.toLowerCase() !== def.primary.toLowerCase())].map((c) => {
          const on = design.primary.toLowerCase() === c.primary.toLowerCase() && design.accent.toLowerCase() === c.accent.toLowerCase();
          return (
            <Tooltip key={c.name} title={c.name}>
              <Box
                role="button"
                tabIndex={0}
                onClick={() => onChange({ primary: c.primary, accent: c.accent })}
                sx={{
                  width: 34,
                  height: 34,
                  borderRadius: "50%",
                  cursor: "pointer",
                  background: `linear-gradient(135deg, ${c.primary} 0 55%, ${c.accent} 55% 100%)`,
                  outline: on ? "2.5px solid" : "none",
                  outlineColor: "primary.main",
                  outlineOffset: 2,
                  boxShadow: "inset 0 0 0 1px rgba(0,0,0,.1)",
                }}
              />
            </Tooltip>
          );
        })}
      </Box>
      <Box sx={{ display: "flex", gap: 1, mt: 1.25, mb: 2 }}>
        {(["primary", "accent"] as const).map((k) => (
          <TextField
            key={k}
            size="small"
            label={k === "primary" ? "Main colour" : "Second colour"}
            value={design[k]}
            onChange={(e) => onChange({ [k]: e.target.value })}
            sx={{ flex: 1 }}
            slotProps={{
              input: {
                startAdornment: (
                  <Box
                    component="input"
                    type="color"
                    value={/^#[0-9a-f]{6}$/i.test(design[k]) ? design[k] : "#000000"}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) => onChange({ [k]: e.target.value })}
                    sx={{ width: 26, height: 26, p: 0, mr: 1, border: "none", bgcolor: "transparent", cursor: "pointer" }}
                  />
                ),
              },
            }}
          />
        ))}
      </Box>

      <Stack spacing={1.5}>
        <Box sx={{ display: "flex", gap: 1 }}>
          <TextField select size="small" label="Font" value={design.font} onChange={(e) => onChange({ font: e.target.value as CertDesign["font"] })} sx={{ flex: 1 }}>
            {FONTS.map((f) => (
              <MenuItem key={f.id} value={f.id}>
                {f.name}
              </MenuItem>
            ))}
          </TextField>
          <TextField select size="small" label="Border" value={design.border} onChange={(e) => onChange({ border: e.target.value as CertDesign["border"] })} sx={{ flex: 1 }}>
            {BORDERS.map((f) => (
              <MenuItem key={f.id} value={f.id}>
                {f.name}
              </MenuItem>
            ))}
          </TextField>
          <TextField select size="small" label="Background" value={design.background} onChange={(e) => onChange({ background: e.target.value as CertDesign["background"] })} sx={{ flex: 1 }}>
            {BACKGROUNDS.map((f) => (
              <MenuItem key={f.id} value={f.id}>
                {f.name}
              </MenuItem>
            ))}
          </TextField>
        </Box>

        <TextField size="small" label={award ? "Title" : "Heading"} value={design.title} onChange={(e) => onChange({ title: e.target.value.toUpperCase() })} slotProps={{ htmlInput: { maxLength: 40 } }} />
        {award && (
          <>
            <TextField
              size="small"
              label="Line under the title"
              placeholder={`Automatic: OF ${type.kind}`}
              value={design.subtitle}
              onChange={(e) => onChange({ subtitle: e.target.value.toUpperCase() })}
              helperText="Leave empty to fill it in automatically"
              slotProps={{ htmlInput: { maxLength: 50 } }}
            />
            <TextField size="small" label="Presented line" value={design.presented} onChange={(e) => onChange({ presented: e.target.value })} slotProps={{ htmlInput: { maxLength: 70 } }} />
          </>
        )}

        <Box>
          <Typography variant="caption" color="text.secondary" fontWeight={700}>
            TEXT SIZE
          </Typography>
          <Slider
            size="small"
            min={0.85}
            max={1.2}
            step={0.05}
            value={design.textScale}
            onChange={(_, v) => onChange({ textScale: v as number })}
            valueLabelDisplay="auto"
            valueLabelFormat={(v) => `${Math.round(v * 100)}%`}
            marks={[{ value: 1, label: "100%" }]}
          />
        </Box>

        <Box>
          <Typography variant="caption" color="text.secondary" fontWeight={700}>
            SHOW
          </Typography>
          <Box sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", mt: 0.25 }}>
            {toggles
              .filter((t) => award || !t.award)
              .map((t) => (
                <FormControlLabel
                  key={t.key}
                  control={<Switch size="small" checked={Boolean(design[t.key])} onChange={(e) => onChange({ [t.key]: e.target.checked })} />}
                  label={<Typography variant="body2">{t.label}</Typography>}
                />
              ))}
          </Box>
        </Box>

        <Button variant={dirty ? "contained" : "outlined"} startIcon={<SaveIcon />} onClick={onSave} disabled={saving || !canSave || !dirty}>
          {saving ? "Saving..." : dirty ? "Save as this certificate's design" : "Design saved"}
        </Button>
        {!canSave && (
          <Typography variant="caption" color="text.secondary">
            Only staff who can edit students can save designs. Your changes still apply to what you print now.
          </Typography>
        )}
      </Stack>
    </Paper>
  );
}
