"use client";

// Family (siblings) of a student on the edit page. Shows the current family,
// and finds possible families by guardian/father name so they can be linked by
// hand when there is no CNIC to match on (e.g. students added by bulk import).

import { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Avatar,
  Box,
  Button,
  Chip,
  CircularProgress,
  InputAdornment,
  Paper,
  Stack,
  TextField,
  Typography,
  alpha,
} from "@mui/material";
import { FamilyRestroom as FamilyIcon, Search as SearchIcon, LinkOff as UnlinkIcon } from "@mui/icons-material";
import { toast } from "sonner";

const BLUE = "#1a4a9c";
const NAVY = "#0d2a5c";

interface Kid {
  id: string;
  registrationNo: string;
  firstName: string;
  lastName?: string | null;
  photo?: string | null;
  guardianRelation?: string | null;
  class?: { name: string } | null;
  section?: { name: string } | null;
}
interface Candidate {
  key: string;
  parentId: string | null;
  name: string;
  cnic?: string | null;
  phone?: string | null;
  relation?: string | null;
  students: Kid[];
}
interface Family {
  parent: { id: string; name: string } | null;
  relation: string | null;
  siblings: Kid[];
}

const REL: Record<string, string> = {
  FATHER: "Father",
  MOTHER: "Mother",
  BROTHER: "Brother",
  SISTER: "Sister",
  UNCLE: "Uncle",
  AUNT: "Aunt",
  GRANDFATHER: "Grandfather",
  GRANDMOTHER: "Grandmother",
};
const relLabel = (r?: string | null) => (r && REL[r.toUpperCase()]) || "Guardian";
const kidName = (s: Kid) =>
  `${s.firstName} ${s.lastName ?? ""}`.trim() + (s.class ? ` (${s.class.name}${s.section ? ` · ${s.section.name}` : ""})` : "");
const join = (n: string[]) => (n.length <= 1 ? n.join("") : `${n.slice(0, -1).join(", ")} and ${n[n.length - 1]}`);
const last = (v?: string | null, k = 4) => {
  const d = (v || "").replace(/\D/g, "");
  return d.length > k ? d.slice(-k) : "";
};

export default function FamilyLinkPanel({ studentId, defaultName }: { studentId: string; defaultName: string }) {
  const [family, setFamily] = useState<Family | null>(null);
  const [query, setQuery] = useState("");
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [searching, setSearching] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    setQuery((q) => q || defaultName);
  }, [defaultName]);

  const loadFamily = useCallback(async () => {
    const r = await fetch(`/api/students/${studentId}/family`);
    if (r.ok) setFamily(await r.json());
  }, [studentId]);
  useEffect(() => {
    void loadFamily();
  }, [loadFamily]);

  // Possible families by name (other than this student's own family)
  useEffect(() => {
    const name = query.trim();
    if (name.length < 3) {
      setCandidates([]);
      return;
    }
    const t = setTimeout(async () => {
      setSearching(true);
      try {
        const r = await fetch(`/api/parents/search?name=${encodeURIComponent(name)}`);
        const d = r.ok ? await r.json() : null;
        const list: Candidate[] = (d?.candidates ?? [])
          .filter((c: Candidate) => !c.parentId || c.parentId !== family?.parent?.id)
          .map((c: Candidate) => ({ ...c, students: c.students.filter((s) => s.id !== studentId) }))
          .filter((c: Candidate) => c.students.length > 0);
        setCandidates(list);
      } finally {
        setSearching(false);
      }
    }, 400);
    return () => clearTimeout(t);
  }, [query, studentId, family?.parent?.id]);

  const link = async (c: Candidate) => {
    setBusy(c.key);
    try {
      const r = await fetch(`/api/students/${studentId}/family`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(c.parentId ? { parentId: c.parentId } : { studentIds: c.students.map((s) => s.id) }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Failed");
      setFamily(d);
      toast.success(`Linked to the family of ${c.name}`);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const unlink = async () => {
    if (!window.confirm("Take this student out of their family? Their siblings stay together.")) return;
    setBusy("unlink");
    try {
      const r = await fetch(`/api/students/${studentId}/family`, { method: "DELETE" });
      if (r.ok) {
        setFamily(await r.json());
        toast.success("Removed from the family");
      }
    } finally {
      setBusy(null);
    }
  };

  return (
    <Paper variant="outlined" sx={{ p: 2, borderRadius: 3, borderColor: alpha(BLUE, 0.25) }}>
      <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1 }}>
        <FamilyIcon sx={{ color: BLUE }} />
        <Typography fontWeight={800} sx={{ color: NAVY, flex: 1 }}>
          Family &amp; siblings
        </Typography>
        {family?.parent && family.siblings.length > 0 && (
          <Button size="small" color="error" startIcon={<UnlinkIcon />} onClick={unlink} disabled={busy === "unlink"}>
            Remove from family
          </Button>
        )}
      </Box>

      {family?.parent && family.siblings.length > 0 ? (
        <Alert severity="success" icon={false} sx={{ mb: 2, borderRadius: 2 }}>
          <Typography variant="body2">
            Family of <strong>{family.parent.name}</strong> ({relLabel(family.relation)}). Siblings:{" "}
            {join(family.siblings.map(kidName))}.
          </Typography>
        </Alert>
      ) : (
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          Not linked to any brothers or sisters yet. Families link automatically when the guardian CNIC matches; otherwise find and
          link the family below.
        </Typography>
      )}

      <TextField
        size="small"
        fullWidth
        label="Find a family by guardian or father name"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        InputProps={{
          startAdornment: (
            <InputAdornment position="start">
              <SearchIcon fontSize="small" />
            </InputAdornment>
          ),
          endAdornment: searching ? <CircularProgress size={16} /> : undefined,
        }}
      />

      {candidates.length > 0 && (
        <Stack spacing={1} sx={{ mt: 1.5 }}>
          {candidates.map((c) => (
            <Box
              key={c.key}
              sx={{
                display: "flex",
                alignItems: "center",
                gap: 1.5,
                p: 1.25,
                borderRadius: 2.5,
                border: 1,
                borderColor: "divider",
                "&:hover": { boxShadow: "0 6px 18px rgba(13,42,92,0.08)" },
              }}
            >
              <Avatar sx={{ bgcolor: alpha(BLUE, 0.12), color: BLUE, fontWeight: 700 }}>{(c.name || "?").trim()[0]?.toUpperCase()}</Avatar>
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography variant="body2">
                  <strong>{c.name}</strong>
                  <Box component="span" sx={{ color: "text.secondary" }}>
                    {" "}
                    · {relLabel(c.relation)} of {join(c.students.map(kidName))}
                  </Box>
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {[c.cnic ? `CNIC ending ${last(c.cnic, 3)}` : "No CNIC on record", c.phone ? `Phone ending ${last(c.phone)}` : ""]
                    .filter(Boolean)
                    .join("  ·  ")}
                </Typography>
              </Box>
              <Button
                variant="outlined"
                size="small"
                startIcon={busy === c.key ? <CircularProgress size={14} /> : <FamilyIcon />}
                onClick={() => link(c)}
                disabled={!!busy}
                sx={{ borderRadius: 2.5, flexShrink: 0 }}
              >
                Link as family
              </Button>
            </Box>
          ))}
        </Stack>
      )}
      {!searching && query.trim().length >= 3 && candidates.length === 0 && (
        <Chip size="small" label="No other family found with this name" sx={{ mt: 1.5 }} />
      )}
    </Paper>
  );
}
