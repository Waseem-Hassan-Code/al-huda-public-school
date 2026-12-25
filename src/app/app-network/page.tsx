"use client";

// App Network: whether the school's students and teachers may take part in
// Campusly groups shared with other schools, and which groups the school joins.

import { useCallback, useEffect, useState } from "react";
import { Alert, Avatar, Box, Button, Chip, CircularProgress, FormControlLabel, Paper, Switch, Typography } from "@mui/material";
import { Hub as NetworkIcon, Save as SaveIcon } from "@mui/icons-material";
import { toast } from "sonner";
import MainLayout from "@/components/layout/MainLayout";
import AppServiceError from "@/components/AppServiceError";
import { usePermissions } from "@/hooks/usePermissions";
import { Permission } from "@/lib/permissions";

interface Group {
  id: string;
  name: string;
  description: string | null;
  audience: "ALL" | "TEACHERS";
  host: { code: string; name: string; city: string | null };
  isHost: boolean;
  schools: string[];
  ourMembers: number;
  members: number;
  invitedAt: string;
}
interface Data {
  settings: { enabled: boolean; studentsMayJoin: boolean };
  invitations: Group[];
  groups: Group[];
  pendingPosts: number;
}

const card = { p: 2.5, borderRadius: "18px", border: "1px solid rgba(13,42,92,0.08)", boxShadow: "0 8px 30px rgba(13,42,92,0.05)" };

function GroupBox({ g, children }: { g: Group; children: React.ReactNode }) {
  return (
    <Paper elevation={0} sx={{ ...card, mb: 1.5 }}>
      <Box sx={{ display: "flex", gap: 1, alignItems: "center", flexWrap: "wrap" }}>
        <Typography fontWeight={800} sx={{ flex: 1 }}>
          {g.name}
        </Typography>
        {g.audience === "TEACHERS" && <Chip size="small" label="Teachers only" />}
        {g.isHost && <Chip size="small" label="Started here" sx={{ bgcolor: "#ccfbf1", color: "#0f766e", fontWeight: 800 }} />}
      </Box>
      {g.description && <Typography sx={{ mt: 0.5 }}>{g.description}</Typography>}
      <Typography variant="body2" color="text.secondary" sx={{ mt: 0.75 }}>
        Started by {g.host.name}
        {g.host.city ? `, ${g.host.city}` : ""} · Schools: {g.schools.join(", ") || g.host.name} · {g.members} members ({g.ourMembers} from our school)
      </Typography>
      <Box sx={{ display: "flex", gap: 1, mt: 1.5, flexWrap: "wrap" }}>{children}</Box>
    </Paper>
  );
}

