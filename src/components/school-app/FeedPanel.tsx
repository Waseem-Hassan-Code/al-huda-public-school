"use client";

// The School App screen's Feed tab: switch the school feed on or off, decide who
// needs approval, approve students' posts, act on reports, read and hide comments,
// and hide or pin any post. Posts sit in a centred column the way families see them
// in the app (portrait photos keep their shape); settings live in the side rail.

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Avatar,
  Badge,
  Box,
  Button,
  Chip,
  CircularProgress,
  Collapse,
  Dialog,
  Divider,
  IconButton,
  InputAdornment,
  Skeleton,
  Stack,
  Switch,
  Tab,
  Tabs,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography,
  alpha,
  useTheme,
} from "@mui/material";
import {
  ChatBubbleOutline as CommentIcon,
  Close as CloseIcon,
  CommentsDisabledOutlined as CommentsOffIcon,
  DynamicFeed as FeedIcon,
  FavoriteBorder as LikeIcon,
  FlagOutlined as FlagIcon,
  PushPin as PinIcon,
  PushPinOutlined as PinOutlineIcon,
  Save as SaveIcon,
  Search as SearchIcon,
  VisibilityOffOutlined as HideIcon,
  VisibilityOutlined as ShowIcon,
  CheckCircleOutline as ApproveIcon,
} from "@mui/icons-material";
import { toast } from "sonner";
import { enter } from "@/components/ui/motion";
import { glass, label } from "./glass";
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
interface Comment {
  id: string;
  body: string;
  authorName: string;
  authorRole: string;
  status: string;
  parentId: string | null;
  likeCount: number;
  createdAt: string;
}

