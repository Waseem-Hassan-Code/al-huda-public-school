"use client";

// App Feed: switch the Campusly school feed on or off, decide who needs approval,
// approve students' posts, act on reports, and hide or pin any post.

import { useCallback, useEffect, useState } from "react";
import { Alert, Avatar, Box, Button, Chip, CircularProgress, FormControlLabel, Paper, Switch, TextField, Typography } from "@mui/material";
import { DynamicFeed as FeedIcon, PushPin as PinIcon, Save as SaveIcon } from "@mui/icons-material";
import { toast } from "sonner";
import MainLayout from "@/components/layout/MainLayout";
import AppServiceError from "@/components/AppServiceError";
import { usePermissions } from "@/hooks/usePermissions";
import { Permission } from "@/lib/permissions";

interface Post {
  id: string;
  body: string;
  author: { name: string; role: string; detail: string | null };
  group: { id: string; name: string } | null;
  network?: { id: string; name: string } | null;
  photos: { id: string; url: string }[];
  status: string;
  pinned: boolean;
  commentsOff: boolean;
  likeCount: number;
  commentCount: number;
  createdAt: string;
}
interface Report {
  id: string;
  targetType: "POST" | "COMMENT";
  reason: string;
  reporterName: string;
  createdAt: string;
  preview: { body: string; authorName: string; status: string } | null;
}
interface Settings {
  enabled: boolean;
  studentPostsNeedApproval: boolean;
  parentsCanComment: boolean;
  blockedWords: string[];
}

