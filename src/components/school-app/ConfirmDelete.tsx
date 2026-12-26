"use client";
import { Button, Stack, Typography } from "@mui/material";
import { DeleteOutline as DeleteIcon } from "@mui/icons-material";
import { GlassDialog } from "./glass";

/** "Delete this?" in the screen's own style (not the browser's confirm box) */
export default function ConfirmDelete({ open, text, onCancel, onConfirm }: { open: boolean; text: string; onCancel: () => void; onConfirm: () => void }) {
  return (
    <GlassDialog open={open} onClose={onCancel} icon={<DeleteIcon />} title="Delete?" color="#dc2626" width={420}>
      <Typography color="text.secondary" sx={{ mb: 3 }}>
        {text}
      </Typography>
      <Stack direction="row" justifyContent="flex-end" spacing={1}>
        <Button onClick={onCancel} sx={{ borderRadius: "12px" }}>
          Keep it
        </Button>
        <Button variant="contained" color="error" onClick={onConfirm} sx={{ borderRadius: "12px", fontWeight: 800 }}>
          Delete
        </Button>
      </Stack>
    </GlassDialog>
  );
}
