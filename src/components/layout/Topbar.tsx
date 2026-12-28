"use client";
import { useBrand } from "@/hooks/useBrand";

import React, { useState, useEffect, useCallback } from "react";
import {
  AppBar,
  Toolbar,
  IconButton,
  Typography,
  Box,
  Avatar,
  Menu,
  MenuItem,
  Tooltip,
  Badge,
  Divider,
  ListItemIcon,
  Select,
  Popover,
  List,
  ListItem,
  ListItemText,
  ListItemAvatar,
  Button,
  Chip,
  CircularProgress,
  useScrollTrigger,
} from "@mui/material";
import { keyframes } from "@mui/material/styles";
import {
  Menu as MenuIcon,
  ArrowBack as BackIcon,
  MenuOpen as MenuOpenIcon,
  Notifications as NotificationsIcon,
  Logout as LogoutIcon,
  Person as PersonIcon,
  Settings as SettingsIcon,
  Translate as TranslateIcon,
  PersonAdd as PersonAddIcon,
  CheckCircle as CheckCircleIcon,
  Close as CloseIcon,
  DoneAll as DoneAllIcon,
  School as SchoolIcon,
  EventNote as EventNoteIcon,
  Refresh as RefreshIcon,
} from "@mui/icons-material";
import { signOut } from "next-auth/react";
import { useRouter, usePathname } from "next/navigation";
import { backTarget } from "./backTo";
import { useTranslation } from "react-i18next";
import UserAvatar from "@/components/common/UserAvatar";
import { useAppDispatch, useAppSelector } from "@/store";
import {
  toggleSidebar,
  toggleSidebarCollapse,
  setLanguage,
} from "@/store/uiSlice";
import GlobalSearch from "@/components/common/GlobalSearch";
import SessionSwitcher from "./SessionSwitcher";
import ThemePicker from "./ThemePicker";
import { refreshPage } from "@/lib/page-refresh";
import { useAppAccessRequests } from "./useAppAccessRequests";
import { hasPermission as canDo, Permission as Perm } from "@/lib/permissions";

const drawerWidth = 280;
const collapsedDrawerWidth = 72;

const fadeDown = keyframes`
  from { opacity: 0; transform: translateY(-8px); }
  to   { opacity: 1; transform: translateY(0); }
`;
const spin = keyframes`
  from { transform: rotate(0); }
  to   { transform: rotate(360deg); }
`;
// Bell rings briefly every few seconds while there are unread notifications
const ring = keyframes`
  0%, 86%, 100% { transform: rotate(0); }
  88% { transform: rotate(14deg); }
  90% { transform: rotate(-12deg); }
  92% { transform: rotate(9deg); }
  94% { transform: rotate(-6deg); }
  96% { transform: rotate(3deg); }
`;

// Page titles for the top bar, by URL segment
const SEGMENT_LABELS: Record<string, string> = {
  dashboard: "Dashboard",
  students: "Students",
  admission: "Admission",
  edit: "Edit",
  teachers: "Teachers",
  "experience-letter": "Experience Letter",
  salary: "Salaries",
  salaries: "Salaries",
  slip: "Salary Slip",
  classes: "Classes",
  sections: "Sections",
  subjects: "Subjects",
  sessions: "Academic Sessions",
  fees: "Fees",
  vouchers: "Fee Vouchers",
  payments: "Payments",
  structure: "Fee Structure",
  receipts: "Receipt",
  finance: "Finance",
  attendance: "Attendance",
  exams: "Examinations",
  marks: "Enter Marks",
  results: "Results",
  timetable: "Timetable",
  complaints: "Complaints",
  messaging: "Messaging",
  reports: "Reports",
  users: "Users",
  permissions: "Permissions",
  logs: "Transaction Logs",
  settings: "Settings",
  profile: "My Profile",
  certificates: "Certificates",
  import: "Bulk Import",
  promote: "Promotions",
  rules: "Result Rules",
  "app-access": "App Access",
  "app-notices": "App Notices",
  "app-feed": "App Feed",
  "school-app": "School App",
  "app-network": "Other Schools",
  "app-learning": "App Learning",
  "app-payments": "App Payments",
  "cloud-sync": "Cloud Sync",
};

