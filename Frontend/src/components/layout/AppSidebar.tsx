// /components/layout/AppSidebar.tsx
import { useMemo, useState, type ComponentType } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Activity,
  AlertTriangle,
  ArrowLeftRight,
  BarChart3,
  Bell,
  BookOpen,
  Box,
  Building,
  Building2,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Clock,
  CreditCard,
  DollarSign,
  FileSpreadsheet,
  FileText,
  Folder,
  Grid2X2,
  GlassWater,
  Key,
  LayoutDashboard,
  List,
  ListChecks,
  LogOut,
  MapPin,
  Menu,
  Megaphone,
  Package,
  Package2,
  PackageCheck,
  PackageOpen,
  PanelLeftOpen,
  Receipt,
  RefreshCw,
  Ruler,
  Scale,
  Settings,
  Shield,
  ShoppingBag,
  ShoppingCart,
  Store,
  Table,
  TrendingUp,
  Truck,
  Undo2,
  UserCog,
  Users,
  Users2,
  UtensilsCrossed,
  Wallet,
  Workflow,
  X,
} from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "@/app/providers/LanguageProvider";
import {
  getRoutesByGroup,
  NAVIGATION_GROUPS,
  type AppRoute,
} from "@/app/router/routes";
import {
  canAccessRoute,
  getBusinessDashboardRole,
  getDashboardPath,
} from "@/app/router/route-access";
import { useAuthContext } from "@/features/auth/context/AuthContext";
import logo from "@/assets/images/logo.png";

type Icon = ComponentType<{ className?: string; strokeWidth?: number }>;

const ICONS: Record<string, Icon> = {
  Activity,
  AlertTriangle,
  ArrowLeftRight,
  BarChart3,
  Bell,
  BookOpen,
  Box,
  Building,
  Building2,
  CheckSquare,
  ClipboardList,
  Clock,
  CreditCard,
  DollarSign,
  FileSpreadsheet,
  FileText,
  Folder,
  Grid2X2,
  GlassWater,
  Key,
  LayoutDashboard,
  List,
  ListChecks,
  MapPin,
  Menu,
  Megaphone,
  Package,
  Package2,
  PackageCheck,
  PackageOpen,
  PanelLeftOpen,
  Receipt,
  RefreshCw,
  Ruler,
  Scale,
  Settings,
  Shield,
  ShoppingBag,
  ShoppingCart,
  Store,
  Table,
  TrendingUp,
  Truck,
  Undo2,
  UserCog,
  Users,
  Users2,
  UtensilsCrossed,
  Wallet,
  Workflow,
};

function labelFor(route: AppRoute): string {
  return (route.title ?? route.path ?? "Page").replace(/\s+-\s+GrillPOS$/, "");
}

function SidebarItem({
  route,
  active,
  collapsed,
  navigate,
}: {
  route: AppRoute;
  active: boolean;
  collapsed: boolean;
  navigate: (path: string) => void;
}) {
  const IconComponent = ICONS[route.icon ?? ""] ?? LayoutDashboard;
  const label = labelFor(route);
  return (
    <motion.button
      type="button"
      title={collapsed ? label : undefined}
      aria-current={active ? "page" : undefined}
      whileHover={{ x: collapsed ? 0 : 3 }}
      whileTap={{ scale: 0.98 }}
      onClick={() => navigate(route.path as string)}
      className={`group relative flex w-full items-center gap-3 overflow-hidden rounded-xl px-3 py-2.5 text-left transition-colors ${
        active
          ? "bg-[var(--primary)] text-[var(--primary-foreground)] shadow-md"
          : "text-[var(--muted-foreground)] hover:bg-[var(--sidebar-hover)] hover:text-[var(--foreground)]"
      } ${collapsed ? "justify-center px-2" : ""}`}
    >
      {active && (
        <span className="absolute inset-y-2 left-0 w-1 rounded-r-full bg-[var(--accent)]" />
      )}
      <IconComponent
        className="h-5 w-5 shrink-0"
        strokeWidth={active ? 2.4 : 2}
      />
      {!collapsed && (
        <span className="truncate text-sm font-medium">{label}</span>
      )}
    </motion.button>
  );
}

