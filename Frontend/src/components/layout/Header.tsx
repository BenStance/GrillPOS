import {
  Bell,
  ChevronDown,
  KeyRound,
  LogOut,
  MonitorSmartphone,
  Moon,
  Search,
  Settings,
  Sun,
  X,
} from "lucide-react";
import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "@/app/providers/LanguageProvider";
import { useTheme } from "@/app/providers/ThemeProvider";
import { useAuthContext } from "@/features/auth/context/AuthContext";
import { routes, getRouteByPath } from "@/app/router/routes";
import { canAccessRoute, getDashboardPath } from "@/app/router/route-access";
import { useNotificationContext } from "@/features/notifications/context/NotificationContext";
import { NotificationItem } from "@/features/notifications/components/NotificationItem";

export function Header() {
  const { t } = useTranslation();
  const { isDark, toggleMode } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const { user, business, branch, logout } = useAuthContext();
  const notificationState = useNotificationContext();
  const isPlatformAdmin = user?.platformRole === "PLATFORM_ADMIN";
  const dashboardPath = getDashboardPath(user);
  const notificationsPath = isPlatformAdmin
    ? "/platform/notifications"
    : "/notifications";
  const settingsPath = isPlatformAdmin ? "/platform/settings" : "/settings";
  const notificationRoute = getRouteByPath(notificationsPath);
  const settingsRoute = getRouteByPath(settingsPath);
  const canViewNotifications = !!notificationRoute && canAccessRoute(notificationRoute, user, branch?.id);
  const canViewSettings = !!settingsRoute && canAccessRoute(settingsRoute, user, branch?.id);

  const [search, setSearch] = useState(
    new URLSearchParams(location.search).get("search") ?? "",
  );
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const notificationRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  const displayName =
    [user?.firstName, user?.lastName].filter(Boolean).join(" ") ||
    user?.email ||
    t("common.user", "User");

  const initials =
    `${user?.firstName?.[0] ?? ""}${user?.lastName?.[0] ?? ""}`.toUpperCase() ||
    user?.email?.[0]?.toUpperCase() ||
    "U";

  const searchResults = useMemo(() => {
    const needle = search.trim().toLowerCase();
    if (!needle) return [];
    return routes
      .filter((route) => {
        if (!route.protected || !route.showInSidebar || !route.path || route.path.includes(":"))
          return false;
        return canAccessRoute(route, user, branch?.id);
      })
      .filter((route) =>
        `${route.title ?? ""} ${route.group ?? ""} ${route.path}`
          .toLowerCase()
          .includes(needle),
      )
      .filter(
        (route, index, entries) =>
          entries.findIndex((entry) => entry.path === route.path) === index,
      )
      .slice(0, 7);
  }, [branch?.id, search, user]);

  useEffect(() => {
    function closeDropdowns(event: MouseEvent) {
      const target = event.target as Node;

      if (
        notificationRef.current &&
        !notificationRef.current.contains(target)
      ) {
        setNotificationsOpen(false);
      }

      if (profileRef.current && !profileRef.current.contains(target)) {
        setProfileOpen(false);
      }
    }

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setNotificationsOpen(false);
        setProfileOpen(false);
        setMobileSearchOpen(false);
      }
    }

    document.addEventListener("mousedown", closeDropdowns);
    document.addEventListener("keydown", closeOnEscape);

    return () => {
      document.removeEventListener("mousedown", closeDropdowns);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, []);

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (searchResults[0]?.path) navigate(searchResults[0].path);
    setSearchOpen(false);
    setMobileSearchOpen(false);
  }

  function chooseSearchResult(path: string) {
    navigate(path);
    setSearch("");
    setSearchOpen(false);
    setMobileSearchOpen(false);
  }

  async function openNotification(id: string, readAt: string | null) {
    if (!readAt) await notificationState.markRead(id).catch(() => undefined);
    setNotificationsOpen(false);
    navigate(`${notificationsPath}/${id}`);
  }

  async function handleLogout() {
    setProfileOpen(false);
    await logout();
    navigate("/login", { replace: true });
  }

  return (
    <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--background)]/90 backdrop-blur-xl">
      <div className="flex min-h-20 items-center gap-3 px-4 pl-16 sm:px-6 sm:pl-16 md:px-8">
        {/* Page and business context */}
        <button
          type="button"
          onClick={() => navigate(dashboardPath)}
          className="min-w-0 flex-1 text-left md:flex-none"
          aria-label={t("header.openDashboard", "Open dashboard")}
        >
          <p className="truncate text-xs font-semibold uppercase tracking-[0.16em] text-[var(--primary)]">
            {t("header.workspace", "Workspace")}
          </p>

          <h1 className="truncate text-base font-bold text-[var(--foreground)] sm:text-lg">
            {business?.name ?? "GrillQ"}
          </h1>
        </button>

        {/* Desktop search */}
        <form
          onSubmit={submitSearch}
          onFocus={() => setSearchOpen(true)}
          onBlur={() => window.setTimeout(() => setSearchOpen(false), 120)}
          className="relative mx-auto hidden w-full max-w-xl md:block"
        >
          <div className="group relative">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[var(--muted-foreground)] transition-colors group-focus-within:text-[var(--primary)]" />

            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Escape") setSearchOpen(false);
              }}
              placeholder={t(
                "header.searchPlaceholder",
                "Search pages and modules...",
              )}
              aria-label={t("header.search", "Search")}
              className="h-11 w-full rounded-2xl border border-[var(--border)] bg-[var(--surface-secondary)] pl-12 pr-12 text-sm text-[var(--foreground)] outline-none transition-all placeholder:text-[var(--muted-foreground)] hover:border-[var(--primary)]/40 focus:border-[var(--primary)] focus:bg-[var(--background)] focus:ring-4 focus:ring-[var(--primary)]/10"
            />

            {search && (
              <button
                type="button"
                aria-label={t("header.clearSearch", "Clear search")}
                onClick={() => setSearch("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-[var(--muted-foreground)] hover:bg-[var(--surface)] hover:text-[var(--foreground)]"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          {searchOpen && search.trim() && (
            <div className="absolute inset-x-0 top-full z-50 mt-2 overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-2 shadow-2xl">
              {searchResults.length ? (
                searchResults.map((route) => (
                  <button
                    key={route.path}
                    type="button"
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => chooseSearchResult(route.path as string)}
                    className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-[var(--surface-secondary)]"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold text-[var(--foreground)]">
                        {(route.title ?? "Page").replace(
                          /\s+-\s+GrillPOS$/,
                          "",
                        )}
                      </span>
                      <span className="block truncate text-xs text-[var(--muted-foreground)]">
                        {route.path}
                      </span>
                    </span>
                    <Search className="h-4 w-4 shrink-0 text-[var(--primary)]" />
                  </button>
                ))
              ) : (
                <p className="px-3 py-5 text-center text-sm text-[var(--muted-foreground)]">
                  No accessible page matches “{search.trim()}”.
                </p>
              )}
            </div>
          )}
        </form>

        {/* Actions */}
        <div className="ml-auto flex items-center gap-2">
          <button
            type="button"
            aria-label={t("header.openSearch", "Open search")}
            onClick={() => setMobileSearchOpen((value) => !value)}
            className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-2.5 text-[var(--foreground)] transition-colors hover:border-[var(--primary)]/40 hover:bg-[var(--surface-secondary)] md:hidden"
          >
            <Search className="h-5 w-5" />
          </button>

          <button
            type="button"
            onClick={toggleMode}
            aria-label={
              isDark
                ? t("theme.switchToLight", "Switch to light mode")
                : t("theme.switchToDark", "Switch to dark mode")
            }
            title={
              isDark
                ? t("theme.switchToLight", "Switch to light mode")
                : t("theme.switchToDark", "Switch to dark mode")
            }
            className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-2.5 text-[var(--foreground)] transition-colors hover:border-[var(--primary)]/40 hover:bg-[var(--surface-secondary)]"
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={isDark ? "light" : "dark"}
                initial={{ opacity: 0, rotate: -45, scale: 0.75 }}
                animate={{ opacity: 1, rotate: 0, scale: 1 }}
                exit={{ opacity: 0, rotate: 45, scale: 0.75 }}
                transition={{ duration: 0.16 }}
                className="block"
              >
                {isDark ? (
                  <Sun className="h-5 w-5" />
                ) : (
                  <Moon className="h-5 w-5" />
                )}
              </motion.span>
            </AnimatePresence>
          </button>

          {/* Notifications */}
          {canViewNotifications && <div ref={notificationRef} className="relative">
            <button
              type="button"
              aria-label={t("notifications.title", "Notifications")}
              aria-expanded={notificationsOpen}
              onClick={() => {
                setNotificationsOpen((value) => !value);
                setProfileOpen(false);
              }}
              className="relative rounded-xl border border-[var(--border)] bg-[var(--surface)] p-2.5 text-[var(--foreground)] transition-colors hover:border-[var(--primary)]/40 hover:bg-[var(--surface-secondary)]"
            >
              <Bell className="h-5 w-5" />

              {notificationState.unreadCount > 0 && (
                <span className="absolute -right-1 -top-1 flex min-h-5 min-w-5 items-center justify-center rounded-full bg-[var(--primary)] px-1 text-[10px] font-bold text-[var(--primary-foreground)] ring-2 ring-[var(--surface)]">
                  {notificationState.unreadCount > 99
                    ? "99+"
                    : notificationState.unreadCount}
                </span>
              )}
            </button>

            <AnimatePresence>
              {notificationsOpen && (
                <motion.div
                  initial={{ opacity: 0, y: -8, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -8, scale: 0.97 }}
                  transition={{ duration: 0.16 }}
                  className="absolute right-0 mt-3 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-2xl"
                >
                  <div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-4">
                    <div>
                      <h2 className="font-bold text-[var(--foreground)]">
                        {t("notifications.title", "Notifications")}
                      </h2>
                      <p className="text-xs text-[var(--muted-foreground)]">
                        {t(
                          "notifications.subtitle",
                          "Your latest operational alerts",
                        )}
                      </p>
                    </div>

                    {notificationState.unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={() => void notificationState.markAllRead()}
                        className="rounded-full bg-[var(--primary)]/10 px-2.5 py-1 text-xs font-bold text-[var(--primary)] hover:bg-[var(--primary)]/20"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="max-h-80 divide-y divide-[var(--border)] overflow-y-auto">
                    {notificationState.isLoading ? (
                      <p className="p-6 text-center text-sm text-[var(--muted-foreground)]">
                        Loading notifications...
                      </p>
                    ) : notificationState.notifications.length ? (
                      notificationState.notifications.map((notification) => (
                        <NotificationItem
                          key={notification.id}
                          compact
                          notification={notification}
                          onClick={() =>
                            void openNotification(
                              notification.id,
                              notification.readAt,
                            )
                          }
                        />
                      ))
                    ) : (
                      <div className="p-6 text-center">
                        <Bell className="mx-auto h-7 w-7 text-[var(--muted-foreground)]/50" />
                        <p className="mt-2 text-sm text-[var(--muted-foreground)]">
                          You have no notifications.
                        </p>
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setNotificationsOpen(false);
                      navigate(notificationsPath);
                    }}
                    className="w-full border-t border-[var(--border)] px-5 py-3 text-sm font-semibold text-[var(--primary)] transition-colors hover:bg-[var(--primary)]/5"
                  >
                    {t("notifications.viewAll", "View all notifications")}
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>}

          {/* Profile */}
          <div ref={profileRef} className="relative">
            <button
              type="button"
              aria-label={t("profile.openMenu", "Open profile menu")}
              aria-expanded={profileOpen}
              onClick={() => {
                setProfileOpen((value) => !value);
                setNotificationsOpen(false);
              }}
              className="flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-1.5 pr-2 transition-colors hover:border-[var(--primary)]/40 hover:bg-[var(--surface-secondary)]"
            >
              <span
                className="flex h-9 w-9 items-center justify-center rounded-lg text-sm font-bold shadow-sm"
                style={{
                  background: `linear-gradient(135deg, var(--primary), var(--accent))`,
                  color: "var(--primary-foreground)",
                }}
              >
                {initials}
              </span>

              <span className="hidden max-w-36 text-left lg:block">
                <span className="block truncate text-sm font-semibold text-[var(--foreground)]">
                  {displayName}
                </span>
                <span className="block truncate text-[11px] text-[var(--muted-foreground)]">
                  {user?.email}
                </span>
              </span>

              <ChevronDown
                className={`hidden h-4 w-4 text-[var(--muted-foreground)] transition-transform sm:block ${
                  profileOpen ? "rotate-180" : ""
                }`}
              />
            </button>

            <AnimatePresence>
              {profileOpen && (
                <motion.div
                  initial={{ opacity: 0, y: -8, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -8, scale: 0.97 }}
                  transition={{ duration: 0.16 }}
                  className="absolute right-0 mt-3 w-64 overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-2 shadow-2xl"
                >
                  <div className="border-b border-[var(--border)] px-3 py-3">
                    <p className="truncate text-sm font-bold text-[var(--foreground)]">
                      {displayName}
                    </p>
                    <p className="truncate text-xs text-[var(--muted-foreground)]">
                      {user?.email}
                    </p>
                  </div>

                  <div className="py-2">
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false);
                        navigate("/profile/sessions");
                      }}
                      className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-[var(--foreground)] hover:bg-[var(--surface-secondary)]"
                    >
                      <MonitorSmartphone className="h-4.5 w-4.5 text-[var(--primary)]" />
                      {t("profile.sessions", "Active sessions")}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false);
                        navigate("/profile/change-password");
                      }}
                      className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-[var(--foreground)] hover:bg-[var(--surface-secondary)]"
                    >
                      <KeyRound className="h-4.5 w-4.5 text-[var(--primary)]" />
                      {t("profile.changePassword", "Change password")}
                    </button>

                    {canViewSettings && <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false);
                        navigate(settingsPath);
                      }}
                      className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-[var(--foreground)] hover:bg-[var(--surface-secondary)]"
                    >
                      <Settings className="h-4.5 w-4.5 text-[var(--accent)]" />
                      {t("settings.title", "Settings")}
                    </button>}
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleLogout()}
                    className="flex w-full items-center gap-3 rounded-xl border-t border-[var(--border)] px-3 py-3 text-left text-sm font-semibold text-[var(--destructive)] hover:bg-[var(--destructive-light)]"
                  >
                    <LogOut className="h-4.5 w-4.5" />
                    {t("logout", "Log out")}
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>

      {/* Mobile search */}
      <AnimatePresence>
        {mobileSearchOpen && (
          <motion.form
            onSubmit={submitSearch}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden border-t border-[var(--border)] md:hidden"
          >
            <div className="relative px-4 py-3">
              <Search className="absolute left-8 top-1/2 h-5 w-5 -translate-y-1/2 text-[var(--muted-foreground)]" />

              <input
                autoFocus
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={t(
                  "header.searchPlaceholder",
                  "Search pages and modules...",
                )}
                className="h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] pl-11 pr-4 text-sm text-[var(--foreground)] outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--primary)]/10"
              />
              {search.trim() && (
                <div className="mt-2 overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)] p-1">
                  {searchResults.length ? (
                    searchResults.map((route) => (
                      <button
                        key={route.path}
                        type="button"
                        onClick={() => chooseSearchResult(route.path as string)}
                        className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left hover:bg-[var(--surface-secondary)]"
                      >
                        <span className="truncate text-sm font-medium">
                          {(route.title ?? "Page").replace(
                            /\s+-\s+GrillPOS$/,
                            "",
                          )}
                        </span>
                        <span className="ml-3 text-xs text-[var(--muted-foreground)]">
                          {route.path}
                        </span>
                      </button>
                    ))
                  ) : (
                    <p className="px-3 py-4 text-center text-sm text-[var(--muted-foreground)]">
                      No accessible pages found.
                    </p>
                  )}
                </div>
              )}
            </div>
          </motion.form>
        )}
      </AnimatePresence>
    </header>
  );
}
