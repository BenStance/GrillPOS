import { SortableTable } from "@/components/common/SortableTable";
// /features/platform/pages/PlatformPermissionsPage.tsx
import { useState, useMemo, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useTranslation } from "@/app/providers/LanguageProvider";
import { useQuery } from "@tanstack/react-query";
import {
  KeyRound,
  RefreshCw,
  Search,
  Sliders,
  X,
  Filter,
  Layers,
  CheckCircle2,
  Ban,
  Shield,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Hash,
  Info,
  Copy,
  Check,
  Eye,
} from "lucide-react";
import {
  platformApi,
  type PlatformPermission,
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
import { useTheme } from "@/app/providers/ThemeProvider";
import { useDebounce } from "@/hooks/useDebounce";
import { useToast } from "@/components/ui/Toast";
import type { ApiError } from "@/types/api.types";

// ============================================================================
// TYPES
// ============================================================================

type StatusFilter = "ALL" | "ACTIVE" | "INACTIVE";

// ============================================================================
// HELPERS
// ============================================================================

const PAGE_SIZE_OPTIONS = [12, 24, 48, 96];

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

// ============================================================================
// MAIN PAGE
// ============================================================================

export default function PlatformPermissionsPage() {
  const { t } = useTranslation();
  const { colorPalette } = useTheme();
  const { showToast } = useToast();

  const primaryColor = colorPalette?.primary || "#C73A2B";
  const accentColor = colorPalette?.accent || "#D4A843";

  // ---- State ----
  const [search, setSearch] = useState("");
  const [moduleFilter, setModuleFilter] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(24);
  const [showFilters, setShowFilters] = useState(false);
  const [viewPermission, setViewPermission] =
    useState<PlatformPermission | null>(null);

  const debouncedSearch = useDebounce(search.trim(), 400);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, moduleFilter, statusFilter, limit]);

  // ---- Query ----
  const permissionsQuery = useQuery({
    queryKey: platformKeys.permissions.list(),
    queryFn: ({ signal }) => platformApi.permissions({ signal }),
  });

  const allPermissions = (permissionsQuery.data?.data ??
    []) as PlatformPermission[];

  const isFetching = permissionsQuery.isFetching;
  const error = permissionsQuery.error as ApiError | null;

  // ---- Extract unique modules ----
  const modules = useMemo(() => {
    const set = new Set<string>();
    allPermissions.forEach((p) => {
      if (p.module) set.add(p.module);
    });
    return Array.from(set).sort();
  }, [allPermissions]);

  // ---- Extract unique scopes ----
  const scopes = useMemo(() => {
    const set = new Set<string>();
    allPermissions.forEach((p) => {
      if (p.scope) set.add(p.scope);
    });
    return Array.from(set).sort();
  }, [allPermissions]);

  // ---- Client-side filtering ----
  const filteredPermissions = useMemo(() => {
    return allPermissions.filter((permission) => {
      if (debouncedSearch) {
        const q = debouncedSearch.toLowerCase();
        const matchesSearch = [
          permission.name,
          permission.code,
          permission.module,
          permission.description,
          permission.scope,
        ].some((v) => v?.toLowerCase().includes(q));
        if (!matchesSearch) return false;
      }
      if (moduleFilter !== "ALL" && permission.module !== moduleFilter) {
        return false;
      }
      if (statusFilter === "ACTIVE" && !permission.isActive) return false;
      if (statusFilter === "INACTIVE" && permission.isActive) return false;
      return true;
    });
  }, [allPermissions, debouncedSearch, moduleFilter, statusFilter]);

  // ---- Pagination ----
  const totalPages = Math.max(
    1,
    Math.ceil(filteredPermissions.length / limit),
  );
  const visible = filteredPermissions.slice(
    (page - 1) * limit,
    page * limit,
  );
  const startIndex = filteredPermissions.length
    ? (page - 1) * limit + 1
    : 0;
  const endIndex = Math.min(page * limit, filteredPermissions.length);

  // ---- Stats ----
  const stats = useMemo(() => {
    const active = allPermissions.filter((p) => p.isActive).length;
    const inactive = allPermissions.filter((p) => !p.isActive).length;
    return {
      total: allPermissions.length,
      active,
      inactive,
      modules: modules.length,
      scopes: scopes.length,
    };
  }, [allPermissions, modules.length, scopes.length]);

  // ---- Handlers ----
  const handleRefresh = () => permissionsQuery.refetch();

  const clearFilters = () => {
    setSearch("");
    setModuleFilter("ALL");
    setStatusFilter("ALL");
    setPage(1);
  };

  const handleView = (permission: PlatformPermission) => {
    setViewPermission(permission);
  };

  const hasActiveFilters =
    search !== "" || moduleFilter !== "ALL" || statusFilter !== "ALL";

  const statusOptions: Array<{ value: StatusFilter; label: string }> = [
    { value: "ALL", label: t("filter.all", "All") },
    { value: "ACTIVE", label: t("status.active", "Active") },
    { value: "INACTIVE", label: t("status.inactive", "Inactive") },
  ];

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      showToast(
        t("platform.permissions.copied", "Permission code copied"),
        "success",
      );
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = code;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
      showToast(
        t("platform.permissions.copied", "Permission code copied"),
        "success",
      );
    }
  };

  if (permissionsQuery.isLoading) {
    return (
      <LoadingScreen
        fullScreen
        text={t("platform.permissions.loading", "Loading permissions...")}
      />
    );
  }

  return (
    <div className="space-y-6 pb-10">
      {/* HEADER */}
      <PageHeader
        title={t("platform.permissions.title", "Permissions Catalogue")}
        subtitle={t(
          "platform.permissions.subtitle",
          "View every platform, business, and branch capability from one catalogue.",
        )}
        icon={<KeyRound className="h-6 w-6" />}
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

      {/* ERROR */}
      {error && (
        <Alert variant="error" dismissible onDismiss={handleRefresh}>
          {error.message ||
            t("platform.permissions.error", "Failed to load permissions")}
        </Alert>
      )}

      {/* STATS CARDS */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="grid gap-3 grid-cols-2 lg:grid-cols-4"
      >
        <StatCard
          label={t("platform.permissions.stats.total", "Total")}
          value={stats.total}
          icon={KeyRound}
          color={primaryColor}
        />
        <StatCard
          label={t("platform.permissions.stats.active", "Active")}
          value={stats.active}
          icon={CheckCircle2}
          color="#2D7D46"
        />
        <StatCard
          label={t("platform.permissions.stats.modules", "Modules")}
          value={stats.modules}
          icon={Layers}
          color={accentColor}
        />
        <StatCard
          label={t("platform.permissions.stats.scopes", "Scopes")}
          value={stats.scopes}
          icon={Shield}
          color="#3A6B8C"
        />
      </motion.div>

      {/* FILTERS */}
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
              aria-label={t(
                "platform.permissions.searchLabel",
                "Search permissions",
              )}
              placeholder={t(
                "platform.permissions.searchPlaceholder",
                "Search by name, code, module, or description...",
              )}
              leftIcon={<Search className="h-4 w-4" />}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant={
                showFilters || hasActiveFilters ? "primary" : "outline"
              }
              size="sm"
              onClick={() => setShowFilters((v) => !v)}
              className="relative"
            >
              <Sliders className="h-4 w-4" />
              <span className="ml-1.5">
                {t("filter.filters", "Filters")}
              </span>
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
              className="border-t border-border px-4 py-4 overflow-hidden space-y-4"
            >
              {/* Status filter */}
              <div className="flex flex-wrap gap-3 items-center">
                <div className="flex items-center gap-2">
                  <Filter className="h-4 w-4 text-muted-foreground" />
                  <span className="text-xs font-medium text-muted-foreground">
                    {t("filter.status", "Status")}:
                  </span>
                  <div className="flex flex-wrap items-center gap-1 p-0.5 rounded-lg border border-border bg-background">
                    {statusOptions.map((option) => (
                      <button
                        key={option.value}
                        onClick={() => setStatusFilter(option.value)}
                        className={`px-3 py-1 text-xs font-medium rounded-md transition-all ${
                          statusFilter === option.value
                            ? "bg-primary text-primary-foreground shadow-sm"
                            : "text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        {option.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Module filter */}
              {modules.length > 0 && (
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <Layers className="h-4 w-4 text-muted-foreground" />
                    <span className="text-xs font-medium text-muted-foreground">
                      {t("filter.module", "Module")}:
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      onClick={() => setModuleFilter("ALL")}
                      className={`px-2.5 py-1 text-xs font-medium rounded-full transition-all ${
                        moduleFilter === "ALL"
                          ? "bg-primary text-primary-foreground"
                          : "bg-surface-secondary text-muted-foreground hover:bg-surface-secondary/80"
                      }`}
                    >
                      {t("filter.all", "All")}
                      <span className="ml-1.5 opacity-70">
                        ({allPermissions.length})
                      </span>
                    </button>
                    {modules.map((mod) => {
                      const count = allPermissions.filter(
                        (p) => p.module === mod,
                      ).length;
                      return (
                        <button
                          key={mod}
                          onClick={() => setModuleFilter(mod)}
                          className={`px-2.5 py-1 text-xs font-medium rounded-full transition-all ${
                            moduleFilter === mod
                              ? "bg-primary text-primary-foreground"
                              : "bg-surface-secondary text-muted-foreground hover:bg-surface-secondary/80"
                          }`}
                        >
                          {mod}
                          <span className="ml-1.5 opacity-70">({count})</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>

      {/* MAIN CONTENT */}
      {visible.length === 0 ? (
        <Card>
          <EmptyState
            icon={<KeyRound className="h-12 w-12" />}
            title={
              hasActiveFilters
                ? t(
                    "platform.permissions.noResults",
                    "No matching permissions",
                  )
                : t("platform.permissions.empty", "No permissions found")
            }
            description={
              hasActiveFilters
                ? t(
                    "platform.permissions.noResultsDesc",
                    "Try adjusting your search or filters.",
                  )
                : t(
                    "platform.permissions.emptyDesc",
                    "Permissions will appear here when configured.",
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
          {/* PERMISSIONS TABLE */}
          <Card padding="none" className="overflow-hidden">
            <div className="overflow-x-auto">
              <SortableTable className="w-full min-w-[900px] text-left">
                <thead className="border-b border-border bg-surface-secondary/60 text-[11px] uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Permission</th>
                    <th className="px-5 py-3 font-semibold">Code</th>
                    <th className="px-5 py-3 font-semibold">Module</th>
                    <th className="px-5 py-3 font-semibold">Scope</th>
                    <th className="px-5 py-3 font-semibold">Status</th>
                    <th className="px-5 py-3 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {visible.map((permission) => (
                    <tr
                      key={permission.id}
                      className="transition-colors hover:bg-surface-secondary/40"
                    >
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <span
                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
                            style={{
                              background: `${primaryColor}15`,
                              color: primaryColor,
                            }}
                          >
                            <KeyRound className="h-4 w-4" />
                          </span>
                          <div className="min-w-0">
                            <p className="max-w-xs truncate text-sm font-semibold text-foreground">
                              {permission.name}
                            </p>
                            <p className="max-w-xs truncate text-xs text-muted-foreground">
                              {permission.description || "No description"}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        <code className="rounded-md bg-muted-background px-2 py-1 text-[11px] text-foreground">
                          {permission.code}
                        </code>
                      </td>
                      <td className="px-5 py-4 text-sm text-foreground">
                        {permission.module}
                      </td>
                      <td className="px-5 py-4">
                        <span className="rounded-full border border-border bg-surface-secondary px-2.5 py-1 text-[11px] font-semibold text-foreground">
                          {permission.scope}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
                            permission.isActive
                              ? "bg-success/10 text-success"
                              : "bg-destructive/10 text-destructive"
                          }`}
                        >
                          {permission.isActive ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex justify-end gap-1">
                          <button
                            type="button"
                            title="Copy code"
                            aria-label="Copy permission code"
                            onClick={() => handleCopyCode(permission.code)}
                            className="rounded-lg border border-border p-2 text-muted-foreground transition hover:border-primary/40 hover:bg-primary/5 hover:text-primary"
                          >
                            <Copy className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            title="View details"
                            aria-label="View permission details"
                            onClick={() => handleView(permission)}
                            className="rounded-lg border border-border p-2 text-muted-foreground transition hover:border-primary/40 hover:bg-primary/5 hover:text-primary"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </SortableTable>
            </div>
          </Card>

          {/* PAGINATION */}
          {filteredPermissions.length > 0 && (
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
                    {filteredPermissions.length}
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
                  <span className="font-bold">{page}</span>{" "}
                  {t("pagination.of", "of")}{" "}
                  <span className="font-bold">{totalPages}</span>
                </div>

                <button
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page === totalPages}
                  className="p-2 rounded-lg border border-border bg-surface hover:bg-surface-secondary disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  aria-label={t("pagination.next", "Next page")}
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
                <button
                  onClick={() => setPage(totalPages)}
                  disabled={page === totalPages}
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

      {/* VIEW MODAL */}
      <PermissionViewModal
        permission={viewPermission}
        onClose={() => setViewPermission(null)}
        primaryColor={primaryColor}
        accentColor={accentColor}
        onCopyCode={handleCopyCode}
      />
    </div>
  );
}

// ============================================================================
// PERMISSION CARD
// ============================================================================

interface PermissionCardProps {
  permission: PlatformPermission;
  primaryColor: string;
  accentColor: string;
  onCopyCode: () => void;
  onView: () => void;
}

function PermissionCard({
  permission,
  primaryColor,
  accentColor,
  onCopyCode,
  onView,
}: PermissionCardProps) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    onCopyCode();
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <Card className="h-full flex flex-col group hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="flex items-start gap-3 min-w-0 flex-1">
          <div
            className="flex h-10 w-10 items-center justify-center rounded-xl flex-shrink-0"
            style={{ background: `${primaryColor}15`, color: primaryColor }}
          >
            <KeyRound className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-foreground truncate">
              {permission.name}
            </p>
            <button
              onClick={handleCopy}
              className="mt-0.5 inline-flex items-center gap-1.5 group/code max-w-full"
              title={t(
                "platform.permissions.copyHint",
                "Click to copy permission code",
              )}
            >
              <span className="font-mono text-[11px] text-primary truncate">
                {permission.code}
              </span>
              {copied ? (
                <Check className="h-3 w-3 text-success flex-shrink-0" />
              ) : (
                <Copy className="h-3 w-3 text-muted-foreground opacity-0 group-hover/code:opacity-100 transition-opacity flex-shrink-0" />
              )}
            </button>
          </div>
        </div>
        <span
          className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide whitespace-nowrap"
          style={{
            background: permission.isActive ? "#2D7D4615" : "#B2222215",
            color: permission.isActive ? "#2D7D46" : "#B22222",
          }}
        >
          {permission.isActive ? (
            <CheckCircle2 className="h-3 w-3" />
          ) : (
            <Ban className="h-3 w-3" />
          )}
          {permission.isActive
            ? t("status.active", "Active")
            : t("status.inactive", "Inactive")}
        </span>
      </div>

      <p className="text-xs text-muted-foreground leading-relaxed line-clamp-2 mb-3 flex-1">
        {permission.description ||
          t("platform.permissions.noDescription", "No description provided.")}
      </p>

      <div className="flex flex-wrap items-center gap-1.5 pt-3 border-t border-border mb-3">
        <span
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold"
          style={{ background: `${accentColor}15`, color: accentColor }}
        >
          <Layers className="h-2.5 w-2.5" />
          {permission.module}
        </span>
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-surface-secondary text-[10px] font-semibold text-muted-foreground">
          <Shield className="h-2.5 w-2.5" />
          {permission.scope}
        </span>
        {permission.code && permission.code.includes(".") && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-muted-background text-[10px] font-mono text-muted-foreground">
            <Hash className="h-2.5 w-2.5" />
            {permission.code.split(".")[0]}
          </span>
        )}
      </div>

      <Button
        variant="outline"
        size="sm"
        onClick={onView}
        fullWidth
        className="mt-auto"
      >
        <Eye className="h-3.5 w-3.5" />
        <span className="ml-1.5">{t("common.view", "View")}</span>
      </Button>
    </Card>
  );
}

// ============================================================================
// VIEW MODAL
// ============================================================================

interface PermissionViewModalProps {
  permission: PlatformPermission | null;
  onClose: () => void;
  primaryColor: string;
  accentColor: string;
  onCopyCode: (code: string) => void;
}

function PermissionViewModal({
  permission,
  onClose,
  primaryColor,
  accentColor,
  onCopyCode,
}: PermissionViewModalProps) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);

  if (!permission) return null;

  const handleCopy = () => {
    onCopyCode(permission.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <Modal
      isOpen={!!permission}
      onClose={onClose}
      title={t("platform.permissions.viewTitle", "Permission Details")}
      size="lg"
      className="border border-border bg-card"
      contentClassName="bg-card"
    >
      <div className="space-y-5">
        {/* Header */}
        <div className="flex items-start gap-4">
          <div
            className="flex h-14 w-14 items-center justify-center rounded-xl flex-shrink-0"
            style={{
              background: `linear-gradient(135deg, ${primaryColor}, ${accentColor})`,
              color: "var(--primary-foreground)",
            }}
          >
            <KeyRound className="h-7 w-7" />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="text-lg font-bold text-foreground truncate">
              {permission.name}
            </h3>
            <button
              onClick={handleCopy}
              className="mt-1 inline-flex items-center gap-1.5 group/code"
            >
              <span className="font-mono text-xs text-primary">
                {permission.code}
              </span>
              {copied ? (
                <Check className="h-3.5 w-3.5 text-success" />
              ) : (
                <Copy className="h-3.5 w-3.5 text-muted-foreground opacity-60 group-hover/code:opacity-100 transition-opacity" />
              )}
            </button>
            <div className="flex items-center gap-2 mt-2 flex-wrap">
              <span
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium"
                style={{
                  background: permission.isActive ? "#2D7D4615" : "#B2222215",
                  color: permission.isActive ? "#2D7D46" : "#B22222",
                }}
              >
                {permission.isActive ? (
                  <CheckCircle2 className="h-3 w-3" />
                ) : (
                  <Ban className="h-3 w-3" />
                )}
                {permission.isActive
                  ? t("status.active", "Active")
                  : t("status.inactive", "Inactive")}
              </span>
            </div>
          </div>
        </div>

        {/* Description */}
        <div className="p-3 rounded-xl border border-border bg-surface-secondary/50">
          <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wide mb-1">
            {t("platform.permissions.fields.description", "Description")}
          </p>
          <p className="text-sm text-foreground">
            {permission.description ||
              t(
                "platform.permissions.noDescription",
                "No description provided.",
              )}
          </p>
        </div>

        {/* Grid of details */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <InfoRow
            label={t("platform.permissions.fields.module", "Module")}
            value={permission.module}
            icon={Layers}
          />
          <InfoRow
            label={t("platform.permissions.fields.scope", "Scope")}
            value={permission.scope}
            icon={Shield}
          />
          <InfoRow
            label={t("platform.permissions.fields.created", "Created")}
            value={formatDate(permission.createdAt)}
            icon={Info}
          />
          <InfoRow
            label={t("platform.permissions.fields.id", "Permission ID")}
            value={permission.id}
            icon={Hash}
            mono
          />
        </div>

        {/* Close */}
        <div className="pt-4 border-t border-border flex justify-end">
          <Button variant="outline" onClick={onClose}>
            {t("common.close", "Close")}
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
}

function InfoRow({ label, value, icon: Icon, mono }: InfoRowProps) {
  return (
    <div className="flex items-start gap-2.5 p-3 rounded-xl border border-border bg-surface-secondary/50">
      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-muted-background text-muted-foreground flex-shrink-0">
        <Icon className="h-3.5 w-3.5" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wide">
          {label}
        </p>
        <p
          className={`text-sm font-medium text-foreground truncate mt-0.5 ${
            mono ? "font-mono text-xs" : ""
          }`}
        >
          {value}
        </p>
      </div>
    </div>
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