export function AppSidebar() {
  const { t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const { user, branch, logout } = useAuthContext();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const role =
    user?.platformRole === "PLATFORM_ADMIN"
      ? "PLATFORM_ADMIN"
      : getBusinessDashboardRole(user) ?? "BUSINESS_USER";

  const sections = useMemo(() => {
    return Object.entries(getRoutesByGroup())
      .map(([group, groupRoutes]) => ({
        group,
        routes: groupRoutes.filter((route) =>
          canAccessRoute(route, user, branch?.id),
        ),
      }))
      .filter(({ routes }) => routes.length > 0)
      .sort(
        (a, b) =>
          (NAVIGATION_GROUPS[a.group]?.order ?? 999) -
          (NAVIGATION_GROUPS[b.group]?.order ?? 999),
      );
  }, [branch?.id, user]);

  const allPaths = sections.flatMap(({ routes }) =>
    routes.map((route) => route.path as string),
  );
  const activePath = allPaths
    .filter(
      (path) =>
        location.pathname === path || location.pathname.startsWith(`${path}/`),
    )
    .sort((a, b) => b.length - a.length)[0];

  const goTo = (path: string) => {
    navigate(path);
    setMobileOpen(false);
  };

  const panel = (mobile = false) => (
    <div
      className={`flex h-full flex-col border-r border-[var(--sidebar-border)] bg-[var(--sidebar)] text-[var(--sidebar-foreground)] shadow-xl transition-[width] duration-300 ${
        collapsed && !mobile ? "w-20" : "w-[19rem]"
      }`}
    >
      {/* ===== Logo Header ===== */}
      <div className="flex min-h-20 items-center justify-center border-b border-[var(--sidebar-border)] px-3">
        <button
          type="button"
          aria-label="Go to dashboard"
          onClick={() =>
            goTo(getDashboardPath(user))
          }
          className="flex items-center justify-center transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] rounded-xl"
        >
          <span
            className={`flex shrink-0 items-center justify-center overflow-hidden transition-all duration-300 ${
              collapsed && !mobile
                ? "h-10 w-10"
                : "h-24 w-24 sm:h-16 sm:w-16 md:h-20 md:w-20"
            }`}
          >
            <img
              src={logo}
              alt="GrillPOS"
              className="h-full w-full object-contain"
            />
          </span>
        </button>

        {/* Collapse Toggle - Desktop */}
        {!mobile && (
          <button
            type="button"
            aria-label={collapsed ? "Expand navigation" : "Collapse navigation"}
            onClick={() => setCollapsed((value) => !value)}
            className="absolute -right-3 rounded-full border border-[var(--sidebar-border)] bg-[var(--sidebar)] p-1.5 shadow-md hover:bg-[var(--sidebar-hover)] transition-colors"
          >
            {collapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <ChevronLeft className="h-4 w-4" />
            )}
          </button>
        )}

        {/* Close Button - Mobile */}
        {mobile && (
          <button
            type="button"
            aria-label="Close navigation"
            onClick={() => setMobileOpen(false)}
            className="absolute right-3 rounded-lg p-2 hover:bg-[var(--sidebar-hover)] transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      {/* ===== Navigation ===== */}
      <nav
        aria-label="Main navigation"
        className="flex-1 space-y-6 overflow-y-auto px-3 py-5"
      >
        {sections.map(({ group, routes: groupRoutes }) => (
          <section key={group}>
            {(!collapsed || mobile) && (
              <h2 className="mb-2 px-3 text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--muted)]">
                {NAVIGATION_GROUPS[group]?.label ?? group}
              </h2>
            )}
            <div className="space-y-1">
              {groupRoutes.map((route) => (
                <SidebarItem
                  key={route.path}
                  route={route}
                  active={activePath === route.path}
                  collapsed={collapsed && !mobile}
                  navigate={goTo}
                />
              ))}
            </div>
          </section>
        ))}
      </nav>

      {/* ===== User Profile & Logout ===== */}
      <div className="border-t border-[var(--sidebar-border)] p-3">
        <div
          className={`mb-2 flex items-center gap-3 rounded-xl bg-[var(--surface-secondary)] p-3 ${
            collapsed && !mobile ? "justify-center" : ""
          }`}
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--primary)] font-bold text-[var(--primary-foreground)]">
            {(user?.firstName?.[0] ?? user?.email?.[0] ?? "U").toUpperCase()}
          </span>
          {(!collapsed || mobile) && (
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold">
                {[user?.firstName, user?.lastName].filter(Boolean).join(" ") ||
                  user?.email}
              </span>
              <span className="block truncate text-[11px] text-[var(--muted-foreground)]">
                {role.replaceAll("_", " ")}
              </span>
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={() =>
            void logout().then(() => navigate("/login", { replace: true }))
          }
          className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-[var(--destructive)] hover:bg-[var(--destructive-light)] transition-colors ${
            collapsed && !mobile ? "justify-center" : ""
          }`}
        >
          <LogOut className="h-5 w-5 shrink-0" />
          {(!collapsed || mobile) && <span>{t("logout", "Log out")}</span>}
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* ===== Desktop Sidebar ===== */}
      <aside className="sticky top-0 hidden h-[100dvh] shrink-0 md:block">
        {panel()}
      </aside>

      {/* ===== Mobile Menu Button ===== */}
      <button
        type="button"
        aria-label="Open navigation"
        onClick={() => setMobileOpen(true)}
        className="fixed left-4 top-4 z-40 rounded-xl border border-[var(--sidebar-border)] bg-[var(--sidebar)] p-2.5 text-[var(--foreground)] shadow-lg md:hidden transition-colors hover:bg-[var(--sidebar-hover)]"
      >
        <PanelLeftOpen className="h-5 w-5" />
      </button>

      {/* ===== Mobile Sidebar Overlay ===== */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            className="fixed inset-0 z-50 md:hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <button
              type="button"
              aria-label="Close navigation overlay"
              className="absolute inset-0 bg-black/55 backdrop-blur-sm"
              onClick={() => setMobileOpen(false)}
            />
            <motion.aside
              className="relative h-full w-[19rem] max-w-[88vw]"
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", stiffness: 320, damping: 32 }}
            >
              {panel(true)}
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