const when = (d: string) => new Date(d).toLocaleString("en-PK", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
const photo = (url: string) => url.replace(/^\/media\//, "/api/app-feed/media/");
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const STATUS: Record<string, { label: string; color: "success" | "warning" | "default" }> = {
  PUBLISHED: { label: "Live", color: "success" },
  PENDING: { label: "Waiting", color: "warning" },
  HIDDEN: { label: "Hidden", color: "default" },
};
const ROLE: Record<string, string> = { TEACHER: "Teacher", STUDENT: "Student", PARENT: "Parent", OFFICE: "School" };
const AVATAR_COLORS = ["#1a4fb0", "#0f7a5a", "#8c1d3a", "#4f46c8", "#0e7490", "#c2410c", "#7c3aed"];
const colorOf = (name: string) => AVATAR_COLORS[[...name].reduce((n, c) => n + c.charCodeAt(0), 0) % AVATAR_COLORS.length];

function Person({ name, size = 40 }: { name: string; size?: number }) {
  return <Avatar sx={{ width: size, height: size, bgcolor: colorOf(name), fontWeight: 800, fontSize: size * 0.42 }}>{name.charAt(0).toUpperCase()}</Avatar>;
}

/** A post the way the app shows it, with the office's buttons under it */
function PostCard({ post, actions, onPhoto }: { post: Post; actions: React.ReactNode; onPhoto: (url: string) => void }) {
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  const [comments, setComments] = useState<Comment[] | null>(null);
  const st = STATUS[post.status] ?? STATUS.HIDDEN;

  const loadComments = useCallback(async () => {
    const res = await fetch(`/api/app-feed/posts/${post.id}/comments`);
    const d = await res.json().catch(() => []);
    if (!res.ok) {
      toast.error(d.error || "Could not load comments");
      return setComments([]);
    }
    setComments(d as Comment[]);
  }, [post.id]);

  const toggleComments = () => {
    const next = !open;
    setOpen(next);
    if (next && !comments) void loadComments();
  };

  const commentAction = async (c: Comment) => {
    const action = c.status === "HIDDEN" ? "unhide" : "hide";
    const res = await fetch(`/api/app-feed/comments/${c.id}/${action}`, { method: "POST" });
    if (!res.ok) return toast.error((await res.json().catch(() => ({}))).error || "Could not do that");
    toast.success(action === "hide" ? "Comment hidden" : "Comment shown again");
    void loadComments();
  };

  const n = post.photos.length;
  const replies = (id: string) => (comments ?? []).filter((c) => c.parentId === id);

  return (
    <Box sx={{ ...glass, ...enter(0), mb: 2, overflow: "hidden", opacity: post.status === "HIDDEN" ? 0.75 : 1, transition: "box-shadow .2s", "&:hover": { boxShadow: "0 16px 40px rgba(13,42,92,0.12)" } }}>
      <Box sx={{ p: 2.25, pb: 1.5 }}>
        <Stack direction="row" spacing={1.5} alignItems="center">
          <Person name={post.author.name} />
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Stack direction="row" spacing={1} alignItems="center">
              <Typography sx={{ fontWeight: 800 }} noWrap>
                {post.author.name}
              </Typography>
              <Chip size="small" label={ROLE[post.author.role] ?? post.author.role} sx={{ height: 20, fontSize: 11, bgcolor: alpha(theme.palette.primary.main, 0.08), color: "primary.dark" }} />
            </Stack>
            <Typography variant="body2" color="text.secondary" noWrap>
              {[post.author.detail, post.group?.name, post.network ? `${post.network.name} (other schools)` : null, when(post.createdAt)].filter(Boolean).join(" · ")}
            </Typography>
          </Box>
          {post.pinned && <Chip size="small" icon={<PinIcon sx={{ fontSize: 14 }} />} label="Pinned" variant="outlined" color="primary" />}
          <Chip size="small" label={st.label} color={st.color} variant={post.status === "PUBLISHED" ? "filled" : "outlined"} />
        </Stack>
        {post.body && (
          <Typography sx={{ whiteSpace: "pre-wrap", mt: 1.5, fontSize: !n && post.body.length < 90 ? "1.15rem" : "0.97rem", lineHeight: 1.6 }}>{post.body}</Typography>
        )}
      </Box>

      {n > 0 && (
        <Box sx={{ display: "grid", gap: "4px", gridTemplateColumns: n === 1 ? "1fr" : "1fr 1fr", px: 2.25 }}>
          {post.photos.slice(0, 4).map((ph, i) => (
            <FeedPhoto
              key={ph.id}
              src={photo(ph.url)}
              author={post.author.name}
              natural={n === 1}
              more={i === 3 && n > 4 ? n - 4 : 0}
              onOpen={() => onPhoto(photo(ph.url))}
              sx={n === 1 ? {} : { aspectRatio: n === 3 && i === 0 ? "16 / 9" : "1 / 1", gridColumn: n === 3 && i === 0 ? "1 / -1" : undefined }}
            />
          ))}
        </Box>
      )}

      <Box sx={{ px: 2.25, pt: 1.5, pb: 1 }}>
        <Stack direction="row" spacing={2} alignItems="center" sx={{ color: "text.secondary" }}>
          <Stack direction="row" spacing={0.5} alignItems="center">
            <LikeIcon sx={{ fontSize: 18 }} />
            <Typography variant="body2">{plural(post.likeCount, "like")}</Typography>
          </Stack>
          <Button size="small" color="inherit" startIcon={<CommentIcon sx={{ fontSize: 18 }} />} onClick={toggleComments} sx={{ color: "text.secondary", fontWeight: 600 }}>
            {plural(post.commentCount, "comment")}
            {post.commentCount > 0 || open ? (open ? " · hide" : " · show") : ""}
          </Button>
          {post.commentsOff && (
            <Stack direction="row" spacing={0.5} alignItems="center">
              <CommentsOffIcon sx={{ fontSize: 17 }} />
              <Typography variant="body2">Comments off</Typography>
            </Stack>
          )}
        </Stack>
      </Box>

      <Collapse in={open} unmountOnExit>
        <Box sx={{ px: 2.25, pb: 1.5 }}>
          <Box sx={{ borderRadius: "12px", bgcolor: alpha(theme.palette.primary.main, 0.03), border: "1px solid", borderColor: "divider", p: 1.5 }}>
            {!comments ? (
              <Box sx={{ py: 2, textAlign: "center" }}>
                <CircularProgress size={22} />
              </Box>
            ) : comments.length === 0 ? (
              <Typography variant="body2" color="text.secondary">
                No comments.
              </Typography>
            ) : (
              comments
                .filter((c) => !c.parentId)
                .map((c) => (
                  <Box key={c.id}>
                    <CommentRow c={c} onAction={() => void commentAction(c)} />
                    {replies(c.id).map((r) => (
                      <Box key={r.id} sx={{ pl: 5 }}>
                        <CommentRow c={r} onAction={() => void commentAction(r)} />
                      </Box>
                    ))}
                  </Box>
                ))
            )}
          </Box>
        </Box>
      </Collapse>

      <Divider />
      <Stack direction="row" spacing={1} sx={{ px: 1.5, py: 1, flexWrap: "wrap" }} useFlexGap>
        {actions}
      </Stack>
    </Box>
  );
}

/**
 * One photo: loads only when it comes near the screen, with a pulsing
 * placeholder meanwhile; if it cannot load, the author's avatar shows instead.
 */
function FeedPhoto({ src, author, onOpen, sx, natural, more = 0 }: { src: string; author: string; onOpen: () => void; sx: Record<string, unknown>; natural?: boolean; more?: number }) {
  const [state, setState] = useState<"loading" | "shown" | "failed">("loading");
  const [attempt, setAttempt] = useState(0);
  // A single photo fills the card's width: wide ones keep their shape (up to 1.91:1),
  // portrait ones show whole in a square frame with a blurred copy of themselves behind
  const [ratio, setRatio] = useState(4 / 3);
  const shape = natural ? { width: "100%", aspectRatio: String(Math.min(1.91, Math.max(1, ratio))) } : {};
  const url = attempt ? `${src}&r=${attempt}` : src;
  if (state === "failed") {
    return (
      <Box
        onClick={() => {
          setState("loading");
          setAttempt((n) => n + 1);
        }}
        sx={{ ...sx, ...shape, borderRadius: "14px", bgcolor: "action.hover", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 1, cursor: "pointer" }}
      >
        <Person name={author} size={48} />
        <Typography variant="caption" color="text.secondary">
          Photo could not load. Click to try again
        </Typography>
      </Box>
    );
  }
  return (
    <Box onClick={onOpen} sx={{ ...sx, ...shape, position: "relative", borderRadius: "14px", overflow: "hidden", cursor: "zoom-in", bgcolor: "#0f172a", "&:hover img.main": { transform: natural ? "none" : "scale(1.03)" } }}>
      {state === "loading" && <Skeleton variant="rectangular" animation="wave" sx={{ position: "absolute", inset: 0, width: "100%", height: "100%", zIndex: 2 }} />}
      {/* Blurred copy fills the sides when the photo is narrower than the frame */}
      {natural && state === "shown" && <Box component="img" src={url} alt="" aria-hidden sx={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", filter: "blur(24px) brightness(.8)", transform: "scale(1.15)" }} />}
      <Box
        component="img"
        className="main"
        src={url}
        alt=""
        loading="lazy"
        decoding="async"
        onLoad={(e) => {
          const im = e.currentTarget;
          if (im.naturalWidth && im.naturalHeight) setRatio(im.naturalWidth / im.naturalHeight);
          setState("shown");
        }}
        onError={() => setState("failed")}
        sx={{ position: "relative", width: "100%", height: "100%", objectFit: natural ? "contain" : "cover", display: "block", opacity: state === "shown" ? 1 : 0, transition: "opacity .3s ease, transform .35s ease" }}
      />
      {more > 0 && (
        <Box sx={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", bgcolor: "rgba(15,23,42,.55)", color: "white", fontSize: 28, fontWeight: 800 }}>+{more}</Box>
      )}
    </Box>
  );
}

/** Post-shaped placeholders while the feed loads */
function PostSkeletons() {
  return (
    <>
      {[0, 1, 2].map((i) => (
        <Box key={i} sx={{ ...glass, mb: 2, p: 2.25 }}>
          <Stack direction="row" spacing={1.5} alignItems="center">
            <Skeleton variant="circular" width={40} height={40} />
            <Box sx={{ flex: 1 }}>
              <Skeleton width="35%" />
              <Skeleton width="22%" />
            </Box>
          </Stack>
          <Skeleton sx={{ mt: 1.5 }} width="90%" />
          <Skeleton width="65%" />
          {i !== 1 && <Skeleton variant="rounded" height={260} sx={{ mt: 1.5, borderRadius: "14px" }} />}
        </Box>
      ))}
    </>
  );
}

function CommentRow({ c, onAction }: { c: Comment; onAction: () => void }) {
  const hidden = c.status === "HIDDEN";
  return (
    <Stack direction="row" spacing={1.25} sx={{ py: 1, opacity: hidden ? 0.55 : 1 }} alignItems="flex-start">
      <Person name={c.authorName} size={30} />
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography variant="body2">
          <b>{c.authorName}</b>{" "}
          <Typography component="span" variant="caption" color="text.secondary">
            {ROLE[c.authorRole] ?? c.authorRole} · {when(c.createdAt)}
            {c.likeCount ? ` · ${plural(c.likeCount, "like")}` : ""}
            {hidden ? " · hidden" : ""}
          </Typography>
        </Typography>
        <Typography variant="body2" sx={{ whiteSpace: "pre-wrap" }}>
          {c.body}
        </Typography>
      </Box>
      <Tooltip title={hidden ? "Show again" : "Hide this comment"}>
        <IconButton size="small" onClick={onAction} color={hidden ? "primary" : "default"}>
          {hidden ? <ShowIcon fontSize="small" /> : <HideIcon fontSize="small" />}
        </IconButton>
      </Tooltip>
    </Stack>
  );
}

function Empty({ icon, text }: { icon: React.ReactNode; text: string }) {
  return (
    <Box sx={{ ...glass, ...enter(1), p: 6, textAlign: "center", color: "text.secondary" }}>
      <Box sx={{ width: 76, height: 76, mx: "auto", mb: 1.5, borderRadius: "24px", display: "grid", placeItems: "center", bgcolor: "rgba(13,42,92,.06)", "& svg": { fontSize: 36, color: "#94a3b8" } }}>{icon}</Box>
      <Typography fontWeight={700}>{text}</Typography>
    </Box>
  );
}

export type FeedCounts = { live: number; pending: number; reports: number; likes: number; comments: number; enabled: boolean };

export default function FeedPanel({ onCounts }: { onCounts?: (c: FeedCounts) => void }) {
  const theme = useTheme();
  const { can } = usePermissions();
  const [data, setData] = useState<{ settings: Settings; counts: { pending: number; reports: number }; pending: Post[]; reports: Report[]; recent: Post[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [words, setWords] = useState("");
  const [saving, setSaving] = useState(false);
  const [tab, setTab] = useState<"pending" | "reports" | "all">("all");
  const [filter, setFilter] = useState<"all" | "live" | "hidden" | "pinned">("all");
  const [q, setQ] = useState("");
  const [viewer, setViewer] = useState<string | null>(null);
  const [picked, setPicked] = useState(false);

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
  // Open on what needs attention first
  useEffect(() => {
    if (!data || picked) return;
    setPicked(true);
    setTab(data.pending.length ? "pending" : data.reports.length ? "reports" : "all");
  }, [data, picked]);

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
    const blockedWords = words
      .split(/[,\n]/)
      .map((w) => w.trim())
      .filter((w) => w.length >= 2);
    const res = await fetch("/api/app-feed", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...settings, blockedWords }) });
    setSaving(false);
    if (res.ok) {
      toast.success("Feed settings saved");
      load();
    } else toast.error((await res.json().catch(() => ({}))).error || "Could not save");
  };

  const posts = useMemo(() => {
    const t = q.trim().toLowerCase();
    return (data?.recent ?? []).filter(
      (p) =>
        (filter === "all" || (filter === "live" && p.status === "PUBLISHED") || (filter === "hidden" && p.status === "HIDDEN") || (filter === "pinned" && p.pinned)) &&
        (!t || `${p.author.name} ${p.body}`.toLowerCase().includes(t))
    );
  }, [data, filter, q]);

  const stats = useMemo(() => {
    const r = data?.recent ?? [];
    return {
      live: r.filter((p) => p.status === "PUBLISHED").length,
      likes: r.reduce((n, p) => n + p.likeCount, 0),
      comments: r.reduce((n, p) => n + p.commentCount, 0),
    };
  }, [data]);

  useEffect(() => {
    if (data) onCounts?.({ ...stats, pending: data.counts.pending, reports: data.counts.reports, enabled: data.settings.enabled });
  }, [data, stats, onCounts]);

  const toggle = (key: keyof Omit<Settings, "blockedWords">, title: string, detail: string) =>
    settings && (
      <Stack direction="row" spacing={1.5} alignItems="flex-start" sx={{ py: 1.25 }}>
        <Box sx={{ flex: 1 }}>
          <Typography sx={{ fontWeight: 700, fontSize: 14.5 }}>{title}</Typography>
          <Typography variant="body2" color="text.secondary">
            {detail}
          </Typography>
        </Box>
        <Switch checked={settings[key]} onChange={(e) => setSettings({ ...settings, [key]: e.target.checked })} />
      </Stack>
    );

  return (
    <Box>
      {error && <AppServiceError error={error} onRetry={load} />}
      {!data && !error && (
        <Box sx={{ display: "grid", gap: 3, gridTemplateColumns: { xs: "1fr", lg: "minmax(0, 700px) 320px" }, justifyContent: "center", alignItems: "start" }}>
          <Box sx={{ ...glass, p: 2.5, order: 2 }}>
            <Skeleton width="40%" height={32} />
            {[0, 1, 2].map((i) => (
              <Box key={i} sx={{ py: 1.25 }}>
                <Skeleton width="60%" />
                <Skeleton width="85%" />
              </Box>
            ))}
            <Skeleton variant="rounded" height={36} sx={{ mt: 2 }} />
          </Box>
          <Box sx={{ order: 1, width: "100%", maxWidth: 700, mx: "auto" }}>
            <Skeleton variant="rounded" height={48} sx={{ mb: 2, borderRadius: "16px" }} />
            <PostSkeletons />
          </Box>
        </Box>
      )}

      {data && settings && (
        <Box sx={{ display: "grid", gap: 3, gridTemplateColumns: { xs: "1fr", lg: "minmax(0, 700px) 320px" }, justifyContent: "center", alignItems: "start" }}>
          {/* Settings */}
          <Box sx={{ ...glass, ...enter(2), p: 2.5, order: 2, position: { lg: "sticky" }, top: { lg: 96 } }}>
            <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 0.5 }}>
              <Typography sx={label}>Feed settings</Typography>
              <Chip size="small" label={settings.enabled ? "Feed on" : "Feed off"} color={settings.enabled ? "success" : "default"} variant={settings.enabled ? "filled" : "outlined"} />
            </Stack>
            {!settings.enabled && (
              <Alert severity="info" sx={{ my: 1 }}>
                The feed is off. Turn it on when the school is ready; teachers can then post and review from the app.
              </Alert>
            )}
            {toggle("enabled", "Feed is on", "Students, parents and teachers see the feed in the app.")}
            <Divider />
            {toggle("studentPostsNeedApproval", "Approve students' posts", "A teacher checks each student's post before others see it.")}
            <Divider />
            {toggle("parentsCanComment", "Parents can comment", "Otherwise parents can only like posts.")}
            <TextField
              fullWidth
              multiline
              minRows={2}
              size="small"
              label="Extra blocked words"
              placeholder="Comma separated"
              value={words}
              onChange={(e) => setWords(e.target.value)}
              helperText="Common abusive words in English, Urdu and Roman Urdu are already blocked."
              sx={{ mt: 2, "& .MuiOutlinedInput-root": { borderRadius: "12px", bgcolor: "rgba(255,255,255,.7)" } }}
            />
            <Button fullWidth variant="contained" startIcon={<SaveIcon />} onClick={save} disabled={saving || !can(Permission.MANAGE_SETTINGS)} sx={{ mt: 2, borderRadius: "12px", fontWeight: 800, height: 44 }}>
              Save settings
            </Button>
            {!can(Permission.MANAGE_SETTINGS) && (
              <Typography variant="caption" color="text.secondary" component="div" sx={{ mt: 1 }}>
                Only staff who manage settings can change these.
              </Typography>
            )}
          </Box>

          {/* Posts */}
          <Box sx={{ minWidth: 0, order: 1, width: "100%", maxWidth: 700, mx: "auto" }}>
            <Box sx={{ ...glass, ...enter(1), mb: 2, px: 1, borderRadius: "16px" }}>
              <Tabs value={tab} onChange={(_, v) => setTab(v)} variant="fullWidth" sx={{ "& .MuiTab-root": { fontWeight: 800, textTransform: "none", fontSize: 14.5 }, "& .MuiTabs-indicator": { height: 3, borderRadius: 3 } }}>
                <Tab value="pending" label={<Badge color="warning" badgeContent={data.pending.length} sx={{ pr: data.pending.length ? 1.5 : 0 }}>Waiting</Badge>} />
                <Tab value="reports" label={<Badge color="error" badgeContent={data.reports.length} sx={{ pr: data.reports.length ? 1.5 : 0 }}>Reports</Badge>} />
                <Tab value="all" label="All posts" />
              </Tabs>
            </Box>

            {tab === "pending" &&
              (data.pending.length === 0 ? (
                <Empty icon={<ApproveIcon />} text="Nothing waiting for approval." />
              ) : (
                data.pending.map((p) => (
                  <PostCard
                    key={p.id}
                    post={p}
                    onPhoto={setViewer}
                    actions={
                      <>
                        <Button size="small" variant="contained" color="success" startIcon={<ApproveIcon />} onClick={() => act("posts", p.id, "approve", "Published")}>
                          Approve
                        </Button>
                        <Button size="small" color="inherit" startIcon={<HideIcon />} onClick={() => act("posts", p.id, "hide", "Not published")}>
                          Don&apos;t publish
                        </Button>
                      </>
                    }
                  />
                ))
              ))}

            {tab === "reports" &&
              (data.reports.length === 0 ? (
                <Empty icon={<FlagIcon />} text="Nothing reported." />
              ) : (
                data.reports.map((r) => (
                  <Box key={r.id} sx={{ ...glass, mb: 2, overflow: "hidden" }}>
                    <Box sx={{ p: 2.25 }}>
                      <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1.5 }}>
                        <FlagIcon color="error" fontSize="small" />
                        <Typography variant="body2" color="text.secondary">
                          {r.targetType === "POST" ? "Post" : "Comment"} reported by <b>{r.reporterName}</b> · {when(r.createdAt)}
                        </Typography>
                        <Box sx={{ flex: 1 }} />
                        <Chip size="small" color="error" variant="outlined" label={r.reason} />
                      </Stack>
                      {r.preview && (
                        <Stack direction="row" spacing={1.25} sx={{ p: 1.5, borderRadius: "12px", bgcolor: alpha(theme.palette.error.main, 0.04), border: "1px solid", borderColor: alpha(theme.palette.error.main, 0.15) }}>
                          <Person name={r.preview.authorName} size={32} />
                          <Box>
                            <Typography sx={{ fontWeight: 700 }}>{r.preview.authorName}</Typography>
                            <Typography sx={{ whiteSpace: "pre-wrap" }}>{r.preview.body}</Typography>
                          </Box>
                        </Stack>
                      )}
                    </Box>
                    <Divider />
                    <Stack direction="row" spacing={1} sx={{ px: 1.5, py: 1 }}>
                      <Button size="small" variant="contained" color="error" startIcon={<HideIcon />} onClick={() => act("reports", r.id, "hide", "Hidden")}>
                        Hide it
                      </Button>
                      <Button size="small" color="inherit" onClick={() => act("reports", r.id, "dismiss", "Report dismissed")}>
                        Nothing wrong
                      </Button>
                    </Stack>
                  </Box>
                ))
              ))}

            {tab === "all" && (
              <>
                <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ mb: 2 }} alignItems={{ sm: "center" }}>
                  <ToggleButtonGroup size="small" exclusive value={filter} onChange={(_, v) => v && setFilter(v)} sx={{ bgcolor: "rgba(255,255,255,.7)", borderRadius: "12px", "& .MuiToggleButton-root": { border: 0, px: 1.75, fontWeight: 700, textTransform: "none", borderRadius: "10px !important", m: 0.25 }, "& .Mui-selected": { bgcolor: "white !important", boxShadow: "0 2px 8px rgba(13,42,92,.12)", color: "primary.main" } }}>
                    <ToggleButton value="all">All</ToggleButton>
                    <ToggleButton value="live">Live</ToggleButton>
                    <ToggleButton value="pinned">Pinned</ToggleButton>
                    <ToggleButton value="hidden">Hidden</ToggleButton>
                  </ToggleButtonGroup>
                  <TextField
                    size="small"
                    placeholder="Search posts or people"
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                    sx={{ flex: 1, "& .MuiOutlinedInput-root": { borderRadius: "12px", bgcolor: "rgba(255,255,255,.7)" } }}
                    InputProps={{ startAdornment: <InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment> }}
                  />
                </Stack>
                {posts.length === 0 ? (
                  <Empty icon={<FeedIcon />} text={data.recent.length ? "No post matches." : "No posts yet."} />
                ) : (
                  posts.map((p) => (
                    <PostCard
                      key={p.id}
                      post={p}
                      onPhoto={setViewer}
                      actions={
                        <>
                          {p.status === "PUBLISHED" && (
                            <Button size="small" color="inherit" startIcon={p.pinned ? <PinIcon /> : <PinOutlineIcon />} onClick={() => act("posts", p.id, p.pinned ? "unpin" : "pin", p.pinned ? "Unpinned" : "Pinned to the top")}>
                              {p.pinned ? "Unpin" : "Pin to top"}
                            </Button>
                          )}
                          {p.status === "PUBLISHED" && (
                            <Button size="small" color="inherit" startIcon={<CommentsOffIcon />} onClick={() => act("posts", p.id, p.commentsOff ? "comments-on" : "comments-off", p.commentsOff ? "Comments turned on" : "Comments turned off")}>
                              {p.commentsOff ? "Turn comments on" : "Turn comments off"}
                            </Button>
                          )}
                          <Box sx={{ flex: 1 }} />
                          {p.status === "PUBLISHED" ? (
                            <Button size="small" color="error" startIcon={<HideIcon />} onClick={() => act("posts", p.id, "hide", "Hidden from the app")}>
                              Hide post
                            </Button>
                          ) : p.status === "HIDDEN" ? (
                            <Button size="small" color="primary" startIcon={<ShowIcon />} onClick={() => act("posts", p.id, "unhide", "Live again")}>
                              Show again
                            </Button>
                          ) : null}
                        </>
                      }
                    />
                  ))
                )}
              </>
            )}
          </Box>
        </Box>
      )}

      <Dialog open={!!viewer} onClose={() => setViewer(null)} maxWidth="lg" PaperProps={{ sx: { bgcolor: "transparent", boxShadow: "none", border: "none", position: "relative" } }}>
        {viewer && (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={viewer} alt="" style={{ maxWidth: "90vw", maxHeight: "85vh", borderRadius: 14, display: "block" }} />
            <IconButton onClick={() => setViewer(null)} sx={{ position: "absolute", top: 8, right: 8, bgcolor: "rgba(0,0,0,0.5)", color: "#fff", "&:hover": { bgcolor: "rgba(0,0,0,0.7)" } }}>
              <CloseIcon />
            </IconButton>
          </>
        )}
      </Dialog>
    </Box>
  );
}