const card = { p: 2.5, borderRadius: "18px", border: "1px solid rgba(13,42,92,0.08)", boxShadow: "0 8px 30px rgba(13,42,92,0.05)" };
const when = (d: string) => new Date(d).toLocaleString("en-PK", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
const photo = (url: string) => url.replace(/^\/media\//, "/api/app-feed/media/");
const STATUS: Record<string, { label: string; color: string; bg: string }> = {
  PUBLISHED: { label: "Live", color: "#15803d", bg: "#dcfce7" },
  PENDING: { label: "Waiting", color: "#b45309", bg: "#fef3c7" },
  HIDDEN: { label: "Hidden", color: "#64748b", bg: "#f1f5f9" },
};

function PostBox({ post, actions }: { post: Post; actions: React.ReactNode }) {
  const st = STATUS[post.status] ?? STATUS.HIDDEN;
  return (
    <Paper elevation={0} sx={{ ...card, mb: 1.5 }}>
      <Box sx={{ display: "flex", gap: 1, alignItems: "center", flexWrap: "wrap", mb: 0.75 }}>
        <Typography fontWeight={800}>{post.author.name}</Typography>
        <Typography variant="body2" color="text.secondary">
          {[post.author.detail, post.group?.name, post.network ? `${post.network.name} (other schools)` : null, when(post.createdAt)].filter(Boolean).join(" · ")}
        </Typography>
        <Box sx={{ flex: 1 }} />
        {post.pinned && <PinIcon sx={{ fontSize: 18, color: "#1a4a9c" }} />}
        <Chip size="small" label={st.label} sx={{ fontWeight: 800, bgcolor: st.bg, color: st.color }} />
      </Box>
      <Typography sx={{ whiteSpace: "pre-wrap" }}>{post.body}</Typography>
      {post.photos.length > 0 && (
        <Box sx={{ display: "flex", gap: 1, mt: 1, flexWrap: "wrap" }}>
          {post.photos.map((ph) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={ph.id} src={photo(ph.url)} alt="" style={{ width: 120, height: 90, objectFit: "cover", borderRadius: 10, background: "#f1f5f9" }} />
          ))}
        </Box>
      )}
      <Typography variant="caption" color="text.secondary" component="div" sx={{ mt: 0.75 }}>
        {post.likeCount} likes · {post.commentCount} comments{post.commentsOff ? " · comments off" : ""}
      </Typography>
      <Box sx={{ display: "flex", gap: 1, mt: 1.5, flexWrap: "wrap" }}>{actions}</Box>
    </Paper>
  );
}

export default function AppFeedPage() {
  const { can } = usePermissions();
  const [data, setData] = useState<{ settings: Settings; counts: { pending: number; reports: number }; pending: Post[]; reports: Report[]; recent: Post[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [words, setWords] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch("/api/app-feed");
    const d = await res.json();
    if (!res.ok) return setError(d.error || "Could not load");
    setError(null);
    setData(d);
    setSettings(d.settings);
    setWords((d.settings.blockedWords ?? []).join(", "));
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const act = async (kind: "posts" | "reports", id: string, action: string, ok: string) => {
    const res = await fetch(`/api/app-feed/${kind}/${id}/${action}`, { method: "POST" });
    if (res.ok) {
      toast.success(ok);
      load();
    } else toast.error((await res.json().catch(() => ({}))).error || "Could not do that");
  };

  const save = async () => {
    if (!settings) return;
    setSaving(true);
    const blockedWords = words.split(/[,\n]/).map((w) => w.trim()).filter((w) => w.length >= 2);
    const res = await fetch("/api/app-feed", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...settings, blockedWords }) });
    setSaving(false);
    if (res.ok) {
      toast.success("Feed settings saved");
      load();
    } else toast.error((await res.json().catch(() => ({}))).error || "Could not save");
  };

  return (
    <MainLayout>
      <Box sx={{ p: { xs: 2, md: 3 } }}>
        <Paper elevation={0} sx={{ p: { xs: 2.5, md: 3 }, mb: 3, borderRadius: "22px", color: "white", background: "linear-gradient(120deg, #0d2a5c 0%, #1a4a9c 55%, #2f6fd1 100%)" }}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 2, flexWrap: "wrap" }}>
            <Avatar sx={{ width: 52, height: 52, bgcolor: "rgba(255,255,255,0.15)" }}>
              <FeedIcon />
            </Avatar>
            <Box sx={{ flex: 1, minWidth: 220 }}>
              <Typography sx={{ fontSize: "1.6rem", fontWeight: 800 }}>App Feed</Typography>
              <Typography sx={{ opacity: 0.85, fontSize: 14 }}>The school&apos;s private feed in the Campusly app. Only approved students, parents and teachers see it.</Typography>
            </Box>
            {data &&
              [
                ["WAITING", data.counts.pending],
                ["REPORTS", data.counts.reports],
              ].map(([l, n]) => (
                <Box key={String(l)} sx={{ px: 1.75, py: 1, borderRadius: "14px", bgcolor: "rgba(255,255,255,0.12)", border: "1px solid rgba(255,255,255,0.2)", minWidth: 86 }}>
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
              {!settings.enabled && (
                <Alert severity="info" sx={{ mb: 1.5, borderRadius: "12px" }}>
                  The feed is off. Turn it on when the school is ready; teachers can then post and review from the app.
                </Alert>
              )}
              <FormControlLabel control={<Switch checked={settings.enabled} onChange={(e) => setSettings({ ...settings, enabled: e.target.checked })} />} label="Feed is on" />
              <FormControlLabel
                control={<Switch checked={settings.studentPostsNeedApproval} onChange={(e) => setSettings({ ...settings, studentPostsNeedApproval: e.target.checked })} />}
                label="A teacher approves students' posts first"
              />
              <FormControlLabel
                control={<Switch checked={settings.parentsCanComment} onChange={(e) => setSettings({ ...settings, parentsCanComment: e.target.checked })} />}
                label="Parents can comment"
              />
              <TextField
                fullWidth
                multiline
                minRows={2}
                size="small"
                label="Extra blocked words (comma separated)"
                value={words}
                onChange={(e) => setWords(e.target.value)}
                helperText="Common abusive words in English, Urdu and Roman Urdu are already blocked."
                sx={{ mt: 1.5 }}
              />
              <Button fullWidth variant="contained" startIcon={<SaveIcon />} onClick={save} disabled={saving || !can(Permission.MANAGE_SETTINGS)} sx={{ mt: 2, borderRadius: "10px", fontWeight: 700 }}>
                Save settings
              </Button>
              {!can(Permission.MANAGE_SETTINGS) && (
                <Typography variant="caption" color="text.secondary">
                  Only staff who manage settings can change these.
                </Typography>
              )}
            </Paper>

            <Box>
              <Typography sx={{ fontWeight: 800, color: "#0d2a5c", mb: 1 }}>Waiting for approval ({data.pending.length})</Typography>
              {data.pending.length === 0 && <Typography color="text.secondary" sx={{ mb: 2 }}>Nothing waiting.</Typography>}
              {data.pending.map((p) => (
                <PostBox
                  key={p.id}
                  post={p}
                  actions={
                    <>
                      <Button size="small" variant="contained" color="success" onClick={() => act("posts", p.id, "approve", "Published")}>
                        Approve
                      </Button>
                      <Button size="small" variant="outlined" onClick={() => act("posts", p.id, "hide", "Not published")}>
                        Don&apos;t publish
                      </Button>
                    </>
                  }
                />
              ))}

              <Typography sx={{ fontWeight: 800, color: "#0d2a5c", mb: 1, mt: 3 }}>Reports ({data.reports.length})</Typography>
              {data.reports.length === 0 && <Typography color="text.secondary" sx={{ mb: 2 }}>Nothing reported.</Typography>}
              {data.reports.map((r) => (
                <Paper key={r.id} elevation={0} sx={{ ...card, mb: 1.5 }}>
                  <Typography variant="body2" color="text.secondary">
                    {r.targetType === "POST" ? "Post" : "Comment"} reported by {r.reporterName}, {when(r.createdAt)}: <b>{r.reason}</b>
                  </Typography>
                  {r.preview && (
                    <Box sx={{ mt: 1, p: 1.5, borderRadius: "12px", bgcolor: "#f6f8fc" }}>
                      <Typography fontWeight={800}>{r.preview.authorName}</Typography>
                      <Typography sx={{ whiteSpace: "pre-wrap" }}>{r.preview.body}</Typography>
                    </Box>
                  )}
                  <Box sx={{ display: "flex", gap: 1, mt: 1.5 }}>
                    <Button size="small" variant="contained" color="error" onClick={() => act("reports", r.id, "hide", "Hidden")}>
                      Hide it
                    </Button>
                    <Button size="small" variant="outlined" onClick={() => act("reports", r.id, "dismiss", "Report dismissed")}>
                      Nothing wrong
                    </Button>
                  </Box>
                </Paper>
              ))}

              <Typography sx={{ fontWeight: 800, color: "#0d2a5c", mb: 1, mt: 3 }}>Recent posts</Typography>
              {data.recent.length === 0 && <Typography color="text.secondary">No posts yet.</Typography>}
              {data.recent.map((p) => (
                <PostBox
                  key={p.id}
                  post={p}
                  actions={
                    <>
                      {p.status === "PUBLISHED" ? (
                        <Button size="small" variant="outlined" color="error" onClick={() => act("posts", p.id, "hide", "Hidden")}>
                          Hide
                        </Button>
                      ) : p.status === "HIDDEN" ? (
                        <Button size="small" variant="outlined" onClick={() => act("posts", p.id, "unhide", "Live again")}>
                          Show again
                        </Button>
                      ) : null}
                      {p.status === "PUBLISHED" && (
                        <Button size="small" variant="outlined" onClick={() => act("posts", p.id, p.pinned ? "unpin" : "pin", p.pinned ? "Unpinned" : "Pinned")}>
                          {p.pinned ? "Unpin" : "Pin"}
                        </Button>
                      )}
                      {p.status === "PUBLISHED" && (
                        <Button size="small" variant="outlined" onClick={() => act("posts", p.id, p.commentsOff ? "comments-on" : "comments-off", "Saved")}>
                          {p.commentsOff ? "Comments on" : "Comments off"}
                        </Button>
                      )}
                    </>
                  }
                />
              ))}
            </Box>
          </Box>
        )}
      </Box>
    </MainLayout>
  );
}
