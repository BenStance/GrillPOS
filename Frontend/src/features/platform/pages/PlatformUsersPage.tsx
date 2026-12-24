import { SortableTable } from "@/components/common/SortableTable";
import { createId } from "@/lib/random-id";
// /features/platform/pages/PlatformUsersPage.tsx
import { useState, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useTranslation } from "@/app/providers/LanguageProvider";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Search,
  RefreshCw,
  ShieldCheck,
  UserCheck,
  Users,
  UserX,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Sliders,
  X,
  Mail,
  Phone,
  Building2,
  Clock,
  CheckCircle2,
  Ban,
  AlertCircle,
  Eye,
  Edit3,
  Save,
  Hash,
  Calendar,
  User,
  Copy,
  Check,
  Info,
} from "lucide-react";
import {
  platformApi,
  type PlatformUser,
} from "@/features/platform/api/platform.api";
import { platformKeys } from "@/features/platform/api/platform.keys";
import { PageHeader } from "@/components/common/PageHeader";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Alert } from "@/components/ui/Alert";
import { Modal } from "@/components/ui/Modal";
import { EmptyState } from "@/components/common/EmptyState";
import { LoadingScreen } from "@/components/common/LoadingScreen";
import { useToast } from "@/components/ui/Toast";
import { useTheme } from "@/app/providers/ThemeProvider";
import { useDebounce } from "@/hooks/useDebounce";
import type { ApiError } from "@/types/api.types";

// ============================================================================
// TYPES
// ============================================================================

const PAGE_SIZE_OPTIONS = [10, 20, 50, 100];

type StatusFilter = "ALL" | "ACTIVE" | "INACTIVE";

interface EditUserForm {
  firstName: string;
  lastName: string;
  phone: string;
}

// ============================================================================
// HELPERS
// ============================================================================

