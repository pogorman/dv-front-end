import React, { useEffect, useState } from "react";
import { useNavigate, useLocation, Outlet } from "react-router-dom";
import {
  makeStyles,
  mergeClasses,
  tokens,
  shorthands,
  Button,
  Text,
  Avatar,
  Divider,
  Tooltip,
  Switch,
} from "@fluentui/react-components";
import {
  Home24Regular,
  Home24Filled,
  Building24Regular,
  Building24Filled,
  Person24Regular,
  Person24Filled,
  CheckboxChecked24Regular,
  CheckboxChecked24Filled,
  Flash24Regular,
  Flash24Filled,
  LightbulbFilament24Regular,
  LightbulbFilament24Filled,
  Briefcase24Regular,
  Briefcase24Filled,
  PeopleTeam24Regular,
  PeopleTeam24Filled,
  SignOut24Regular,
  Navigation24Regular,
  ChevronLeft24Regular,
  WeatherMoon24Regular,
  WeatherSunny24Regular,
  Info24Regular,
  Info24Filled,
  Grid24Regular,
  Grid24Filled,
  Sparkle24Regular,
  Sparkle24Filled,
  Search20Regular,
  Archive24Regular,
  Archive24Filled,
} from "@fluentui/react-icons";
import { useMsal } from "@azure/msal-react";
import { useTheme } from "../context/ThemeContext";
import { NotificationProvider } from "../context/NotificationContext";
import { RecordPanelProvider } from "../context/RecordPanelContext";
import { RecordPanelHost } from "../panels/RecordPanelHost";
import { CommandBar } from "./CommandBar";
import { CopilotChat } from "./CopilotChat";
import { NARROW_SCREEN, useMediaQuery } from "../hooks/useMediaQuery";

const SIDEBAR_WIDTH = 188;
const SIDEBAR_COLLAPSED = 48;