export default function AppNetworkPage() {
  const { can } = usePermissions();
  const canManage = can(Permission.MANAGE_SETTINGS);
  const [data, setData] = useState<Data | null>(null);
  const [settings, setSettings] = useState<Data["settings"] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch("/api/app-network");
    const d = await res.json();
    if (!res.ok) return setError(d.error || "Could not load");
    setError(null);
    setData(d);
    setSettings(d.settings);
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const save = async () => {
    if (!settings) return;
    setSaving(true);
    const res = await fetch("/api/app-network", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(settings) });
    setSaving(false);
    if (res.ok) {
      toast.success("Saved");
      load();
    } else toast.error((await res.json().catch(() => ({}))).error || "Could not save");
  };

  const act = async (gid: string, action: "accept" | "decline" | "leave", ok: string) => {
    const res = await fetch(`/api/app-network/groups/${gid}/${action}`, { method: "POST" });
    if (res.ok) {
      toast.success(ok);
      load();
    } else toast.error((await res.json().catch(() => ({}))).error || "Could not do that");
  };

  return (
    <MainLayout>
      <Box sx={{ p: { xs: 2, md: 3 } }}>
        <Paper elevation={0} sx={{ p: { xs: 2.5, md: 3 }, mb: 3, borderRadius: "22px", color: "white", background: "linear-gradient(120deg, var(--hero-from) 0%, var(--hero-mid) 55%, var(--hero-to) 100%)" }}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 2, flexWrap: "wrap" }}>
            <Avatar sx={{ width: 52, height: 52, bgcolor: "rgba(255,255,255,0.15)" }}>
              <NetworkIcon />
            </Avatar>
            <Box sx={{ flex: 1, minWidth: 220 }}>
              <Typography sx={{ fontSize: "1.6rem", fontWeight: 800 }}>Other Schools</Typography>
              <Typography sx={{ opacity: 0.85, fontSize: 14 }}>
                Groups in the Campusly app shared with other schools, like an inter-school debate club. Our school takes part only in groups we accept.
              </Typography>
            </Box>
            {data &&
              [
                ["INVITATIONS", data.invitations.length],
                ["POSTS TO CHECK", data.pendingPosts],
              ].map(([l, n]) => (
                <Box key={String(l)} sx={{ px: 1.75, py: 1, borderRadius: "14px", bgcolor: "rgba(255,255,255,0.12)", border: "1px solid rgba(255,255,255,0.2)", minWidth: 100 }}>
                  <Typography sx={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.8px", opacity: 0.8 }}>{l}</Typography>
                  <Typography sx={{ fontSize: 22, fontWeight: 800 }}>{n}</Typography>
                </Box>
              ))}
          </Box>
        </Paper>

        {error && <AppServiceError error={error} onRetry={load} />}
        {!data && !error && (
          <Box sx={{ display: "flex", justifyContent: "center", py: 6 }}>
            <CircularProgress />
          </Box>
        )}

        {data && settings && (
          <Box sx={{ display: "grid", gap: 3, gridTemplateColumns: { xs: "1fr", lg: "360px 1fr" }, alignItems: "start" }}>
            <Paper elevation={0} sx={card}>
              <Typography sx={{ fontWeight: 800, color: "#0d2a5c", mb: 1 }}>Settings</Typography>
              <FormControlLabel
                control={<Switch checked={settings.enabled} onChange={(e) => setSettings({ ...settings, enabled: e.target.checked, studentsMayJoin: e.target.checked && settings.studentsMayJoin })} />}
                label="Take part in groups with other schools"
              />
              <FormControlLabel
                disabled={!settings.enabled}
                control={<Switch checked={settings.studentsMayJoin} onChange={(e) => setSettings({ ...settings, studentsMayJoin: e.target.checked })} />}
                label="Students may join (otherwise teachers only)"
              />
              <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                Parents never take part. Other schools see only a member&apos;s name, class and school. Every post by our students waits for one of our
                teachers (or for this office in App Feed) before other schools see it.
              </Typography>
              <Button fullWidth variant="contained" startIcon={<SaveIcon />} onClick={save} disabled={saving || !canManage} sx={{ mt: 2, borderRadius: "10px", fontWeight: 700 }}>
                Save settings
              </Button>
              {!canManage && (
                <Typography variant="caption" color="text.secondary">
                  Only staff who manage settings can change these.
                </Typography>
              )}
            </Paper>

            <Box>
              <Typography sx={{ fontWeight: 800, color: "#0d2a5c", mb: 1 }}>Invitations ({data.invitations.length})</Typography>
              {data.invitations.length === 0 && <Typography color="text.secondary" sx={{ mb: 2 }}>No invitations from other schools.</Typography>}
              {data.invitations.map((g) => (
                <GroupBox key={g.id} g={g}>
                  <Button size="small" variant="contained" color="success" disabled={!canManage || !data.settings.enabled} onClick={() => act(g.id, "accept", "Our school takes part")}>
                    Take part
                  </Button>
                  <Button size="small" variant="outlined" disabled={!canManage} onClick={() => act(g.id, "decline", "Declined")}>
                    No thanks
                  </Button>
                  {!data.settings.enabled && (
                    <Typography variant="caption" color="text.secondary" sx={{ alignSelf: "center" }}>
                      Switch the setting on first.
                    </Typography>
                  )}
                </GroupBox>
              ))}

              <Typography sx={{ fontWeight: 800, color: "#0d2a5c", mb: 1, mt: 3 }}>Groups we take part in ({data.groups.length})</Typography>
              {data.groups.length === 0 && <Typography color="text.secondary">None yet. Teachers can start one in the app, or accept an invitation above.</Typography>}
              {data.groups.map((g) => (
                <GroupBox key={g.id} g={g}>
                  <Button
                    size="small"
                    variant="outlined"
                    color="error"
                    disabled={!canManage}
                    onClick={() => {
                      if (window.confirm(g.isHost ? `Close "${g.name}" for every school?` : `Take our school out of "${g.name}"? Our members leave it.`)) {
                        act(g.id, "leave", g.isHost ? "Group closed" : "Our school left the group");
                      }
                    }}
                  >
                    {g.isHost ? "Close the group" : "Leave the group"}
                  </Button>
                </GroupBox>
              ))}
            </Box>
          </Box>
        )}
      </Box>
    </MainLayout>
  );
}