function formatDate(date: string): string {
  return new Date(date).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function formatDateTime(date: string): string {
  return new Date(date).toLocaleString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function relativeTime(date: string | null): string {
  if (!date) return "Never";
  const diff = Date.now() - new Date(date).getTime();
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);

  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  if (hours < 24) return `${hours}h ago`;
  if (days < 30) return `${days}d ago`;
  return formatDate(date);
}

// ============================================================================
// MAIN PAGE
// ============================================================================

export function PlatformUsersPage() {
  const { t } = useTranslation();
  const { colorPalette } = useTheme();
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const primaryColor = colorPalette?.primary || "#C73A2B";
  const accentColor = colorPalette?.accent || "#D4A843";

  // ---- Filter state ----
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<StatusFilter>("ALL");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [showFilters, setShowFilters] = useState(false);

  // ---- Modal state ----
  const [viewUser, setViewUser] = useState<PlatformUser | null>(null);
  const [editUser, setEditUser] = useState<PlatformUser | null>(null);
  const [confirmUser, setConfirmUser] = useState<PlatformUser | null>(null);

  const debouncedSearch = useDebounce(search.trim(), 400);

  // Reset page when filters change
  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, status, limit]);

  // ---- Query ----
  const filters = useMemo(
    () => ({
      search: debouncedSearch || undefined,
      status,
      page,
      limit,
    }),
    [debouncedSearch, status, page, limit],
  );

  const usersQuery = useQuery({
    queryKey: platformKeys.users.list(filters),
    queryFn: ({ signal }) => platformApi.users({ query: filters, signal }),
    placeholderData: (prev) => prev,
    refetchInterval: 30000,
  });

  const data = usersQuery.data?.data;
  const users = data?.items ?? [];
  const meta = data?.meta;

  const isLoading = usersQuery.isLoading;
  const isFetching = usersQuery.isFetching;
  const error = usersQuery.error as ApiError | null;

  // ---- Stats ----
  const stats = useMemo(() => {
    const active = users.filter((u) => u.isActive).length;
    const inactive = users.filter((u) => !u.isActive).length;
    const admins = users.filter(
      (u) => u.platformRole === "PLATFORM_ADMIN",
    ).length;
    return { active, inactive, admins };
  }, [users]);

  // ---- Toggle status mutation ----
  const toggleMutation = useMutation({
    mutationFn: (user: PlatformUser) =>
      platformApi.setUserStatus(user.id, !user.isActive, {
        idempotencyKey: createId(),
      }),
    onSuccess: (_, user) => {
      showToast(
        user.isActive
          ? t("platform.users.deactivated", "User deactivated successfully")
          : t("platform.users.activated", "User activated successfully"),
        "success",
      );
      queryClient.invalidateQueries({ queryKey: platformKeys.users.all() });
      setConfirmUser(null);
      setViewUser(null);
    },
    onError: (error: ApiError) => {
      showToast(
        error.message ||
          t("platform.users.toggleError", "Failed to update user status"),
        "error",
      );
    },
  });

  // ---- Handlers ----
  const handleRefresh = () => usersQuery.refetch();

  const clearFilters = () => {
    setSearch("");
    setStatus("ALL");
    setPage(1);
  };

  const handleView = (user: PlatformUser) => setViewUser(user);
  const handleEdit = (user: PlatformUser) => setEditUser(user);
  const handleToggleClick = (user: PlatformUser) => setConfirmUser(user);

  const handleConfirmToggle = () => {
    if (confirmUser) {
      toggleMutation.mutate(confirmUser);
    }
  };

  const hasActiveFilters = search !== "" || status !== "ALL";

  // ---- Pagination info ----
  const startIndex = meta ? (meta.page - 1) * meta.limit + 1 : 0;
  const endIndex = meta ? Math.min(meta.page * meta.limit, meta.total) : 0;

  // Status options
  const statusOptions: Array<{ value: StatusFilter; label: string }> = [
    { value: "ALL", label: t("filter.all", "All") },
    { value: "ACTIVE", label: t("status.active", "Active") },
    { value: "INACTIVE", label: t("status.inactive", "Inactive") },
  ];

  if (isLoading && !data) {
    return (
      <LoadingScreen
        fullScreen
        text={t("platform.users.loading", "Loading users...")}
      />
    );
  }

  return (
    <div className="space-y-6 pb-10">
      {/* ================================================================
          HEADER
      ================================================================ */}
      <PageHeader
        title={t("platform.users.title", "Platform Users")}
        subtitle={t(
          "platform.users.subtitle",
          "Manage user access across every registered business.",
        )}
        icon={<Users className="h-6 w-6" />}
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={handleRefresh}
            disabled={isFetching}
          >
            <RefreshCw
              className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`}
            />
            <span className="hidden sm:inline ml-1.5">
              {t("common.refresh", "Refresh")}
            </span>
          </Button>
        }
      />

      {/* ================================================================
          ERROR
      ================================================================ */}
      {error && (
        <Alert variant="error" dismissible onDismiss={handleRefresh}>
          {error.message || t("platform.users.error", "Failed to load users")}
        </Alert>
      )}

      {/* ================================================================
          STATS CARDS
      ================================================================ */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="grid gap-3 grid-cols-2 lg:grid-cols-4"
      >
        <StatCard
          label={t("platform.users.stats.total", "Total Users")}
          value={meta?.total || 0}
          icon={Users}
          color={primaryColor}
        />
        <StatCard
          label={t("platform.users.stats.active", "Active")}
          value={stats.active}
          icon={CheckCircle2}
          color="#2D7D46"
        />
        <StatCard
          label={t("platform.users.stats.inactive", "Inactive")}
          value={stats.inactive}
          icon={Ban}
          color="#B22222"
        />
        <StatCard
          label={t("platform.users.stats.admins", "Platform Admins")}
          value={stats.admins}
          icon={ShieldCheck}
          color={accentColor}
        />
      </motion.div>

      {/* ================================================================
          FILTERS
      ================================================================ */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="rounded-xl border border-border bg-surface"
      >
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 p-4">
          <div className="flex-1">
            <Input
              type="search"
              aria-label="Search users"
              placeholder={t(
                "platform.users.searchPlaceholder",
                "Search by name, email, or phone...",
              )}
              leftIcon={<Search className="h-4 w-4" />}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant={showFilters || hasActiveFilters ? "primary" : "outline"}
              size="sm"
              onClick={() => setShowFilters((v) => !v)}
              className="relative"
            >
              <Sliders className="h-4 w-4" />
              <span className="ml-1.5">{t("filter.filters", "Filters")}</span>
              {hasActiveFilters && (
                <span className="absolute -top-1 -right-1 h-2 w-2 rounded-full bg-destructive" />
              )}
            </Button>
            {hasActiveFilters && (
              <Button variant="ghost" size="sm" onClick={clearFilters}>
                <X className="h-4 w-4" />
                <span className="ml-1.5">{t("filter.clear", "Clear")}</span>
              </Button>
            )}
          </div>
        </div>

        <AnimatePresence>
          {showFilters && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="border-t border-border px-4 py-4 overflow-hidden"
            >
              <div className="flex flex-wrap gap-3 items-center">
                <span className="text-xs font-medium text-muted-foreground">
                  {t("filter.status", "Status")}:
                </span>
                <div className="flex flex-wrap items-center gap-1 p-0.5 rounded-lg border border-border bg-background">
                  {statusOptions.map((option) => (
                    <button
                      key={option.value}
                      onClick={() => setStatus(option.value)}
                      className={`px-3 py-1 text-xs font-medium rounded-md transition-all ${
                        status === option.value
                          ? "bg-primary text-primary-foreground shadow-sm"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>

      {/* ================================================================
          MAIN CONTENT
      ================================================================ */}
      {users.length === 0 && !isLoading ? (
        <Card>
          <EmptyState
            icon={<Users className="h-12 w-12" />}
            title={
              hasActiveFilters
                ? t("platform.users.noResults", "No matching users")
                : t("platform.users.empty", "No users found")
            }
            description={
              hasActiveFilters
                ? t(
                    "platform.users.noResultsDesc",
                    "Try adjusting your search or status filter.",
                  )
                : t(
                    "platform.users.emptyDesc",
                    "There are no users registered on the platform.",
                  )
            }
            action={
              hasActiveFilters
                ? {
                    label: t("filter.clear", "Clear Filters"),
                    onClick: clearFilters,
                  }
                : undefined
            }
          />
        </Card>
      ) : (
        <>
          {/* ============== DESKTOP TABLE ============== */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15 }}
            className="hidden lg:block"
          >
            <Card padding="none" className="overflow-hidden">
              <div className="overflow-x-auto">
                <SortableTable className="w-full">
                  <thead>
                    <tr className="border-b border-border bg-surface-secondary/50">
                      <th className="text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide px-5 py-3.5">
                        {t("platform.users.table.user", "User")}
                      </th>
                      <th className="text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide px-5 py-3.5">
                        {t("platform.users.table.contact", "Contact")}
                      </th>
                      <th className="text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide px-5 py-3.5">
                        {t("platform.users.table.role", "Role")}
                      </th>
                      <th className="text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide px-5 py-3.5">
                        {t("platform.users.table.businesses", "Businesses")}
                      </th>
                      <th className="text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide px-5 py-3.5">
                        {t("platform.users.table.status", "Status")}
                      </th>
                      <th className="text-left text-xs font-semibold text-muted-foreground uppercase tracking-wide px-5 py-3.5">
                        {t("platform.users.table.lastLogin", "Last Login")}
                      </th>
                      <th className="text-right text-xs font-semibold text-muted-foreground uppercase tracking-wide px-5 py-3.5">
                        {t("platform.users.table.actions", "Actions")}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((user, idx) => {
                      const isBusy =
                        toggleMutation.isPending &&
                        toggleMutation.variables?.id === user.id;
                      const initials = (
                        user.firstName?.[0] || user.email[0]
                      ).toUpperCase();
                      const isAdmin = user.platformRole === "PLATFORM_ADMIN";

                      return (
                        <motion.tr
                          key={user.id}
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          transition={{ delay: idx * 0.02 }}
                          className="border-b border-border last:border-0 hover:bg-surface-secondary/50 transition-colors"
                        >
                          <td className="px-5 py-4">
                            <div className="flex items-center gap-3">
                              <div
                                className="flex h-9 w-9 items-center justify-center rounded-full flex-shrink-0 font-bold text-sm"
                                style={{
                                  background: `linear-gradient(135deg, ${primaryColor}, ${accentColor})`,
                                  color: "var(--primary-foreground)",
                                }}
                              >
                                {initials}
                              </div>
                              <div className="min-w-0">
                                <p className="text-sm font-semibold text-foreground truncate max-w-[200px]">
                                  {user.firstName} {user.lastName}
                                </p>
                                <p className="text-[11px] text-muted-foreground">
                                  {user.emailVerifiedAt ? (
                                    <span className="text-success">
                                      ✓ Verified
                                    </span>
                                  ) : (
                                    <span className="text-warning">
                                      Pending verification
                                    </span>
                                  )}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="px-5 py-4">
                            <div className="min-w-0 space-y-0.5">
                              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                <Mail className="h-3 w-3 flex-shrink-0" />
                                <span className="truncate max-w-[200px]">
                                  {user.email}
                                </span>
                              </div>
                              {user.phone && (
                                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                  <Phone className="h-3 w-3 flex-shrink-0" />
                                  <span>{user.phone}</span>
                                </div>
                              )}
                            </div>
                          </td>
                          <td className="px-5 py-4">
                            {isAdmin ? (
                              <span
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold whitespace-nowrap"
                                style={{
                                  background: `${primaryColor}15`,
                                  color: primaryColor,
                                }}
                              >
                                <ShieldCheck className="h-3 w-3" />
                                {t("platform.users.admin", "Platform Admin")}
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-muted-background text-xs font-medium text-muted-foreground whitespace-nowrap">
                                {t("platform.users.standard", "Standard User")}
                              </span>
                            )}
                          </td>
                          <td className="px-5 py-4">
                            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                              <Building2 className="h-3.5 w-3.5 flex-shrink-0" />
                              <span className="font-medium text-foreground">
                                {user.businesses.length}
                              </span>
                              <span>
                                {user.businesses.length === 1
                                  ? t("platform.users.business", "business")
                                  : t(
                                      "platform.users.businessesPlural",
                                      "businesses",
                                    )}
                              </span>
                            </div>
                          </td>
                          <td className="px-5 py-4">
                            <span
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium whitespace-nowrap"
                              style={{
                                background: user.isActive
                                  ? "#2D7D4615"
                                  : "#B2222215",
                                color: user.isActive ? "#2D7D46" : "#B22222",
                              }}
                            >
                              {user.isActive ? (
                                <CheckCircle2 className="h-3 w-3" />
                              ) : (
                                <Ban className="h-3 w-3" />
                              )}
                              {user.isActive
                                ? t("status.active", "Active")
                                : t("status.inactive", "Inactive")}
                            </span>
                          </td>
                          <td className="px-5 py-4">
                            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                              <Clock className="h-3 w-3 flex-shrink-0" />
                              <span>{relativeTime(user.lastLoginAt)}</span>
                            </div>
                          </td>
                          <td className="px-5 py-4 text-right">
                            <div className="flex items-center justify-end gap-1">
                              <ActionButton
                                icon={Eye}
                                onClick={() => handleView(user)}
                                tooltip={t("common.view", "View")}
                              />
                              <ActionButton
                                icon={Edit3}
                                onClick={() => handleEdit(user)}
                                tooltip={t("common.edit", "Edit")}
                                color={accentColor}
                              />
                              <ActionButton
                                icon={user.isActive ? UserX : UserCheck}
                                onClick={() => handleToggleClick(user)}
                                tooltip={
                                  user.isActive
                                    ? t("common.deactivate", "Deactivate")
                                    : t("common.activate", "Activate")
                                }
                                color={user.isActive ? "#B22222" : "#2D7D46"}
                                disabled={isBusy}
                              />
                            </div>
                          </td>
                        </motion.tr>
                      );
                    })}
                  </tbody>
                </SortableTable>
              </div>
            </Card>
          </motion.div>

          {/* ============== MOBILE CARDS ============== */}
          <div className="lg:hidden space-y-3">
            {users.map((user, idx) => {
              const isBusy =
                toggleMutation.isPending &&
                toggleMutation.variables?.id === user.id;
              const initials = (
                user.firstName?.[0] || user.email[0]
              ).toUpperCase();
              const isAdmin = user.platformRole === "PLATFORM_ADMIN";

              return (
                <motion.div
                  key={user.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.03 }}
                >
                  <Card>
                    <div className="flex items-start justify-between gap-3 mb-3">
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <div
                          className="flex h-11 w-11 items-center justify-center rounded-full flex-shrink-0 font-bold text-sm"
                          style={{
                            background: `linear-gradient(135deg, ${primaryColor}, ${accentColor})`,
                            color: "var(--primary-foreground)",
                          }}
                        >
                          {initials}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold text-foreground truncate">
                            {user.firstName} {user.lastName}
                          </p>
                          <p className="text-[11px] text-muted-foreground truncate">
                            {user.email}
                          </p>
                        </div>
                      </div>
                      <span
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium flex-shrink-0 whitespace-nowrap"
                        style={{
                          background: user.isActive ? "#2D7D4615" : "#B2222215",
                          color: user.isActive ? "#2D7D46" : "#B22222",
                        }}
                      >
                        {user.isActive ? (
                          <CheckCircle2 className="h-3 w-3" />
                        ) : (
                          <Ban className="h-3 w-3" />
                        )}
                        {user.isActive
                          ? t("status.active", "Active")
                          : t("status.inactive", "Inactive")}
                      </span>
                    </div>

                    <div className="space-y-1.5 pb-3 border-b border-border">
                      {isAdmin && (
                        <div className="flex items-center gap-2 text-xs">
                          <ShieldCheck
                            className="h-3 w-3"
                            style={{ color: primaryColor }}
                          />
                          <span
                            className="font-semibold"
                            style={{ color: primaryColor }}
                          >
                            {t("platform.users.admin", "Platform Admin")}
                          </span>
                        </div>
                      )}
                      {user.phone && (
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          <Phone className="h-3 w-3 flex-shrink-0" />
                          <span className="truncate">{user.phone}</span>
                        </div>
                      )}
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <Building2 className="h-3 w-3 flex-shrink-0" />
                        <span>
                          {user.businesses.length}{" "}
                          {user.businesses.length === 1
                            ? t("platform.users.business", "business")
                            : t(
                                "platform.users.businessesPlural",
                                "businesses",
                              )}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <Clock className="h-3 w-3 flex-shrink-0" />
                        <span>
                          {t("platform.users.lastLogin", "Last login")}:{" "}
                          {relativeTime(user.lastLoginAt)}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 mt-3">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleView(user)}
                        fullWidth
                      >
                        <Eye className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleEdit(user)}
                        fullWidth
                        style={{ color: accentColor }}
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleToggleClick(user)}
                        disabled={isBusy}
                        fullWidth
                        className={
                          user.isActive
                            ? "!border-destructive/30 !text-destructive hover:!bg-destructive/5"
                            : "!border-success/30 !text-success hover:!bg-success/5"
                        }
                      >
                        {user.isActive ? (
                          <UserX className="h-3.5 w-3.5" />
                        ) : (
                          <UserCheck className="h-3.5 w-3.5" />
                        )}
                      </Button>
                    </div>
                  </Card>
                </motion.div>
              );
            })}
          </div>

          {/* ============== PAGINATION ============== */}
          {meta && meta.total > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
              className="flex flex-col sm:flex-row items-center justify-between gap-4 p-4 rounded-xl border border-border bg-surface"
            >
              <div className="flex flex-col sm:flex-row items-center gap-4 text-xs text-muted-foreground">
                <span className="whitespace-nowrap">
                  {t("pagination.showing", "Showing")}{" "}
                  <span className="font-semibold text-foreground">
                    {startIndex}-{endIndex}
                  </span>{" "}
                  {t("pagination.of", "of")}{" "}
                  <span className="font-semibold text-foreground">
                    {meta.total}
                  </span>
                </span>
                <div className="flex items-center gap-2">
                  <span className="whitespace-nowrap">
                    {t("pagination.perPage", "Per page")}:
                  </span>
                  <div className="flex items-center gap-1 p-0.5 rounded-lg border border-border bg-background">
                    {PAGE_SIZE_OPTIONS.map((size) => (
                      <button
                        key={size}
                        onClick={() => setLimit(size)}
                        className={`px-2.5 py-1 text-xs font-medium rounded-md transition-all ${
                          limit === size
                            ? "bg-primary text-primary-foreground shadow-sm"
                            : "text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        {size}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1">
                <button
                  onClick={() => setPage(1)}
                  disabled={page === 1}
                  className="p-2 rounded-lg border border-border bg-surface hover:bg-surface-secondary disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  aria-label={t("pagination.first", "First page")}
                >
                  <ChevronsLeft className="h-4 w-4" />
                </button>
                <button
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page === 1}
                  className="p-2 rounded-lg border border-border bg-surface hover:bg-surface-secondary disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  aria-label={t("pagination.previous", "Previous page")}
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>

                <div className="px-3 py-1.5 text-sm font-medium text-foreground whitespace-nowrap">
                  {t("pagination.page", "Page")}{" "}
                  <span className="font-bold">{meta.page}</span>{" "}
                  {t("pagination.of", "of")}{" "}
                  <span className="font-bold">{meta.totalPages}</span>
                </div>

                <button
                  onClick={() =>
                    setPage((p) => Math.min(meta.totalPages, p + 1))
                  }
                  disabled={page === meta.totalPages}
                  className="p-2 rounded-lg border border-border bg-surface hover:bg-surface-secondary disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  aria-label={t("pagination.next", "Next page")}
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
                <button
                  onClick={() => setPage(meta.totalPages)}
                  disabled={page === meta.totalPages}
                  className="p-2 rounded-lg border border-border bg-surface hover:bg-surface-secondary disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  aria-label={t("pagination.last", "Last page")}
                >
                  <ChevronsRight className="h-4 w-4" />
                </button>
              </div>
            </motion.div>
          )}
        </>
      )}

      {/* ================================================================
          VIEW MODAL
      ================================================================ */}
      <UserViewModal
        user={viewUser}
        onClose={() => setViewUser(null)}
        onEdit={(u) => {
          setViewUser(null);
          setEditUser(u);
        }}
        onToggle={(u) => {
          setViewUser(null);
          setConfirmUser(u);
        }}
        primaryColor={primaryColor}
        accentColor={accentColor}
      />

      {/* ================================================================
          EDIT MODAL
      ================================================================ */}
      <UserEditModal
        user={editUser}
        onClose={() => setEditUser(null)}
        onSuccess={() => {
          setEditUser(null);
          queryClient.invalidateQueries({ queryKey: platformKeys.users.all() });
          usersQuery.refetch();
        }}
        primaryColor={primaryColor}
        accentColor={accentColor}
      />

      {/* ================================================================
          CONFIRMATION MODAL
      ================================================================ */}
      <Modal
        isOpen={!!confirmUser}
        onClose={() => setConfirmUser(null)}
        title={
          confirmUser?.isActive
            ? t("platform.users.confirmDeactivateTitle", "Deactivate User?")
            : t("platform.users.confirmActivateTitle", "Activate User?")
        }
        size="sm"
        className="border border-border bg-card"
        contentClassName="bg-card"
      >
        {confirmUser && (
          <div className="space-y-5">
            <div
              className={`flex items-start gap-3 p-3 rounded-xl border ${
                confirmUser.isActive
                  ? "bg-destructive/5 border-destructive/20"
                  : "bg-success/5 border-success/20"
              }`}
            >
              {confirmUser.isActive ? (
                <AlertCircle className="h-5 w-5 text-destructive flex-shrink-0 mt-0.5" />
              ) : (
                <CheckCircle2 className="h-5 w-5 text-success flex-shrink-0 mt-0.5" />
              )}
              <div>
                <p className="text-sm font-medium text-foreground">
                  {confirmUser.isActive
                    ? t(
                        "platform.users.confirmDeactivateDesc",
                        "This user will lose access to all businesses immediately.",
                      )
                    : t(
                        "platform.users.confirmActivateDesc",
                        "This user will regain access to their businesses.",
                      )}
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-border p-3 space-y-2">
              <div className="flex items-center gap-3">
                <div
                  className="flex h-10 w-10 items-center justify-center rounded-full flex-shrink-0 font-bold text-sm"
                  style={{
                    background: `linear-gradient(135deg, ${primaryColor}, ${accentColor})`,
                    color: "var(--primary-foreground)",
                  }}
                >
                  {(
                    confirmUser.firstName?.[0] || confirmUser.email[0]
                  ).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-foreground truncate">
                    {confirmUser.firstName} {confirmUser.lastName}
                  </p>
                  <p className="text-xs text-muted-foreground truncate">
                    {confirmUser.email}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex gap-2 justify-end pt-4 border-t border-border">
              <Button
                variant="ghost"
                onClick={() => setConfirmUser(null)}
                disabled={toggleMutation.isPending}
              >
                {t("common.cancel", "Cancel")}
              </Button>
              <Button
                variant={confirmUser.isActive ? "danger" : "success"}
                onClick={handleConfirmToggle}
                isLoading={toggleMutation.isPending}
                loadingText={
                  confirmUser.isActive
                    ? t("common.deactivating", "Deactivating...")
                    : t("common.activating", "Activating...")
                }
              >
                {confirmUser.isActive ? (
                  <>
                    <UserX className="h-4 w-4" />
                    <span className="ml-1.5">
                      {t("common.confirmDeactivate", "Deactivate")}
                    </span>
                  </>
                ) : (
                  <>
                    <UserCheck className="h-4 w-4" />
                    <span className="ml-1.5">
                      {t("common.confirmActivate", "Activate")}
                    </span>
                  </>
                )}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

// ============================================================================
// ACTION BUTTON
// ============================================================================

interface ActionButtonProps {
  icon: React.ComponentType<{ className?: string }>;
  onClick: () => void;
  tooltip: string;
  color?: string;
  disabled?: boolean;
}

function ActionButton({
  icon: Icon,
  onClick,
  tooltip,
  color,
  disabled,
}: ActionButtonProps) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      title={tooltip}
      aria-label={tooltip}
      className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-surface hover:bg-surface-secondary transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
      style={color ? { color } : undefined}
    >
      <Icon className="h-3.5 w-3.5" />
    </button>
  );
}

// ============================================================================
// STAT CARD
// ============================================================================

interface StatCardProps {
  label: string;
  value: number;
  icon: React.ComponentType<{ className?: string }>;
  color: string;
}

function StatCard({ label, value, icon: Icon, color }: StatCardProps) {
  return (
    <Card className="relative overflow-hidden">
      <div
        className="absolute -top-8 -right-8 w-24 h-24 rounded-full blur-2xl opacity-20"
        style={{ background: color }}
      />
      <div className="relative flex items-center gap-3">
        <div
          className="flex h-10 w-10 items-center justify-center rounded-lg flex-shrink-0"
          style={{ background: `${color}15`, color }}
        >
          <Icon className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wide truncate">
            {label}
          </p>
          <p className="text-xl font-bold text-foreground">{value}</p>
        </div>
      </div>
    </Card>
  );
}

// ============================================================================
// VIEW MODAL
// ============================================================================

interface UserViewModalProps {
  user: PlatformUser | null;
  onClose: () => void;
  onEdit: (u: PlatformUser) => void;
  onToggle: (u: PlatformUser) => void;
  primaryColor: string;
  accentColor: string;
}

function UserViewModal({
  user,
  onClose,
  onEdit,
  onToggle,
  primaryColor,
  accentColor,
}: UserViewModalProps) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState<string | null>(null);

  const handleCopy = async (value: string, field: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(field);
      setTimeout(() => setCopied(null), 1500);
    } catch {
      /* ignore */
    }
  };

  if (!user) return null;

  const initials = (user.firstName?.[0] || user.email[0]).toUpperCase();
  const isAdmin = user.platformRole === "PLATFORM_ADMIN";

  return (
    <Modal
      isOpen={!!user}
      onClose={onClose}
      title={t("platform.users.viewTitle", "User Details")}
      size="lg"
      className="border border-border bg-card"
      contentClassName="bg-card"
    >
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-start gap-4">
          <div
            className="flex h-14 w-14 items-center justify-center rounded-full flex-shrink-0 font-bold text-lg"
            style={{
              background: `linear-gradient(135deg, ${primaryColor}, ${accentColor})`,
              color: "var(--primary-foreground)",
            }}
          >
            {initials}
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="text-lg font-bold text-foreground truncate">
              {user.firstName} {user.lastName}
            </h3>
            <div className="flex items-center gap-2 mt-1 flex-wrap">
              {isAdmin && (
                <span
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold"
                  style={{
                    background: `${primaryColor}15`,
                    color: primaryColor,
                  }}
                >
                  <ShieldCheck className="h-3 w-3" />
                  {t("platform.users.admin", "Platform Admin")}
                </span>
              )}
              <span
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium"
                style={{
                  background: user.isActive ? "#2D7D4615" : "#B2222215",
                  color: user.isActive ? "#2D7D46" : "#B22222",
                }}
              >
                {user.isActive ? (
                  <CheckCircle2 className="h-3 w-3" />
                ) : (
                  <Ban className="h-3 w-3" />
                )}
                {user.isActive
                  ? t("status.active", "Active")
                  : t("status.inactive", "Inactive")}
              </span>
            </div>
          </div>
        </div>

        {/* Contact info */}
        <div>
          <h4 className="text-xs font-bold text-muted-foreground uppercase tracking-wide mb-3 flex items-center gap-2">
            <User className="h-3.5 w-3.5" />
            {t("platform.users.contactInfo", "Contact Information")}
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <InfoRow
              label={t("platform.users.fields.email", "Email")}
              value={user.email}
              icon={Mail}
              onCopy={() => handleCopy(user.email, "email")}
              isCopied={copied === "email"}
            />
            {user.phone && (
              <InfoRow
                label={t("platform.users.fields.phone", "Phone")}
                value={user.phone}
                icon={Phone}
                onCopy={() => handleCopy(user.phone!, "phone")}
                isCopied={copied === "phone"}
              />
            )}
            <InfoRow
              label={t("platform.users.fields.userId", "User ID")}
              value={user.id}
              icon={Hash}
              mono
              onCopy={() => handleCopy(user.id, "id")}
              isCopied={copied === "id"}
            />
          </div>
        </div>

        {/* Account status */}
        <div className="pt-4 border-t border-border">
          <h4 className="text-xs font-bold text-muted-foreground uppercase tracking-wide mb-3 flex items-center gap-2">
            <Clock className="h-3.5 w-3.5" />
            {t("platform.users.accountInfo", "Account Status")}
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <InfoRow
              label={t("platform.users.fields.verified", "Email Verified")}
              value={
                user.emailVerifiedAt
                  ? formatDateTime(user.emailVerifiedAt)
                  : "Not verified"
              }
              icon={CheckCircle2}
            />
            <InfoRow
              label={t("platform.users.fields.lastLogin", "Last Login")}
              value={
                user.lastLoginAt
                  ? formatDateTime(user.lastLoginAt)
                  : "Never logged in"
              }
              icon={Clock}
            />
            <InfoRow
              label={t("platform.users.fields.memberSince", "Member Since")}
              value={formatDateTime(user.createdAt)}
              icon={Calendar}
            />
          </div>
        </div>

        {/* Businesses */}
        {user.businesses.length > 0 && (
          <div className="pt-4 border-t border-border">
            <h4 className="text-xs font-bold text-muted-foreground uppercase tracking-wide mb-3 flex items-center gap-2">
              <Building2 className="h-3.5 w-3.5" />
              {t("platform.users.businesses", "Businesses")} (
              {user.businesses.length})
            </h4>
            <div className="space-y-2">
              {user.businesses.map((biz) => (
                <div
                  key={biz.businessId}
                  className="flex items-start justify-between gap-3 p-3 rounded-xl border border-border bg-surface-secondary/50"
                >
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <div
                      className="flex h-8 w-8 items-center justify-center rounded-lg flex-shrink-0"
                      style={{
                        background: `${primaryColor}15`,
                        color: primaryColor,
                      }}
                    >
                      <Building2 className="h-3.5 w-3.5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-foreground truncate">
                        {biz.businessName}
                      </p>
                      <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                        <span className="text-[10px] text-muted-foreground">
                          {biz.businessStatus}
                        </span>
                        {biz.isOwner && (
                          <span
                            className="text-[10px] px-1.5 py-0.5 rounded-full font-semibold"
                            style={{
                              background: `${accentColor}20`,
                              color: accentColor,
                            }}
                          >
                            {t("platform.users.owner", "Owner")}
                          </span>
                        )}
                        <span
                          className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium ${
                            biz.membershipActive
                              ? "bg-success/10 text-success"
                              : "bg-destructive/10 text-destructive"
                          }`}
                        >
                          {biz.membershipActive
                            ? t("status.active", "Active")
                            : t("status.inactive", "Inactive")}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Actions */}
        <div className="flex flex-col sm:flex-row gap-2 pt-4 border-t border-border">
          <Button variant="outline" onClick={() => onEdit(user)} fullWidth>
            <Edit3 className="h-4 w-4" />
            <span className="ml-1.5">{t("common.edit", "Edit User")}</span>
          </Button>
          <Button
            variant={user.isActive ? "danger" : "success"}
            onClick={() => onToggle(user)}
            fullWidth
          >
            {user.isActive ? (
              <>
                <UserX className="h-4 w-4" />
                <span className="ml-1.5">
                  {t("common.deactivate", "Deactivate User")}
                </span>
              </>
            ) : (
              <>
                <UserCheck className="h-4 w-4" />
                <span className="ml-1.5">
                  {t("common.activate", "Activate User")}
                </span>
              </>
            )}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

// ============================================================================
// EDIT MODAL
// ============================================================================

interface UserEditModalProps {
  user: PlatformUser | null;
  onClose: () => void;
  onSuccess: () => void;
  primaryColor: string;
  accentColor: string;
}

function UserEditModal({
  user,
  onClose,
  onSuccess,
  primaryColor,
  accentColor,
}: UserEditModalProps) {
  const { t } = useTranslation();
  const { showToast } = useToast();

  const [formData, setFormData] = useState<EditUserForm>({
    firstName: "",
    lastName: "",
    phone: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (user) {
      setFormData({
        firstName: user.firstName,
        lastName: user.lastName,
        phone: user.phone || "",
      });
      setErrors({});
    }
  }, [user]);

  const updateMutation = useMutation({
    mutationFn: async (payload: EditUserForm) => {
      // Use the users API — but since this is platform admin,
      // we call platformApi or usersApi depending on your setup.
      // For platform admin, we need a dedicated endpoint.
      // Assuming platformApi supports updating users:
      return platformApi.updateUser(user!.id, {
        firstName: payload.firstName,
        lastName: payload.lastName,
        phone: payload.phone || null,
      });
    },
    onSuccess: () => {
      showToast(
        t("platform.users.updateSuccess", "User updated successfully"),
        "success",
      );
      onSuccess();
    },
    onError: (err: ApiError) => {
      showToast(
        err.message || t("platform.users.updateError", "Failed to update user"),
        "error",
      );
    },
  });

  const handleChange = (field: keyof EditUserForm, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const validate = (): boolean => {
    const newErrors: Record<string, string> = {};
    if (!formData.firstName.trim()) {
      newErrors.firstName = t(
        "platform.users.validation.firstNameRequired",
        "First name is required",
      );
    }
    if (!formData.lastName.trim()) {
      newErrors.lastName = t(
        "platform.users.validation.lastNameRequired",
        "Last name is required",
      );
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = () => {
    if (!validate()) return;
    updateMutation.mutate(formData);
  };

  if (!user) return null;

  const initials = (user.firstName?.[0] || user.email[0]).toUpperCase();

  return (
    <Modal
      isOpen={!!user}
      onClose={onClose}
      title={t("platform.users.editTitle", "Edit User")}
      size="lg"
      className="border border-border bg-card"
      contentClassName="bg-card"
    >
      <div className="space-y-5">
        {/* Info banner */}
        <div className="flex items-start gap-3 p-3 rounded-xl bg-information/5 border border-information/20">
          <Info className="h-4 w-4 text-information flex-shrink-0 mt-0.5" />
          <p className="text-xs text-muted-foreground">
            {t(
              "platform.users.editNotice",
              "Changes will be recorded in the audit log with your admin identity.",
            )}
          </p>
        </div>

        {/* User preview */}
        <div className="flex items-center gap-3 p-3 rounded-xl border border-border bg-surface-secondary/50">
          <div
            className="flex h-12 w-12 items-center justify-center rounded-full flex-shrink-0 font-bold text-base"
            style={{
              background: `linear-gradient(135deg, ${primaryColor}, ${accentColor})`,
              color: "var(--primary-foreground)",
            }}
          >
            {initials}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-foreground truncate">
              {user.firstName} {user.lastName}
            </p>
            <p className="text-xs text-muted-foreground truncate">
              {user.email}
            </p>
          </div>
        </div>

        {/* Form */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label={t("platform.users.fields.firstName", "First Name")}
            value={formData.firstName}
            onChange={(e) => handleChange("firstName", e.target.value)}
            error={errors.firstName}
            required
          />
          <Input
            label={t("platform.users.fields.lastName", "Last Name")}
            value={formData.lastName}
            onChange={(e) => handleChange("lastName", e.target.value)}
            error={errors.lastName}
            required
          />
          <div className="sm:col-span-2">
            <Input
              type="tel"
              label={t("platform.users.fields.phone", "Phone")}
              value={formData.phone}
              onChange={(e) => handleChange("phone", e.target.value)}
              leftIcon={<Phone className="h-4 w-4" />}
            />
          </div>
          <div className="sm:col-span-2">
            <Input
              type="email"
              label={t("platform.users.fields.email", "Email")}
              value={user.email}
              disabled
              helper={t(
                "platform.users.emailReadOnly",
                "Email cannot be changed by platform admins.",
              )}
              leftIcon={<Mail className="h-4 w-4" />}
            />
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-col sm:flex-row gap-2 justify-end pt-4 border-t border-border">
          <Button
            variant="ghost"
            onClick={onClose}
            disabled={updateMutation.isPending}
          >
            {t("common.cancel", "Cancel")}
          </Button>
          <Button
            onClick={handleSubmit}
            isLoading={updateMutation.isPending}
            loadingText={t("common.saving", "Saving...")}
          >
            <Save className="h-4 w-4" />
            <span className="ml-1.5">
              {t("common.saveChanges", "Save Changes")}
            </span>
          </Button>
        </div>
      </div>
    </Modal>
  );
}

// ============================================================================
// INFO ROW
// ============================================================================

interface InfoRowProps {
  label: string;
  value: string;
  icon: React.ComponentType<{ className?: string }>;
  mono?: boolean;
  onCopy?: () => void;
  isCopied?: boolean;
}

function InfoRow({
  label,
  value,
  icon: Icon,
  mono,
  onCopy,
  isCopied,
}: InfoRowProps) {
  return (
    <div className="flex items-start gap-2.5 p-3 rounded-xl border border-border bg-surface-secondary/50">
      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-muted-background text-muted-foreground flex-shrink-0">
        <Icon className="h-3.5 w-3.5" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wide">
          {label}
        </p>
        <div className="flex items-center gap-1.5 mt-0.5">
          <p
            className={`text-sm font-medium text-foreground truncate ${
              mono ? "font-mono text-xs" : ""
            }`}
          >
            {value}
          </p>
          {onCopy && (
            <button
              onClick={onCopy}
              className="flex-shrink-0 p-0.5 rounded hover:bg-surface transition-colors"
              title="Copy"
            >
              {isCopied ? (
                <Check className="h-3 w-3 text-success" />
              ) : (
                <Copy className="h-3 w-3 text-muted-foreground" />
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default PlatformUsersPage;