const useStyles = makeStyles({
  root: {
    display: "flex",
    height: "100vh",
    backgroundColor: tokens.colorNeutralBackground2,
  },
  sidebar: {
    display: "flex",
    flexDirection: "column",
    backgroundColor: tokens.colorNeutralBackground1,
    borderRight: `1px solid ${tokens.colorNeutralStroke1}`,
    transition: "width 0.2s ease",
    overflow: "hidden",
    zIndex: 10,
  },
  sidebarExpanded: {
    width: `${SIDEBAR_WIDTH}px`,
    minWidth: `${SIDEBAR_WIDTH}px`,
  },
  sidebarCollapsed: {
    width: `${SIDEBAR_COLLAPSED}px`,
    minWidth: `${SIDEBAR_COLLAPSED}px`,
  },
  // On a phone the open sidebar lies over the page instead of squeezing it
  sidebarOverlay: {
    position: "fixed",
    top: 0,
    bottom: 0,
    left: 0,
    zIndex: 1100,
    boxShadow: tokens.shadow28,
    overflowY: "auto",
  },
  // Holds the closed sidebar's place while the open one floats above
  railSpace: {
    width: `${SIDEBAR_COLLAPSED}px`,
    minWidth: `${SIDEBAR_COLLAPSED}px`,
  },
  scrim: {
    position: "fixed",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 1099,
    backgroundColor: "rgba(0, 0, 0, 0.45)",
  },
  // First stop for the Tab key; out of sight until it has focus
  skipLink: {
    position: "absolute",
    top: "8px",
    left: "8px",
    zIndex: 1200,
    ...shorthands.padding("8px", "12px"),
    ...shorthands.borderRadius("6px"),
    backgroundColor: tokens.colorNeutralBackground1,
    color: tokens.colorBrandForeground1,
    border: `1px solid ${tokens.colorNeutralStroke1}`,
    fontSize: "13px",
    fontWeight: "600",
    textDecorationLine: "none",
    transform: "translateY(-200%)",
    ":focus": {
      transform: "translateY(0)",
    },
  },
  sidebarHeader: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    ...shorthands.padding("12px", "10px"),
    minHeight: "48px",
  },
  brandArea: {
    display: "flex",
    alignItems: "center",
    ...shorthands.gap("8px"),
    overflow: "hidden",
    whiteSpace: "nowrap",
  },
  brandIcon: {
    width: "36px",
    height: "36px",
    flexShrink: 0,
  },
  navSection: {
    display: "flex",
    flexDirection: "column",
    ...shorthands.padding("6px"),
    ...shorthands.gap("1px"),
    flexGrow: 1,
  },
  navItem: {
    display: "flex",
    alignItems: "center",
    ...shorthands.gap("8px"),
    ...shorthands.padding("7px", "10px"),
    ...shorthands.borderRadius("6px"),
    cursor: "pointer",
    border: "none",
    backgroundColor: "transparent",
    color: tokens.colorNeutralForeground2,
    fontFamily: tokens.fontFamilyBase,
    transition: "all 0.15s ease",
    overflow: "hidden",
    whiteSpace: "nowrap",
    width: "100%",
    textAlign: "left",
    fontSize: "13px",
    ":hover": {
      backgroundColor: tokens.colorNeutralBackground1Hover,
      color: tokens.colorNeutralForeground1,
    },
    ":focus-visible": {
      outline: `2px solid ${tokens.colorStrokeFocus2}`,
      outlineOffset: "-2px",
    },
  },
  navItemActive: {
    backgroundColor: tokens.colorBrandBackground2,
    color: tokens.colorBrandForeground1,
    fontWeight: "600",
    ":hover": {
      backgroundColor: tokens.colorBrandBackground2Hover,
      color: tokens.colorBrandForeground1,
    },
  },
  navIcon: {
    flexShrink: 0,
    fontSize: "18px",
    display: "flex",
    alignItems: "center",
  },
  bottomSection: {
    ...shorthands.padding("6px"),
    marginTop: "auto",
  },
  userArea: {
    display: "flex",
    alignItems: "center",
    ...shorthands.gap("8px"),
    ...shorthands.padding("8px", "10px"),
    overflow: "hidden",
    whiteSpace: "nowrap",
  },
  // The closed sidebar is only wide enough for the avatar itself
  userAreaCollapsed: {
    ...shorthands.padding("8px", "2px"),
    justifyContent: "center",
  },
  mainContent: {
    flexGrow: 1,
    display: "flex",
    flexDirection: "column",
    overflow: "auto",
  },
  topBar: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    ...shorthands.padding("8px", "16px"),
    backgroundColor: tokens.colorNeutralBackground1,
    borderBottom: `1px solid ${tokens.colorNeutralStroke1}`,
    minHeight: "48px",
  },
  pageContent: {
    flexGrow: 1,
    ...shorthands.padding("20px", "16px"),
    // Lets the last row scroll clear of the floating chat button
    paddingBottom: "84px",
    overflow: "auto",
    // Focused only by the skip link; the page itself needs no ring
    ":focus": {
      outlineStyle: "none",
    },
  },
  themeToggle: {
    display: "flex",
    alignItems: "center",
    ...shorthands.gap("8px"),
  },
  sectionLabel: {
    ...shorthands.padding("8px", "10px", "4px"),
    fontSize: "12px",
    fontWeight: "600",
    color: tokens.colorNeutralForeground3,
  },
  searchTrigger: {
    display: "flex",
    alignItems: "center",
    ...shorthands.gap("8px"),
    width: "320px",
    maxWidth: "40vw",
    height: "32px",
    ...shorthands.padding("0", "10px"),
    ...shorthands.borderRadius("6px"),
    border: `1px solid ${tokens.colorNeutralStroke1}`,
    backgroundColor: tokens.colorNeutralBackground2,
    color: tokens.colorNeutralForeground3,
    fontFamily: tokens.fontFamilyBase,
    fontSize: "13px",
    cursor: "pointer",
    ":hover": {
      backgroundColor: tokens.colorNeutralBackground2Hover,
      color: tokens.colorNeutralForeground1,
    },
    ":focus-visible": {
      outline: `2px solid ${tokens.colorStrokeFocus2}`,
      outlineOffset: "1px",
    },
    "@media (max-width: 720px)": {
      width: "auto",
    },
  },
  searchTriggerText: {
    flexGrow: 1,
    textAlign: "left",
    overflow: "hidden",
    whiteSpace: "nowrap",
    textOverflow: "ellipsis",
    "@media (max-width: 720px)": {
      display: "none",
    },
  },
  shortcut: {
    fontSize: "12px",
    ...shorthands.padding("1px", "6px"),
    ...shorthands.borderRadius("4px"),
    border: `1px solid ${tokens.colorNeutralStroke2}`,
    "@media (max-width: 720px)": {
      display: "none",
    },
  },
  topBarRight: {
    display: "flex",
    alignItems: "center",
    ...shorthands.gap("16px"),
  },
  sectionDivider: {
    ...shorthands.margin("6px", "0"),
  },
});

interface NavItem {
  key: string;
  label: string;
  path: string;
  icon: React.ReactElement;
  iconActive: React.ReactElement;
}