function pageCrumbs(pathname: string | null): string[] {
  const parts = (pathname ?? "").split("/").filter(Boolean);
  const labels = parts.map((p) => SEGMENT_LABELS[p] ?? (p.length > 20 || /\d/.test(p) ? "Details" : p.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())));
  return labels.filter((l, i) => l !== labels[i - 1]);
}

const iconBtnSx = {
  color: "#fff",
  bgcolor: "rgba(255,255,255,0.08)",
  border: "1px solid rgba(255,255,255,0.1)",
  transition: "transform .2s ease, background-color .2s ease",
  "&:hover": { bgcolor: "rgba(255,255,255,0.18)", transform: "translateY(-2px)" },
};

interface UIState {
  sidebarOpen: boolean;
  sidebarCollapsed: boolean;
  language: "en" | "ur";
}

interface AuthState {
  user: {
    id: string;
    email: string;
    name: string;
    role: string;
    avatar?: string;
  } | null;
}

interface Notification {
  id: string;
  type: string;
  title: string;
  message: string;
  data?: any;
  isRead: boolean;
  createdAt: string;
  sentBy?: {
    id: string;
    name: string;
    avatar?: string;
  };
}

export default function Topbar() {
  const brandInfo = useBrand();
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { t, i18n } = useTranslation("common");
  const { sidebarOpen, sidebarCollapsed, language } = useAppSelector(
    (state) => state.ui as UIState
  );
  const { user } = useAppSelector((state) => state.auth as AuthState);
  const pathname = usePathname();
  // A page reached from another page: Back to it, in the same place on every page
  const back = backTarget(pathname);
  const crumbs = pageCrumbs(pathname);
  const scrolled = useScrollTrigger({ disableHysteresis: true, threshold: 8 });
  const [today, setToday] = useState("");
  const [spinning, setSpinning] = useState(false);
  useEffect(() => {
    setToday(new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" }));
  }, []);

  const [anchorEl, setAnchorEl] = React.useState<null | HTMLElement>(null);
  const open = Boolean(anchorEl);

  // Notification state
  const [notificationAnchor, setNotificationAnchor] =
    useState<null | HTMLElement>(null);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loadingNotifications, setLoadingNotifications] = useState(false);
  const notificationOpen = Boolean(notificationAnchor);

  // Mobile app access requests waiting for approval (App Access page)
  const canApprove = !!user?.role && canDo(user.role, Perm.UPDATE_STUDENT, (user as { permissions?: string[] }).permissions);
  const accessRequests = useAppAccessRequests(canApprove, () => router.push("/app-access"));
  const bellCount = unreadCount + (accessRequests.length ? 1 : 0);

  // Fetch notifications
  const fetchNotifications = useCallback(async () => {
    try {
      setLoadingNotifications(true);
      const res = await fetch("/api/notifications?limit=20");
      if (res.ok) {
        const data = await res.json();
        setNotifications(data.notifications || []);
        setUnreadCount(data.unreadCount || 0);
      }
    } catch (error) {
      console.error("Failed to fetch notifications:", error);
    } finally {
      setLoadingNotifications(false);
    }
  }, []);

  // Initial fetch and polling
  useEffect(() => {
    fetchNotifications();
    // Poll every 30 seconds
    const interval = setInterval(fetchNotifications, 30000);
    // The desktop app announces live news (attendance marked, leave...) at once
    const now = () => fetchNotifications();
    window.addEventListener("campusly:notifications-changed", now);
    return () => {
      clearInterval(interval);
      window.removeEventListener("campusly:notifications-changed", now);
    };
  }, [fetchNotifications]);

  const handleNotificationOpen = (event: React.MouseEvent<HTMLElement>) => {
    setNotificationAnchor(event.currentTarget);
    fetchNotifications();
  };

  const handleNotificationClose = () => {
    setNotificationAnchor(null);
  };

  const handleMarkAsRead = async (id: string) => {
    try {
      await fetch(`/api/notifications/${id}`, { method: "PUT" });
      // Remove from list after marking as read
      setNotifications((prev) => prev.filter((n) => n.id !== id));
      setUnreadCount((prev) => Math.max(0, prev - 1));
    } catch (error) {
      console.error("Failed to mark notification as read:", error);
    }
  };

  const handleDeleteNotification = async (id: string) => {
    try {
      await fetch(`/api/notifications/${id}`, { method: "DELETE" });
      setNotifications((prev) => prev.filter((n) => n.id !== id));
      const notification = notifications.find((n) => n.id === id);
      if (notification && !notification.isRead) {
        setUnreadCount((prev) => Math.max(0, prev - 1));
      }
    } catch (error) {
      console.error("Failed to delete notification:", error);
    }
  };

  const handleMarkAllAsRead = async () => {
    try {
      await fetch("/api/notifications/read-all", { method: "POST" });
      setNotifications([]);
      setUnreadCount(0);
    } catch (error) {
      console.error("Failed to mark all as read:", error);
    }
  };

  const getNotificationIcon = (type: string) => {
    switch (type) {
      case "STUDENT_REGISTERED":
        return <PersonAddIcon sx={{ color: "#4caf50" }} />;
      case "ATTENDANCE_MARKED":
      case "ATTENDANCE":
        return <EventNoteIcon sx={{ color: "#2196f3" }} />;
      case "FEE_GENERATED":
      case "FEE_DUE":
        return <SchoolIcon sx={{ color: "#ff9800" }} />;
      default:
        return <NotificationsIcon sx={{ color: "#9e9e9e" }} />;
    }
  };

  const formatTimeAgo = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return "Just now";
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    return date.toLocaleDateString();
  };

  const handleMenuOpen = (event: React.MouseEvent<HTMLElement>) => {
    setAnchorEl(event.currentTarget);
  };

  const handleMenuClose = () => {
    setAnchorEl(null);
  };

  const handleProfile = () => {
    handleMenuClose();
    router.push("/profile");
  };

  const handleSettings = () => {
    handleMenuClose();
    router.push("/settings");
  };

  const handleLogout = async () => {
    handleMenuClose();
    await signOut({ redirect: true, callbackUrl: "/login" });
  };

  const handleLanguageChange = (lang: "en" | "ur") => {
    // The theme provider applies it: direction, translations, remembered on this computer
    dispatch(setLanguage(lang));
    i18n.changeLanguage(lang);
  };

  const currentDrawerWidth = sidebarCollapsed
    ? collapsedDrawerWidth
    : drawerWidth;

  return (
    <AppBar
      position="fixed"
      sx={{
        width: sidebarOpen ? `calc(100% - ${currentDrawerWidth}px)` : "100%",
        ml: sidebarOpen ? `${currentDrawerWidth}px` : 0,
        background: scrolled ? "var(--bar-solid)" : "linear-gradient(90deg, var(--bar-from) 0%, var(--bar-to) 100%)",
        backdropFilter: "blur(12px)",
        borderBottom: "1px solid rgba(255,255,255,0.08)",
        boxShadow: scrolled ? "0 8px 24px rgba(0,0,0,0.25)" : "none",
        transition: "width .3s cubic-bezier(.2,.8,.2,1), margin .3s cubic-bezier(.2,.8,.2,1), background .3s ease, box-shadow .3s ease",
        animation: `${fadeDown} .45s ease both`,
      }}
    >
      <Toolbar sx={{ justifyContent: "space-between", minHeight: { xs: 64, md: 68 }, gap: 1 }}>
        {/* Left Side */}
        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
          <Tooltip title={sidebarOpen ? "Hide Sidebar" : "Show Sidebar"}>
            <IconButton onClick={() => dispatch(toggleSidebar())} sx={iconBtnSx}>
              <MenuIcon />
            </IconButton>
          </Tooltip>
          {sidebarOpen && (
            <Tooltip title={sidebarCollapsed ? "Expand" : "Collapse"}>
              <IconButton onClick={() => dispatch(toggleSidebarCollapse())} sx={iconBtnSx}>
                <MenuOpenIcon
                  sx={{ transition: "transform .35s ease", transform: sidebarCollapsed ? "rotate(180deg)" : "none" }}
                />
              </IconButton>
            </Tooltip>
          )}
          {back && (
            <Tooltip title={`Back to ${back.label}`}>
              <Box
                component="button"
                type="button"
                onClick={() => router.push(back.href)}
                sx={{
                  ml: 1,
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 0.75,
                  height: 38,
                  px: { xs: 1.1, md: 1.6 },
                  borderRadius: "12px",
                  border: "1px solid rgba(255,255,255,0.22)",
                  bgcolor: "rgba(255,255,255,0.12)",
                  color: "#fff",
                  font: "inherit",
                  fontSize: 13.5,
                  fontWeight: 700,
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                  transition: "background .2s, transform .2s",
                  animation: `${fadeDown} .35s ease both`,
                  "&:hover": { bgcolor: "rgba(255,255,255,0.2)", "& svg": { transform: "translateX(-2px)" } },
                  "&:active": { transform: "scale(0.97)" },
                  "& svg": { fontSize: 18, transition: "transform .2s" },
                }}
              >
                <BackIcon />
                <Box component="span" sx={{ display: { xs: "none", md: "inline" } }}>
                  Back to {back.label}
                </Box>
              </Box>
            </Tooltip>
          )}
          <Box sx={{ ml: 1.5, display: { xs: "none", sm: "block" }, minWidth: 0 }}>
            <Box key={pathname} sx={{ animation: `${fadeDown} .35s ease both` }}>
              <Typography sx={{ fontWeight: 800, fontSize: "1.08rem", lineHeight: 1.2, color: "#fff" }} noWrap>
                {crumbs.length ? crumbs[crumbs.length - 1] : brandInfo.otherName || "Al-Huda Public School and College Meithakheil"}
              </Typography>
              <Typography sx={{ fontSize: "0.72rem", color: "rgba(255,255,255,0.65)" }} noWrap>
                {crumbs.length > 1 ? crumbs.slice(0, -1).join("  ›  ") : today}
              </Typography>
            </Box>
          </Box>
        </Box>

        {/* Center - Global Search */}
        <Box
          sx={{
            display: { xs: "none", md: "flex" },
            flex: 1,
            justifyContent: "center",
            maxWidth: 500,
            mx: 2,
          }}
        >
          <GlobalSearch />
        </Box>

        {/* Right Side */}
        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
          {/* Academic session switcher */}
          <SessionSwitcher />

          {/* Load this page's data again (F5 / Ctrl+R do the same) */}
          <Tooltip title="Refresh this page (F5)">
            <IconButton
              onClick={() => {
                setSpinning(true);
                refreshPage();
                setTimeout(() => setSpinning(false), 700);
              }}
              sx={iconBtnSx}
            >
              <RefreshIcon sx={{ animation: spinning ? `${spin} .7s ease` : undefined }} />
            </IconButton>
          </Tooltip>

          {/* Colour theme */}
          <ThemePicker buttonSx={iconBtnSx} />

          {/* Language Switcher */}
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              backgroundColor: "rgba(255,255,255,0.08)",
              border: "1px solid rgba(255,255,255,0.1)",
              borderRadius: 2,
              px: 1,
              py: 0.5,
              transition: "background-color .2s ease",
              "&:hover": { backgroundColor: "rgba(255,255,255,0.16)" },
            }}
          >
            <TranslateIcon sx={{ color: "#fff", fontSize: 20, mr: 1 }} />
            <Select
              value={language}
              onChange={(e) =>
                handleLanguageChange(e.target.value as "en" | "ur")
              }
              size="small"
              variant="standard"
              disableUnderline
              sx={{
                fontSize: "0.875rem",
                color: "#fff",
                "& .MuiSelect-select": {
                  py: 0,
                  pr: 3,
                },
                "& .MuiSelect-icon": {
                  color: "#fff",
                },
              }}
            >
              <MenuItem value="en">English</MenuItem>
              <MenuItem value="ur">اردو</MenuItem>
            </Select>
          </Box>

          {/* Notifications */}
          <Tooltip title="Notifications">
            <IconButton onClick={handleNotificationOpen} sx={iconBtnSx}>
              <Badge
                badgeContent={bellCount}
                color="error"
                sx={{ "& .MuiBadge-badge": { fontWeight: 700, boxShadow: "0 0 0 2px var(--bar-from)" } }}
              >
                <NotificationsIcon
                  sx={{ transformOrigin: "50% 10%", animation: bellCount > 0 ? `${ring} 4s ease-in-out infinite` : "none" }}
                />
              </Badge>
            </IconButton>
          </Tooltip>

          {/* User Menu */}
          <Tooltip title="Account">
            <IconButton
              onClick={handleMenuOpen}
              sx={{
                p: "2px",
                ml: 0.5,
                background: "linear-gradient(135deg, var(--accent), var(--accent-2))",
                transition: "transform .25s ease, box-shadow .25s ease",
                "&:hover": { transform: "scale(1.07)", boxShadow: "0 0 0 4px rgba(255,200,87,0.25)" },
              }}
            >
              <UserAvatar src={user?.avatar} name={user?.name} size={38} sx={{ border: "2px solid var(--bar-from)" }} />
            </IconButton>
          </Tooltip>
        </Box>
      </Toolbar>

      {/* User Dropdown Menu */}
      <Menu
        anchorEl={anchorEl}
        open={open}
        onClose={handleMenuClose}
        transformOrigin={{ horizontal: "right", vertical: "top" }}
        anchorOrigin={{ horizontal: "right", vertical: "bottom" }}
        slotProps={{
          paper: {
            sx: {
              mt: 1.5,
              minWidth: 240,
              overflow: "hidden",
              boxShadow: "0 16px 40px rgba(11,31,71,0.22)",
              borderRadius: 3,
              "& .MuiMenuItem-root": { py: 1.1, transition: "padding-left .2s ease", "&:hover": { pl: 2.75 } },
            },
          },
        }}
      >
        <Box sx={{ px: 2, py: 1.75, mt: -1, background: "linear-gradient(120deg, var(--bar-from), var(--primary))", color: "#fff" }}>
          <Typography variant="subtitle1" fontWeight={700}>
            {user?.name || "User"}
          </Typography>
          <Typography variant="body2" sx={{ opacity: 0.8 }}>
            {user?.email || "user@email.com"}
          </Typography>
          <Typography
            variant="caption"
            sx={{
              backgroundColor: "rgba(255,255,255,0.18)",
              color: "#fff",
              px: 1,
              py: 0.25,
              borderRadius: 1,
              display: "inline-block",
              mt: 0.5,
            }}
          >
            {user?.role?.replace("_", " ") || "User"}
          </Typography>
        </Box>
        <Divider />
        <MenuItem onClick={handleProfile}>
          <ListItemIcon>
            <PersonIcon fontSize="small" />
          </ListItemIcon>
          {t("common.profile")}
        </MenuItem>
        <MenuItem onClick={handleSettings}>
          <ListItemIcon>
            <SettingsIcon fontSize="small" />
          </ListItemIcon>
          {t("common.settings")}
        </MenuItem>
        <Divider />
        <MenuItem onClick={handleLogout} sx={{ color: "error.main" }}>
          <ListItemIcon>
            <LogoutIcon fontSize="small" color="error" />
          </ListItemIcon>
          {t("common.logout")}
        </MenuItem>
      </Menu>

      {/* Notifications Popover */}
      <Popover
        open={notificationOpen}
        anchorEl={notificationAnchor}
        onClose={handleNotificationClose}
        anchorOrigin={{
          vertical: "bottom",
          horizontal: "right",
        }}
        transformOrigin={{
          vertical: "top",
          horizontal: "right",
        }}
        slotProps={{
          paper: {
            sx: {
              mt: 1.5,
              width: 380,
              maxHeight: 500,
              borderRadius: 2,
              boxShadow: "0 4px 20px rgba(0,0,0,0.15)",
            },
          },
        }}
      >
        {/* Header */}
        <Box
          sx={{
            p: 2,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderBottom: "1px solid",
            borderColor: "divider",
            position: "sticky",
            top: 0,
            bgcolor: "background.paper",
            zIndex: 1,
          }}
        >
          <Typography variant="h6" fontWeight={600}>
            Notifications
            {unreadCount > 0 && (
              <Chip
                label={unreadCount}
                size="small"
                color="error"
                sx={{ ml: 1, height: 20, fontSize: "0.75rem" }}
              />
            )}
          </Typography>
          {notifications.length > 0 && (
            <Tooltip title="Mark all as read & clear">
              <IconButton size="small" onClick={handleMarkAllAsRead}>
                <DoneAllIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          )}
        </Box>

        {/* Notification List */}
        <Box sx={{ maxHeight: 400, overflow: "auto" }}>
          {accessRequests.length > 0 && (
            <ListItem
              onClick={() => {
                handleNotificationClose();
                router.push("/app-access");
              }}
              sx={{ cursor: "pointer", bgcolor: "#fff7e6", borderBottom: "1px solid", borderColor: "divider", "&:hover": { bgcolor: "#ffefcc" }, py: 1.5 }}
            >
              <ListItemText
                primary={`${accessRequests.length} app access request${accessRequests.length === 1 ? "" : "s"} waiting`}
                secondary={`${accessRequests
                  .slice(0, 3)
                  .map((r) => r.user.name)
                  .join(", ")}${accessRequests.length > 3 ? " and more" : ""}. Click to review.`}
                primaryTypographyProps={{ fontWeight: 700, fontSize: 14 }}
                secondaryTypographyProps={{ fontSize: 12.5 }}
              />
            </ListItem>
          )}
          {loadingNotifications && notifications.length === 0 ? (
            <Box sx={{ display: "flex", justifyContent: "center", p: 4 }}>
              <CircularProgress size={24} />
            </Box>
          ) : notifications.length === 0 && accessRequests.length === 0 ? (
            <Box sx={{ textAlign: "center", py: 6, px: 2 }}>
              <NotificationsIcon
                sx={{ fontSize: 48, color: "text.disabled", mb: 1 }}
              />
              <Typography color="text.secondary">No notifications</Typography>
            </Box>
          ) : (
            <List sx={{ p: 0 }}>
              {notifications.map((notification, index) => (
                <React.Fragment key={notification.id}>
                  <ListItem
                    sx={{
                      bgcolor: notification.isRead
                        ? "transparent"
                        : "action.hover",
                      "&:hover": {
                        bgcolor: "action.selected",
                      },
                      alignItems: "flex-start",
                      py: 1.5,
                    }}
                    secondaryAction={
                      <IconButton
                        edge="end"
                        size="small"
                        onClick={() =>
                          handleDeleteNotification(notification.id)
                        }
                        sx={{ opacity: 0.6, "&:hover": { opacity: 1 } }}
                      >
                        <CloseIcon fontSize="small" />
                      </IconButton>
                    }
                  >
                    <ListItemAvatar sx={{ minWidth: 44 }}>
                      <Avatar
                        sx={{
                          width: 36,
                          height: 36,
                          bgcolor: "transparent",
                        }}
                      >
                        {getNotificationIcon(notification.type)}
                      </Avatar>
                    </ListItemAvatar>
                    <ListItemText
                      primaryTypographyProps={{ component: "div" }}
                      secondaryTypographyProps={{ component: "div" }}
                      primary={
                        <Typography
                          variant="body2"
                          fontWeight={notification.isRead ? 400 : 600}
                          sx={{ pr: 3 }}
                        >
                          {notification.title}
                        </Typography>
                      }
                      secondary={
                        <Box>
                          <Typography
                            variant="caption"
                            color="text.secondary"
                            sx={{
                              display: "-webkit-box",
                              WebkitLineClamp: 2,
                              WebkitBoxOrient: "vertical",
                              overflow: "hidden",
                            }}
                          >
                            {notification.message}
                          </Typography>
                          <Typography
                            variant="caption"
                            color="text.disabled"
                            sx={{ display: "block", mt: 0.5 }}
                          >
                            {formatTimeAgo(notification.createdAt)}
                          </Typography>
                        </Box>
                      }
                      onClick={() => {
                        if (!notification.isRead) {
                          handleMarkAsRead(notification.id);
                        }
                        // Live news carries the page it is about
                        const path = (notification as { data?: { path?: string } | null }).data?.path;
                        if (path) {
                          handleNotificationClose();
                          router.push(path);
                        }
                      }}
                      sx={{ cursor: "pointer" }}
                    />
                  </ListItem>
                  {index < notifications.length - 1 && (
                    <Divider variant="inset" component="li" />
                  )}
                </React.Fragment>
              ))}
            </List>
          )}
        </Box>
      </Popover>
    </AppBar>
  );
}
