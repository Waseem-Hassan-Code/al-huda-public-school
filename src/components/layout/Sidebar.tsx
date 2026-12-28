"use client";
import { useBrand } from "@/hooks/useBrand";

// App sidebar: school brand, grouped navigation with animated active marker,
// smooth expand/collapse of sub-menus, and the signed-in user at the bottom.

import React from "react";
import {
  Drawer,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Box,
  Typography,
  Tooltip,
  Collapse,
  IconButton,
} from "@mui/material";
import { keyframes } from "@mui/material/styles";
import {
  Dashboard as DashboardIcon,
  People as PeopleIcon,
  School as SchoolIcon,
  Person as PersonIcon,
  Class as ClassIcon,
  Subject as SubjectIcon,
  Payment as PaymentIcon,
  Receipt as ReceiptIcon,
  EventNote as EventNoteIcon,
  AssignmentTurnedIn as AssignmentIcon,
  Grade as GradeIcon,
  Schedule as ScheduleIcon,
  Report as ReportIcon,
  Settings as SettingsIcon,
  ManageAccounts as ManageAccountsIcon,
  History as HistoryIcon,
  ExpandMore,
  Assessment as AssessmentIcon,
  AccountBalance as AccountBalanceIcon,
  Message as MessageIcon,
  CalendarMonth as CalendarMonthIcon,
  AccountBalanceWallet as AccountBalanceWalletIcon,
  Logout as LogoutIcon,
  WorkspacePremium as CertificateIcon,
  TrendingUp as PromoteIcon,
  UploadFile as ImportIcon,
  Gavel as RulesIcon,
  PhoneIphone as AppAccessIcon,
  Campaign as AppNoticesIcon,
  Hub as AppNetworkIcon,
  MenuBook as AppLearningIcon,
  Payments as AppPaymentsIcon,
  CloudUpload as CloudSyncIcon,
} from "@mui/icons-material";
import { useRouter, usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import { useTranslation } from "react-i18next";
import { useAppSelector, useAppDispatch } from "@/store";
import { toggleExpandedMenu } from "@/store/uiSlice";
import { hasPermission, Permission } from "@/lib/permissions";
import { useAppAccessRequests } from "./useAppAccessRequests";
import AppVersion from "./AppVersion";
import { useLeaveRequests } from "./useLeaveRequests";
import { useApplications } from "./useApplications";
import { useNavBadges } from "./useNavBadges";
import { useNewPages } from "./useNewPages";
import { EventBusy as LeaveRequestsIcon, MarkEmailUnread as ApplicationsIcon, Sms as SmsCenterIcon } from "@mui/icons-material";
import UserAvatar from "@/components/common/UserAvatar";

const drawerWidth = 280;
const collapsedDrawerWidth = 72;

const ACCENT = "var(--accent)"; // the theme's accent on the dark menu (lib/app-themes.ts)

const slideIn = keyframes`
  from { opacity: 0; transform: translateX(-14px); }
  to   { opacity: 1; transform: translateX(0); }
`;
const pulse = keyframes`
  0%   { box-shadow: 0 0 0 0 rgba(76, 217, 100, 0.7); }
  70%  { box-shadow: 0 0 0 6px rgba(76, 217, 100, 0); }
  100% { box-shadow: 0 0 0 0 rgba(76, 217, 100, 0); }
`;

// A red count that gently glows, so something new is easy to spot
const badgeGlow = keyframes`
  0%   { box-shadow: 0 0 0 0 rgba(239, 68, 68, 0.65); }
  70%  { box-shadow: 0 0 0 7px rgba(239, 68, 68, 0); }
  100% { box-shadow: 0 0 0 0 rgba(239, 68, 68, 0); }
`;

// Menu items slide in once per page load, not on every navigation
let introPlayed = false;

interface MenuItem {
  text: string;
  icon: React.ReactNode;
  path?: string;
  permission?: Permission;
  children?: MenuItem[];
  /** Group heading shown above this item */
  section?: string;
  /** Number shown next to the item (e.g. requests waiting) */
  badge?: number;
  /** New in the last update and not opened yet: a NEW tag */
  isNew?: boolean;
}

interface UIState {
  sidebarOpen: boolean;
  sidebarCollapsed: boolean;
  expandedMenus: Record<string, boolean>;
}

interface AuthState {
  user: {
    id: string;
    email: string;
    name: string;
    role: string;
    avatar?: string;
    permissions?: string[];
  } | null;
}

export default function Sidebar() {
  // Another school in the online app shows its own name (see lib/web-brand.ts)
  const otherSchool = useBrand().otherName;
  const router = useRouter();
  const pathname = usePathname();
  const dispatch = useAppDispatch();
  const { t } = useTranslation("common");
  const { sidebarOpen, sidebarCollapsed, expandedMenus } = useAppSelector((state) => state.ui as UIState);
  const { user } = useAppSelector((state) => state.auth as AuthState);
  const leaveRequests = useLeaveRequests(!!user?.role && hasPermission(user.role, Permission.VIEW_STUDENTS, user.permissions));
  const applications = useApplications(!!user?.role && hasPermission(user.role, Permission.VIEW_STUDENTS, user.permissions));
  const accessRequests = useAppAccessRequests(!!user?.role && hasPermission(user.role, Permission.UPDATE_STUDENT, user.permissions), () => router.push("/app-access"));
  // Everything else new or waiting (students who signed up, complaints, posts to approve, receipts, app payments)
  const nav = useNavBadges(user?.id, pathname ?? "");
  // Pages from the last "What's new" not opened yet
  const fresh = useNewPages(user?.id, pathname ?? "");
  const [animate] = React.useState(() => !introPlayed);
  // A new logo uploaded in Settings shows here at once
  const [logoVersion, setLogoVersion] = React.useState(0);
  React.useEffect(() => {
    const on = () => setLogoVersion(Date.now());
    window.addEventListener("school-logo-changed", on);
    return () => window.removeEventListener("school-logo-changed", on);
  }, []);
  React.useEffect(() => {
    introPlayed = true;
  }, []);
  // Opening the app on a page far down the menu: bring that item into view once
  const navRef = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    const t = setTimeout(() => {
      const el = navRef.current?.querySelector<HTMLElement>('[data-active="true"]');
      el?.scrollIntoView({ block: "nearest" });
    }, 350);
    return () => clearTimeout(t);
  }, []);

  const menuItems: MenuItem[] = [
    { section: "Overview", text: t("common.dashboard"), icon: <DashboardIcon />, path: "/dashboard", permission: Permission.VIEW_DASHBOARD },
    {
      section: "People",
      text: t("common.students"),
      icon: <SchoolIcon />,
      permission: Permission.VIEW_STUDENTS,
      children: [
        { text: "All Students", icon: <SchoolIcon />, path: "/students", permission: Permission.VIEW_STUDENTS },
        { text: "Certificates", icon: <CertificateIcon />, path: "/students/certificates", permission: Permission.VIEW_STUDENTS },
        { text: "Promotions", icon: <PromoteIcon />, path: "/sessions/promote", permission: Permission.PROMOTE_STUDENT },
        { text: "Bulk Import", icon: <ImportIcon />, path: "/students/import", permission: Permission.CREATE_STUDENT },
      ],
    },
    {
      text: t("common.teachers"),
      icon: <PersonIcon />,
      permission: Permission.VIEW_TEACHERS,
      children: [
        { text: "Teachers List", icon: <PersonIcon />, path: "/teachers", permission: Permission.VIEW_TEACHERS },
        { text: "Salary Management", icon: <AccountBalanceIcon />, path: "/salary", permission: Permission.MANAGE_TEACHER_SALARY },
      ],
    },
    {
      section: "Academics",
      text: "Academic",
      icon: <ClassIcon />,
      permission: Permission.VIEW_CLASSES,
      children: [
        { text: t("common.classes"), icon: <ClassIcon />, path: "/classes", permission: Permission.VIEW_CLASSES },
        { text: t("common.sections"), icon: <PeopleIcon />, path: "/sections", permission: Permission.VIEW_SECTIONS },
        { text: t("common.subjects"), icon: <SubjectIcon />, path: "/subjects", permission: Permission.VIEW_SUBJECTS },
        { text: "Academic Sessions", icon: <CalendarMonthIcon />, path: "/sessions", permission: Permission.VIEW_ACADEMIC_YEAR },
      ],
    },
    { text: t("common.attendance"), icon: <EventNoteIcon />, path: "/attendance", permission: Permission.VIEW_ATTENDANCE },
    {
      text: t("common.exams"),
      icon: <AssignmentIcon />,
      permission: Permission.VIEW_EXAMS,
      children: [
        { text: "Examinations", icon: <AssignmentIcon />, path: "/exams", permission: Permission.VIEW_EXAMS },
        { text: "Enter Marks", icon: <GradeIcon />, path: "/exams/marks", permission: Permission.ENTER_MARKS },
        { text: t("common.results"), icon: <AssessmentIcon />, path: "/results", permission: Permission.VIEW_RESULTS },
        { text: "Result Rules", icon: <RulesIcon />, path: "/exams/rules", permission: Permission.VIEW_RESULTS },
      ],
    },
    { text: t("common.timetable"), icon: <ScheduleIcon />, path: "/timetable", permission: Permission.VIEW_TIMETABLE },
    {
      section: "Finance",
      text: t("common.fees"),
      icon: <PaymentIcon />,
      permission: Permission.VIEW_FEES,
      children: [
        { text: t("common.feeVouchers"), icon: <ReceiptIcon />, path: "/fees/vouchers", permission: Permission.VIEW_FEES },
        { text: t("common.payments"), icon: <PaymentIcon />, path: "/fees/payments", permission: Permission.VIEW_FEES },
        { text: "Fee Structure", icon: <AccountBalanceIcon />, path: "/fees/structure", permission: Permission.MANAGE_FEE_STRUCTURE },
      ],
    },
    { text: "Finance", icon: <AccountBalanceWalletIcon />, path: "/finance", permission: Permission.VIEW_FINANCE },
    { section: "Communication", text: t("common.complaints"), icon: <ReportIcon />, path: "/complaints", permission: Permission.VIEW_COMPLAINTS },
    // Parents and students write from the mobile app; the office answers here
    { text: "Applications", icon: <ApplicationsIcon />, path: "/applications", permission: Permission.VIEW_STUDENTS, badge: applications },
    { text: "Messaging", icon: <MessageIcon />, path: "/messaging", permission: Permission.SEND_MESSAGES },
    { text: "SMS Center", icon: <SmsCenterIcon />, path: "/sms", permission: Permission.SEND_MESSAGES },
    // Notices, calendar and feed of the mobile app, together on one screen
    { text: "School App", icon: <AppNoticesIcon />, path: "/school-app", permission: Permission.SEND_MESSAGES },
    { text: "Other Schools", icon: <AppNetworkIcon />, path: "/app-network", permission: Permission.SEND_MESSAGES },
    { text: "App Learning", icon: <AppLearningIcon />, path: "/app-learning", permission: Permission.SEND_MESSAGES },
    { text: "App Payments", icon: <AppPaymentsIcon />, path: "/app-payments", permission: Permission.VIEW_FEES },
    { text: "Cloud Sync", icon: <CloudSyncIcon />, path: "/cloud-sync", permission: Permission.MANAGE_SETTINGS },
    { section: "Administration", text: t("common.reports"), icon: <AssessmentIcon />, path: "/reports", permission: Permission.VIEW_REPORTS },
    { text: t("common.users"), icon: <ManageAccountsIcon />, path: "/users", permission: Permission.VIEW_USERS },
    { text: "App Access", icon: <AppAccessIcon />, path: "/app-access", permission: Permission.UPDATE_STUDENT, badge: accessRequests.length },
    { text: "Leave Requests", icon: <LeaveRequestsIcon />, path: "/leave-requests", permission: Permission.VIEW_STUDENTS, badge: leaveRequests?.total ?? 0 },
    { text: "Transaction Logs", icon: <HistoryIcon />, path: "/logs", permission: Permission.VIEW_LOGS },
    { text: t("common.settings"), icon: <SettingsIcon />, path: "/settings", permission: Permission.VIEW_SETTINGS },
  ];

  const allowed = (item: MenuItem) =>
    !item.permission || (!!user?.role && hasPermission(user.role, item.permission, user.permissions));

  const filterMenuItems = (items: MenuItem[]): MenuItem[] =>
    items
      .map((item) =>
        item.children
          ? { ...item, children: filterMenuItems(item.children) }
          : { ...item, badge: item.badge ?? (item.path ? nav[item.path] ?? 0 : 0), isNew: !!item.path && fresh.has(item.path) }
      )
      .filter((item) => (item.children ? item.children.length > 0 : allowed(item)));

  // Section headings move to the first visible item of each group
  const visible = (() => {
    const list = filterMenuItems(menuItems);
    let current: string | undefined;
    let shown: string | undefined;
    return list.map((item) => {
      if (item.section) current = item.section;
      const section = current !== shown ? current : undefined;
      shown = current;
      return { ...item, section };
    });
  })();

  // The most specific menu path that matches the current page (so /teachers/123
  // highlights "Teachers List", and /exams/marks highlights only "Enter Marks")
  const allPaths = visible.flatMap((i) => [i.path, ...(i.children ?? []).map((c) => c.path)]).filter(Boolean) as string[];
  const activePath = allPaths
    .filter((p) => pathname === p || pathname?.startsWith(p + "/"))
    .sort((a, b) => b.length - a.length)[0];
  const isPathActive = (path?: string) => !!path && path === activePath;

  let order = 0;
  const intro = () =>
    animate ? { animation: `${slideIn} 0.38s cubic-bezier(.2,.8,.2,1) both`, animationDelay: `${order++ * 28}ms` } : {};

  const itemSx = (active: boolean, depth: number) => ({
    position: "relative" as const,
    borderRadius: "12px",
    py: depth ? 0.9 : 1.15,
    pl: sidebarCollapsed ? 1.5 : 1.75 + depth * 2.25,
    pr: 1.25,
    minHeight: depth ? 38 : 46,
    justifyContent: sidebarCollapsed ? "center" : "flex-start",
    color: active ? "#fff" : "rgba(255,255,255,0.78)",
    background: active ? "linear-gradient(90deg, rgba(255,255,255,0.18), rgba(255,255,255,0.06))" : "transparent",
    boxShadow: active ? "inset 0 0 0 1px rgba(255,255,255,0.08)" : "none",
    transition: "background-color .25s ease, transform .25s ease, color .2s ease",
    "&::before": {
      content: '""',
      position: "absolute",
      left: 0,
      top: "50%",
      width: 4,
      height: "60%",
      borderRadius: "0 4px 4px 0",
      background: `linear-gradient(180deg, ${ACCENT}, var(--accent-2))`,
      transform: `translateY(-50%) scaleY(${active ? 1 : 0})`,
      transition: "transform .3s cubic-bezier(.2,.8,.2,1)",
    },
    "&:hover": {
      backgroundColor: "rgba(255,255,255,0.09)",
      color: "#fff",
      transform: sidebarCollapsed ? "scale(1.06)" : "translateX(4px)",
      "& .nav-icon": { transform: "scale(1.15)", color: active ? ACCENT : "#fff" },
    },
  });

  const iconSx = (active: boolean, depth: number) => ({
    minWidth: sidebarCollapsed ? 0 : depth ? 32 : 40,
    color: active ? ACCENT : "rgba(255,255,255,0.7)",
    transition: "transform .25s ease, color .2s ease",
    "& svg": { fontSize: depth ? 19 : 22 },
  });

  // Red count: beside the name, or on the icon's corner when the menu is narrow
  const countBadge = (n: number) =>
    n > 0 ? (
      <Box
        component="span"
        sx={{
          ml: sidebarCollapsed ? 0 : 1,
          position: sidebarCollapsed ? "absolute" : "static",
          top: 6,
          right: 8,
          minWidth: 20,
          height: 20,
          px: 0.75,
          borderRadius: "10px",
          bgcolor: "#ef4444",
          color: "#fff",
          fontSize: 11.5,
          fontWeight: 800,
          display: "grid",
          placeItems: "center",
          flexShrink: 0,
          animation: `${badgeGlow} 2.4s ease-out infinite`,
        }}
      >
        {n > 99 ? "99+" : n}
      </Box>
    ) : null;

  // NEW tag: beside the name, or a small dot on the icon when the menu is narrow
  const newTag = (on: boolean) =>
    on ? (
      sidebarCollapsed ? (
        <Box
          component="span"
          sx={{ position: "absolute", left: 10, top: 8, width: 9, height: 9, borderRadius: "50%", background: "linear-gradient(135deg, #fbbf24, #f97316)", boxShadow: "0 0 0 2px var(--nav-mid, #123a85)" }}
        />
      ) : (
        <Box
          component="span"
          sx={{
            ml: 1,
            px: 0.75,
            height: 18,
            borderRadius: "6px",
            display: "inline-grid",
            placeItems: "center",
            flexShrink: 0,
            fontSize: 9.5,
            fontWeight: 900,
            letterSpacing: ".7px",
            color: "#1f1300",
            background: "linear-gradient(135deg, #fcd34d, #fb923c)",
            boxShadow: "0 2px 8px rgba(251, 146, 60, .35)",
          }}
        >
          NEW
        </Box>
      )
    ) : null;

  const renderMenuItem = (item: MenuItem, depth = 0): React.ReactNode => {
    const hasChildren = !!item.children?.length;
    const isActive = isPathActive(item.path);
    const hasActiveChild = hasChildren && item.children!.some((c) => isPathActive(c.path));
    const isOpen = expandedMenus[item.text] ?? hasActiveChild ?? false;
    // A closed group shows the total of what is new inside it
    const inside = hasChildren ? item.children!.reduce((sum, c) => sum + (c.badge ?? 0), 0) : 0;
    const newInside = hasChildren && item.children!.some((c) => c.isNew);

    const heading =
      depth === 0 && item.section ? (
        sidebarCollapsed ? (
          <Box key={`s-${item.section}`} sx={{ mx: 2.5, my: 1.25, borderTop: "1px solid rgba(255,255,255,0.1)" }} />
        ) : (
          <Typography
            key={`s-${item.section}`}
            sx={{
              px: 3,
              pt: 2,
              pb: 0.75,
              fontSize: 10.5,
              fontWeight: 700,
              letterSpacing: "1.4px",
              textTransform: "uppercase",
              color: "rgba(255,255,255,0.42)",
              ...intro(),
            }}
          >
            {item.section}
          </Typography>
        )
      ) : null;

    if (hasChildren) {
      return (
        <React.Fragment key={item.text}>
          {heading}
          <ListItem disablePadding sx={{ mb: 0.4, px: 1.25, ...intro() }}>
            <Tooltip title={sidebarCollapsed ? item.text : ""} placement="right" arrow>
              <ListItemButton
                onClick={() => dispatch(toggleExpandedMenu(item.text))}
                sx={{
                  ...itemSx(false, depth),
                  ...(hasActiveChild ? { color: "#fff", backgroundColor: "rgba(255,255,255,0.06)" } : {}),
                }}
              >
                <ListItemIcon className="nav-icon" sx={iconSx(!!hasActiveChild, depth)}>
                  {item.icon}
                </ListItemIcon>
                {!sidebarCollapsed && (
                  <>
                    <ListItemText
                      primary={item.text}
                      primaryTypographyProps={{ fontSize: "0.92rem", fontWeight: hasActiveChild ? 600 : 500 }}
                    />
                    {!isOpen && newTag(newInside)}
                    {!isOpen && countBadge(inside)}
                    <ExpandMore
                      sx={{
                        fontSize: 20,
                        color: "rgba(255,255,255,0.6)",
                        transition: "transform .3s ease",
                        transform: isOpen ? "rotate(180deg)" : "rotate(0deg)",
                      }}
                    />
                  </>
                )}
                {sidebarCollapsed && newTag(newInside)}
                {sidebarCollapsed && countBadge(inside)}
              </ListItemButton>
            </Tooltip>
          </ListItem>
          {!sidebarCollapsed && (
            <Collapse in={isOpen} timeout={280} unmountOnExit>
              <List
                component="div"
                disablePadding
                sx={{
                  position: "relative",
                  mb: 0.5,
                  "&::before": {
                    content: '""',
                    position: "absolute",
                    left: 34,
                    top: 4,
                    bottom: 8,
                    width: "1px",
                    background: "rgba(255,255,255,0.12)",
                  },
                }}
              >
                {item.children!.map((child) => renderMenuItem(child, depth + 1))}
              </List>
            </Collapse>
          )}
        </React.Fragment>
      );
    }

    const active = isActive;
    return (
      <React.Fragment key={item.path}>
        {heading}
        <ListItem disablePadding sx={{ mb: 0.4, px: 1.25, ...(depth === 0 ? intro() : {}) }}>
          <Tooltip title={sidebarCollapsed ? item.text : ""} placement="right" arrow>
            <ListItemButton data-active={active ? "true" : undefined} onClick={() => item.path && router.push(item.path)} sx={itemSx(active, depth)}>
              <ListItemIcon className="nav-icon" sx={iconSx(active, depth)}>
                {item.icon}
              </ListItemIcon>
              {!sidebarCollapsed && (
                <ListItemText
                  primary={item.text}
                  primaryTypographyProps={{
                    fontSize: depth ? "0.86rem" : "0.92rem",
                    fontWeight: active ? 700 : 500,
                    noWrap: true,
                  }}
                />
              )}
              {newTag(!!item.isNew)}
              {countBadge(item.badge ?? 0)}
            </ListItemButton>
          </Tooltip>
        </ListItem>
      </React.Fragment>
    );
  };

  const currentDrawerWidth = sidebarCollapsed ? collapsedDrawerWidth : drawerWidth;

  return (
    <Drawer
      variant="persistent"
      anchor="left"
      open={sidebarOpen}
      sx={{
        width: currentDrawerWidth,
        flexShrink: 0,
        transition: "width .3s cubic-bezier(.2,.8,.2,1)",
        "& .MuiDrawer-paper": {
          width: currentDrawerWidth,
          boxSizing: "border-box",
          color: "#fff",
          borderRight: "none",
          overflowX: "hidden",
          transition: "width .3s cubic-bezier(.2,.8,.2,1) !important",
          background:
            "radial-gradient(120% 60% at 0% 0%, var(--nav-glow) 0%, transparent 60%), linear-gradient(180deg, var(--nav-from) 0%, var(--nav-mid) 55%, var(--nav-to) 100%)",
          boxShadow: "4px 0 24px rgba(0,0,0,0.22)",
        },
      }}
    >
      {/* Brand */}
      <Box
        onClick={() => router.push("/dashboard")}
        sx={{
          display: "flex",
          alignItems: "center",
          gap: 1.5,
          px: sidebarCollapsed ? 0 : 2.25,
          justifyContent: sidebarCollapsed ? "center" : "flex-start",
          minHeight: 72,
          cursor: "pointer",
          borderBottom: "1px solid rgba(255,255,255,0.08)",
          // A gentle lift (turning a square makes its edges look jagged)
          "&:hover .brand-logo": { transform: "translateY(-1px)", boxShadow: "0 8px 20px rgba(0,0,0,0.35)" },
        }}
      >
        {/* A rounded tile with room around the logo, so round and square logos both show whole */}
        <Box
          className="brand-logo"
          sx={{
            width: 44,
            height: 44,
            borderRadius: "12px",
            bgcolor: "#fff",
            p: "4px",
            boxSizing: "border-box",
            overflow: "hidden",
            flexShrink: 0,
            display: "grid",
            placeItems: "center",
            // One soft shadow, no outline ring: clean edges on the dark menu
            boxShadow: "0 4px 12px rgba(0,0,0,0.28)",
            backfaceVisibility: "hidden",
            transition: "transform .25s ease, box-shadow .25s ease",
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/api/school-logo?v=${logoVersion}`} alt="" style={{ width: "100%", height: "100%", objectFit: "contain", display: "block" }} />
        </Box>
        {!sidebarCollapsed && (
          <Box sx={{ minWidth: 0, flex: 1, animation: `${slideIn} .35s ease both` }}>
            {otherSchool ? (
              <>
                <Typography sx={{ fontWeight: 800, fontSize: "1rem", lineHeight: 1.15, letterSpacing: "0.2px", overflow: "hidden", textOverflow: "ellipsis", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", wordBreak: "break-word" }}>{otherSchool}</Typography>
                <Typography sx={{ fontSize: "0.72rem", color: "rgba(255,255,255,0.65)", lineHeight: 1.25 }} noWrap>{"on Campusly"}</Typography>
              </>
            ) : (
              <>
            <Typography sx={{ fontWeight: 800, fontSize: "1rem", lineHeight: 1.15, letterSpacing: "0.2px", overflow: "hidden", textOverflow: "ellipsis", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", wordBreak: "break-word" }}>
              Al-Huda
            </Typography>
            <Typography sx={{ fontSize: "0.72rem", color: "rgba(255,255,255,0.65)", lineHeight: 1.25 }} noWrap>
              Public School &amp; College
            </Typography>
              </>
            )}
          </Box>
        )}
      </Box>

      {/* Navigation */}
      <Box
        ref={navRef}
        sx={{
          flex: 1,
          py: 1,
          overflowY: "auto",
          overflowX: "hidden",
          "&::-webkit-scrollbar": { width: 6 },
          "&::-webkit-scrollbar-thumb": { background: "rgba(255,255,255,0.15)", borderRadius: 3 },
          "&::-webkit-scrollbar-thumb:hover": { background: "rgba(255,255,255,0.3)" },
        }}
      >
        <List disablePadding>{visible.map((item) => renderMenuItem(item))}</List>
      </Box>

      {/* User */}
      <Box sx={{ p: 1.25, borderTop: "1px solid rgba(255,255,255,0.08)" }}>
        <Box
          onClick={() => router.push("/profile")}
          sx={{
            display: "flex",
            alignItems: "center",
            gap: 1.25,
            p: sidebarCollapsed ? 0.75 : 1.25,
            borderRadius: "14px",
            cursor: "pointer",
            justifyContent: sidebarCollapsed ? "center" : "flex-start",
            background: "rgba(255,255,255,0.06)",
            border: "1px solid rgba(255,255,255,0.08)",
            transition: "background .25s ease, transform .25s ease",
            "&:hover": { background: "rgba(255,255,255,0.11)", transform: "translateY(-1px)" },
          }}
        >
          <Box sx={{ position: "relative", flexShrink: 0 }}>
            <UserAvatar
              src={user?.avatar}
              name={user?.name}
              size={sidebarCollapsed ? 36 : 40}
              sx={{ border: "2px solid rgba(255,255,255,0.35)" }}
            />
            <Box
              sx={{
                position: "absolute",
                right: 0,
                bottom: 1,
                width: 10,
                height: 10,
                borderRadius: "50%",
                bgcolor: "#4cd964",
                border: "2px solid var(--nav-mid)",
                animation: `${pulse} 2.2s infinite`,
              }}
            />
          </Box>
          {!sidebarCollapsed && (
            <>
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography variant="body2" sx={{ fontWeight: 700 }} noWrap>
                  {user?.name || "User"}
                </Typography>
                <Typography variant="caption" sx={{ color: "rgba(255,255,255,0.6)", textTransform: "capitalize" }} noWrap component="div">
                  {user?.role?.replace(/_/g, " ").toLowerCase() || "user"}
                </Typography>
              </Box>
              <Tooltip title="Log out">
                <IconButton
                  size="small"
                  onClick={(e) => {
                    e.stopPropagation();
                    signOut({ redirect: true, callbackUrl: "/login" });
                  }}
                  sx={{
                    color: "rgba(255,255,255,0.65)",
                    transition: "all .2s",
                    "&:hover": { color: "#ff8a80", bgcolor: "rgba(255,138,128,0.12)" },
                  }}
                >
                  <LogoutIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            </>
          )}
        </Box>
        {/* Desktop app: its version and updates (nothing in the web app) */}
        <AppVersion collapsed={sidebarCollapsed} />
      </Box>
    </Drawer>
  );
}