interface NavSection {
  label: string;
  items: NavItem[];
}

const navSections: NavSection[] = [
  {
    label: "overview",
    items: [
      {
        key: "home",
        label: "home",
        path: "/",
        icon: <Home24Regular />,
        iconActive: <Home24Filled />,
      },
      {
        key: "board",
        label: "my board",
        path: "/board",
        icon: <Grid24Regular />,
        iconActive: <Grid24Filled />,
      },
    ],
  },
  {
    label: "activity",
    items: [
      {
        key: "tasks",
        label: "tasks",
        path: "/tasks",
        icon: <CheckboxChecked24Regular />,
        iconActive: <CheckboxChecked24Filled />,
      },
      {
        key: "personal",
        label: "personal",
        path: "/personal",
        icon: <Sparkle24Regular />,
        iconActive: <Sparkle24Filled />,
      },
      {
        key: "ideas",
        label: "ideas",
        path: "/ideas",
        icon: <LightbulbFilament24Regular />,
        iconActive: <LightbulbFilament24Filled />,
      },
      {
        key: "summaries",
        label: "meetings",
        path: "/summaries",
        icon: <PeopleTeam24Regular />,
        iconActive: <PeopleTeam24Filled />,
      },
    ],
  },
  {
    label: "core",
    items: [
      {
        key: "accounts",
        label: "accounts",
        path: "/accounts",
        icon: <Building24Regular />,
        iconActive: <Building24Filled />,
      },
      {
        key: "contacts",
        label: "contacts",
        path: "/contacts",
        icon: <Person24Regular />,
        iconActive: <Person24Filled />,
      },
      {
        key: "projects",
        label: "projects",
        path: "/projects",
        icon: <Briefcase24Regular />,
        iconActive: <Briefcase24Filled />,
      },
    ],
  },
  {
    label: "capture",
    items: [
      {
        key: "impacts",
        label: "impacts",
        path: "/impacts",
        icon: <Flash24Regular />,
        iconActive: <Flash24Filled />,
      },
    ],
  },
  {
    label: "",
    items: [
      {
        key: "deactivated",
        label: "deactivated",
        path: "/deactivated",
        icon: <Archive24Regular />,
        iconActive: <Archive24Filled />,
      },
      {
        key: "about",
        label: "about this site",
        path: "/about",
        icon: <Info24Regular />,
        iconActive: <Info24Filled />,
      },
    ],
  },
];

const pageTitles: Record<string, string> = {
  "/": "home",
  "/board": "my board",
  "/accounts": "accounts",
  "/contacts": "contacts",
  "/tasks": "tasks",
  "/ideas": "ideas",
  "/personal": "personal",
  "/projects": "projects",
  "/impacts": "impacts",
  "/summaries": "meetings",
  "/deactivated": "deactivated",
  "/about": "about this site",
};

export const AppShell: React.FC = () => {
  const styles = useStyles();
  const navigate = useNavigate();
  const location = useLocation();
  const { instance, accounts } = useMsal();
  const { isDark, toggleTheme } = useTheme();
  const isNarrow = useMediaQuery(NARROW_SCREEN);
  const [expanded, setExpanded] = useState(!isNarrow);
  // On a phone the open sidebar floats over the page
  const isOverlay = isNarrow && expanded;
  const [isCommandBarOpen, setIsCommandBarOpen] = useState(false);
  const shortcutLabel = /Mac|iPhone|iPad/.test(navigator.platform) ? "\u2318K" : "Ctrl K";

  const currentAccount = accounts[0];
  const displayName = currentAccount?.name ?? "User";
  const initials = displayName
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  const currentPath = location.pathname;
  const pageTitle = pageTitles[currentPath] ?? "page";

  const handleLogout = () => {
    instance.logoutRedirect();
  };

  // Close the sidebar when the screen becomes narrow, open it when there is room again
  useEffect(() => {
    setExpanded(!isNarrow);
  }, [isNarrow]);

  // Escape closes the sidebar while it is lying over the page
  useEffect(() => {
    if (!isOverlay) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setExpanded(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOverlay]);

  const goTo = (path: string) => {
    navigate(path);
    // On a phone, get the sidebar out of the way of the page that was asked for
    if (isNarrow) setExpanded(false);
  };

  return (
    <NotificationProvider>
    <RecordPanelProvider>
    <div className={styles.root}>
      {/* The router owns the # part of the address, so this moves focus itself instead of following the link */}
      <a
        className={styles.skipLink}
        href="#main-content"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById("main-content")?.focus();
        }}
      >
        Skip to content
      </a>

      {/* Sidebar */}
      {isOverlay && (
        <>
          <div className={styles.railSpace} />
          <div className={styles.scrim} data-testid="sidebar-scrim" onClick={() => setExpanded(false)} />
        </>
      )}
      <nav
        aria-label="Main"
        className={mergeClasses(
          styles.sidebar,
          expanded ? styles.sidebarExpanded : styles.sidebarCollapsed,
          isOverlay && styles.sidebarOverlay
        )}
      >
        <div className={styles.sidebarHeader}>
          <div className={styles.brandArea}>
            <svg className={styles.brandIcon} viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">
              <circle cx="32" cy="32" r="18" fill="none" stroke="#4a9eff" strokeWidth="3" />
              <path d="M22 32 L29 39 L42 24" fill="none" stroke="#4a9eff" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            {expanded && (
              <Text weight="semibold" size={400}>
                My Work
              </Text>
            )}
          </div>
          <Button
            appearance="subtle"
            icon={expanded ? <ChevronLeft24Regular /> : <Navigation24Regular />}
            onClick={() => setExpanded(!expanded)}
            size="small"
            aria-label={expanded ? "Close navigation" : "Open navigation"}
            aria-expanded={expanded}
          />
        </div>

        <div className={styles.navSection}>
          {/* Sections */}
          {navSections.map((section, idx) => (
            <React.Fragment key={section.label || `section-${idx}`}>
              <Divider className={styles.sectionDivider} />
              {expanded && section.label && (
                <div className={styles.sectionLabel}>{section.label}</div>
              )}
              {section.items.map((item) => {
                const isActive = currentPath === item.path;
                return (
                  <Tooltip
                    content={item.label}
                    relationship="label"
                    positioning="after"
                    key={item.key}
                  >
                    <button
                      className={`${styles.navItem} ${isActive ? styles.navItemActive : ""}`}
                      aria-current={isActive ? "page" : undefined}
                      onClick={() => goTo(item.path)}
                    >
                      <span className={styles.navIcon}>
                        {isActive ? item.iconActive : item.icon}
                      </span>
                      {expanded && <span>{item.label}</span>}
                    </button>
                  </Tooltip>
                );
              })}
            </React.Fragment>
          ))}
        </div>

        <Divider />

        <div className={styles.bottomSection}>
          <div className={mergeClasses(styles.userArea, !expanded && styles.userAreaCollapsed)}>
            <Avatar name={displayName} initials={initials} size={32} color="brand" />
            {expanded && (
              <div style={{ overflow: "hidden" }}>
                <Text size={200} weight="semibold" block truncate>
                  {displayName}
                </Text>
                <Text
                  size={200}
                  style={{ color: tokens.colorNeutralForeground3 }}
                  title={currentAccount?.username ?? ""}
                  block
                  truncate
                >
                  {currentAccount?.username ?? ""}
                </Text>
              </div>
            )}
          </div>
          <Tooltip content="Sign out" relationship="label" positioning="after">
            <button className={styles.navItem} onClick={handleLogout}>
              <span className={styles.navIcon}>
                <SignOut24Regular />
              </span>
              {expanded && <span>Sign out</span>}
            </button>
          </Tooltip>
        </div>
      </nav>

      {/* Main Content */}
      <div className={styles.mainContent}>
        <header className={styles.topBar}>
          <Text as="h1" size={500} weight="semibold">
            {pageTitle}
          </Text>
          <div className={styles.topBarRight}>
            <button
              type="button"
              className={styles.searchTrigger}
              onClick={() => setIsCommandBarOpen(true)}
              aria-label={`Search or create (${shortcutLabel})`}
            >
              <Search20Regular aria-hidden="true" />
              <span className={styles.searchTriggerText}>Search or create</span>
              <span className={styles.shortcut} aria-hidden="true">{shortcutLabel}</span>
            </button>
            <div className={styles.themeToggle}>
              <WeatherSunny24Regular />
              <Switch
                checked={isDark}
                onChange={toggleTheme}
                aria-label="Toggle dark mode"
              />
              <WeatherMoon24Regular />
            </div>
          </div>
        </header>
        <main id="main-content" tabIndex={-1} className={styles.pageContent}>
          <Outlet />
        </main>
      </div>

      {/* Records open here, over whatever page is showing */}
      <RecordPanelHost />
      <CommandBar open={isCommandBarOpen} onOpenChange={setIsCommandBarOpen} />

      {/* Copilot Chat */}
      <CopilotChat />
    </div>
    </RecordPanelProvider>
    </NotificationProvider>
  );
};
