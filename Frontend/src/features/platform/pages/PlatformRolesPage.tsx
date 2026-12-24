import { SortableTable } from "@/components/common/SortableTable";
import { createId } from "@/lib/random-id";
import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "@/app/providers/LanguageProvider";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Eye,
  KeyRound,
  Lock,
  RefreshCw,
  Search,
  Shield,
  ShieldCheck,
} from "lucide-react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { EmptyState } from "@/components/common/EmptyState";
import { LoadingScreen } from "@/components/common/LoadingScreen";
import { PageHeader } from "@/components/common/PageHeader";
import { useToast } from "@/components/ui/Toast";
import { useDebounce } from "@/hooks/useDebounce";
import {
  platformApi,
  type PlatformPermission,
  type PlatformRole,
  type PlatformRoleUpdate,
} from "@/features/platform/api/platform.api";
import { platformKeys } from "@/features/platform/api/platform.keys";
import type { ApiError } from "@/types/api.types";

const PAGE_SIZES = [10, 20, 50];
const errorMessage = (error: unknown, fallback: string) =>
  (error as ApiError | null)?.message || fallback;

export default function PlatformRolesPage() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [businessFilter, setBusinessFilter] = useState("ALL");
  const [viewRole, setViewRole] = useState<PlatformRole | null>(null);
  const [editRole, setEditRole] = useState<PlatformRole | null>(null);
  const [permissionsRole, setPermissionsRole] = useState<PlatformRole | null>(
    null,
  );
  const debouncedSearch = useDebounce(search.trim(), 350);
  const rolesQuery = useQuery({
    queryKey: platformKeys.roles.list(),
    queryFn: ({ signal }) => platformApi.roles({ signal }),
  });
  const roles = rolesQuery.data?.data ?? [];
  const filtered = useMemo(() => {
    const query = debouncedSearch.toLowerCase();
    return roles.filter(
      (role) =>
        (businessFilter === "ALL" ||
          (businessFilter === "PLATFORM"
            ? role.businessId === null
            : role.businessId === businessFilter)) &&
        (!query ||
          [role.name, role.code, role.description, role.businessName]
            .filter(Boolean)
            .some((value) => value!.toLowerCase().includes(query))),
    );
  }, [businessFilter, debouncedSearch, roles]);
  const businesses = useMemo(
    () =>
      Array.from(
        new Map(
          roles
            .filter((role) => role.businessId && role.businessName)
            .map((role) => [role.businessId!, role.businessName!]),
        ),
      ).sort((a, b) => a[1].localeCompare(b[1])),
    [roles],
  );
  const totalPages = Math.max(1, Math.ceil(filtered.length / limit));
  const visible = filtered.slice((page - 1) * limit, page * limit);

  useEffect(() => setPage(1), [businessFilter, debouncedSearch, limit]);
  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  const refreshRoles = () =>
    queryClient.invalidateQueries({ queryKey: platformKeys.roles.all() });

  if (rolesQuery.isLoading)
    return (
      <LoadingScreen text={t("platform.roles.loading", "Loading roles...")} />
    );

  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title={t("platform.roles.title", "Platform Roles")}
        subtitle={t(
          "platform.roles.subtitle",
          "Review platform roles and securely manage their permission grants.",
        )}
        icon={<ShieldCheck className="h-6 w-6" />}
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() => rolesQuery.refetch()}
            disabled={rolesQuery.isFetching}
          >
            <RefreshCw
              className={`h-4 w-4 ${rolesQuery.isFetching ? "animate-spin" : ""}`}
            />
            <span className="ml-2 hidden sm:inline">
              {t("common.refresh", "Refresh")}
            </span>
          </Button>
        }
      />
      {rolesQuery.error && (
        <Alert variant="error">
          {errorMessage(
            rolesQuery.error,
            t("platform.roles.error", "Unable to load platform roles"),
          )}
        </Alert>
      )}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Metric
          label={t("platform.roles.stats.total", "Total roles")}
          value={roles.length}
          icon={Shield}
        />
        <Metric
          label={t("platform.roles.stats.active", "Active roles")}
          value={roles.filter((role) => role.isActive).length}
          icon={ShieldCheck}
        />
        <Metric
          label={t("platform.roles.stats.businesses", "Businesses")}
          value={businesses.length}
          icon={Lock}
        />
        <Metric
          label={t("platform.roles.stats.grants", "Permission grants")}
          value={roles.reduce((sum, role) => sum + role.permissions.length, 0)}
          icon={KeyRound}
        />
      </div>
      <Card padding="none" className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-border p-4 md:flex-row">
          <div className="flex-1">
            <Input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              leftIcon={<Search className="h-4 w-4" />}
              placeholder={t(
                "platform.roles.searchPlaceholder",
                "Search role, code or business...",
              )}
              aria-label={t("platform.roles.searchLabel", "Search roles")}
            />
          </div>
          <select
            value={businessFilter}
            onChange={(event) => setBusinessFilter(event.target.value)}
            className="min-h-10 rounded-xl border border-border bg-background px-3 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
          >
            <option value="ALL">All businesses and platform</option>
            <option value="PLATFORM">Platform only</option>
            {businesses.map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </div>
        {visible.length === 0 ? (
          <EmptyState
            icon={<Shield className="h-11 w-11" />}
            title={t("platform.roles.empty", "No platform roles found")}
            description={t(
              "platform.roles.emptyDescription",
              "Try changing the search term.",
            )}
          />
        ) : (
          <div className="overflow-x-auto">
            <SortableTable className="w-full min-w-[820px] text-left">
              <thead className="border-b border-border bg-surface-secondary/60 text-[11px] uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-5 py-3 font-semibold">Role</th>
                  <th className="px-5 py-3 font-semibold">Business / Scope</th>
                  <th className="px-5 py-3 font-semibold">Code</th>
                  <th className="px-5 py-3 font-semibold">Permissions</th>
                  <th className="px-5 py-3 font-semibold">Status</th>
                  <th className="px-5 py-3 text-right font-semibold">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {visible.map((role) => (
                  <tr
                    key={role.id}
                    className="transition-colors hover:bg-surface-secondary/40"
                  >
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                          {role.isSystemRole ? (
                            <ShieldCheck className="h-5 w-5" />
                          ) : (
                            <Shield className="h-5 w-5" />
                          )}
                        </span>
                        <div className="min-w-0">
                          <p className="font-semibold text-foreground">
                            {role.name}
                          </p>
                          <p className="max-w-xs truncate text-xs text-muted-foreground">
                            {role.description || "No description"}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <p className="max-w-48 truncate text-sm font-medium text-foreground">
                        {role.businessName || "GrillQ Platform"}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        {role.businessId ? "Business role" : "Global role"}
                      </p>
                    </td>
                    <td className="px-5 py-4">
                      <code className="rounded-md bg-muted-background px-2 py-1 text-xs text-foreground">
                        {role.code}
                      </code>
                    </td>
                    <td className="px-5 py-4">
                      <span className="inline-flex items-center gap-1.5 text-sm text-foreground">
                        <KeyRound className="h-4 w-4 text-primary" />
                        {role.permissions.length}
                      </span>
                    </td>
                    <td className="px-5 py-4">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${role.isActive ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive"}`}
                      >
                        {role.isActive ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex justify-end gap-1">
                        <IconButton
                          label="View"
                          onClick={() => setViewRole(role)}
                          icon={<Eye className="h-4 w-4" />}
                        />
                        <IconButton
                          label="Edit"
                          onClick={() => setEditRole(role)}
                          icon={<Edit3 className="h-4 w-4" />}
                        />
                        <IconButton
                          label={
                            role.code === "OWNER"
                              ? "Owner permissions are fixed"
                              : "Manage permissions"
                          }
                          disabled={role.code === "OWNER"}
                          onClick={() => setPermissionsRole(role)}
                          icon={<KeyRound className="h-4 w-4" />}
                        />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </SortableTable>
          </div>
        )}
        {filtered.length > 0 && (
          <Pagination
            page={page}
            totalPages={totalPages}
            total={filtered.length}
            limit={limit}
            onPage={setPage}
            onLimit={setLimit}
          />
        )}
      </Card>
      <RoleViewModal role={viewRole} onClose={() => setViewRole(null)} />
      <RoleEditModal
        role={editRole}
        onClose={() => setEditRole(null)}
        onSaved={(role) => {
          setEditRole(null);
          setViewRole(role);
          refreshRoles();
        }}
      />
      <RolePermissionsModal
        role={permissionsRole}
        onClose={() => setPermissionsRole(null)}
        onSaved={() => {
          setPermissionsRole(null);
          refreshRoles();
        }}
      />
    </div>
  );
}

function Metric({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value: number;
  icon: React.ComponentType<{ className?: string }>;
}) {
  return (
    <Card className="relative overflow-hidden">
      <div className="absolute -right-5 -top-5 h-20 w-20 rounded-full bg-primary/10 blur-xl" />
      <div className="relative flex items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <Icon className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <p className="truncate text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
            {label}
          </p>
          <p className="text-xl font-bold text-foreground">{value}</p>
        </div>
      </div>
    </Card>
  );
}

function IconButton({
  label,
  onClick,
  icon,
  disabled = false,
}: {
  label: string;
  onClick: () => void;
  icon: React.ReactNode;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="rounded-lg border border-border p-2 text-muted-foreground transition hover:border-primary/40 hover:bg-primary/5 hover:text-primary disabled:cursor-not-allowed disabled:opacity-40"
    >
      {icon}
    </button>
  );
}

function Pagination({
  page,
  totalPages,
  total,
  limit,
  onPage,
  onLimit,
}: {
  page: number;
  totalPages: number;
  total: number;
  limit: number;
  onPage: (page: number) => void;
  onLimit: (limit: number) => void;
}) {
  return (
    <div className="flex flex-col gap-3 border-t border-border px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-3 text-xs text-muted-foreground">
        <span>
          {total} result{total === 1 ? "" : "s"}
        </span>
        <select
          value={limit}
          onChange={(event) => onLimit(Number(event.target.value))}
          className="rounded-lg border border-border bg-background px-2 py-1.5 text-foreground"
        >
          {PAGE_SIZES.map((size) => (
            <option key={size} value={size}>
              {size} / page
            </option>
          ))}
        </select>
      </div>
      <div className="flex items-center justify-end gap-2">
        <Button
          variant="outline"
          size="sm"
          disabled={page === 1}
          onClick={() => onPage(page - 1)}
        >
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <span className="min-w-20 text-center text-xs text-muted-foreground">
          {page} / {totalPages}
        </span>
        <Button
          variant="outline"
          size="sm"
          disabled={page === totalPages}
          onClick={() => onPage(page + 1)}
        >
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}

function RoleViewModal({
  role,
  onClose,
}: {
  role: PlatformRole | null;
  onClose: () => void;
}) {
  return (
    <Modal
      isOpen={!!role}
      onClose={onClose}
      title="Role details"
      size="lg"
      className="border border-border bg-card"
      contentClassName="bg-card"
    >
      {role && (
        <div className="space-y-5">
          <div className="rounded-xl border border-border bg-surface-secondary/40 p-4">
            <div className="flex items-start gap-3">
              <ShieldCheck className="mt-0.5 h-6 w-6 text-primary" />
              <div>
                <h3 className="font-bold text-foreground">{role.name}</h3>
                <code className="text-xs text-muted-foreground">
                  {role.code}
                </code>
                <p className="mt-1 text-xs font-medium text-primary">
                  {role.businessName || "GrillQ Platform"}
                </p>
                <p className="mt-2 text-sm text-muted-foreground">
                  {role.description || "No description provided."}
                </p>
              </div>
            </div>
          </div>
          <div>
            <div className="mb-3 flex items-center justify-between">
              <h4 className="text-sm font-semibold text-foreground">
                Assigned permissions
              </h4>
              <span className="text-xs text-muted-foreground">
                {role.permissions.length}
              </span>
            </div>
            <PermissionChips permissions={role.permissions} />
          </div>
          <div className="flex justify-end border-t border-border pt-4">
            <Button variant="outline" onClick={onClose}>
              Close
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}

function RoleEditModal({
  role,
  onClose,
  onSaved,
}: {
  role: PlatformRole | null;
  onClose: () => void;
  onSaved: (role: PlatformRole) => void;
}) {
  const { showToast } = useToast();
  const [form, setForm] = useState<PlatformRoleUpdate>({});
  useEffect(
    () =>
      setForm(role ? { name: role.name, description: role.description } : {}),
    [role],
  );
  const mutation = useMutation({
    mutationFn: (payload: PlatformRoleUpdate) =>
      platformApi.updateRole(role!.id, payload, { idempotencyKey: createId() }),
    onSuccess: (response) => {
      showToast("Role updated successfully", "success");
      onSaved(response.data);
    },
    onError: (error) =>
      showToast(errorMessage(error, "Unable to update role"), "error"),
  });
  return (
    <Modal
      isOpen={!!role}
      onClose={onClose}
      title="Edit platform role"
      size="md"
      className="border border-border bg-card"
      contentClassName="bg-card"
    >
      {role && (
        <div className="space-y-4">
          <Alert variant="info">
            The protected role code and active status cannot be changed.
          </Alert>
          <Input
            label="Role name"
            value={form.name ?? ""}
            onChange={(event) =>
              setForm((current) => ({ ...current, name: event.target.value }))
            }
          />
          <label className="block space-y-1.5">
            <span className="text-sm font-medium text-foreground">
              Description
            </span>
            <textarea
              rows={4}
              value={form.description ?? ""}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  description: event.target.value,
                }))
              }
              className="w-full resize-none rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15"
            />
          </label>
          <div className="flex justify-end gap-2 border-t border-border pt-4">
            <Button
              variant="ghost"
              onClick={onClose}
              disabled={mutation.isPending}
            >
              Cancel
            </Button>
            <Button
              onClick={() =>
                mutation.mutate({
                  name: form.name?.trim(),
                  description: form.description?.trim() || null,
                })
              }
              isLoading={mutation.isPending}
              disabled={!form.name?.trim()}
            >
              Save changes
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}

function RolePermissionsModal({
  role,
  onClose,
  onSaved,
}: {
  role: PlatformRole | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { showToast } = useToast();
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  useEffect(() => {
    setSelected(role?.permissions.map((permission) => permission.id) ?? []);
    setSearch("");
  }, [role]);
  const permissionScope = role?.businessId ? "BUSINESS" : "PLATFORM";
  const permissionsQuery = useQuery({
    queryKey: platformKeys.permissions.list({ scope: permissionScope }),
    queryFn: ({ signal }) => platformApi.permissions({ signal }),
    enabled: !!role,
  });
  const permissions = (permissionsQuery.data?.data ?? []).filter(
    (permission) =>
      permission.isActive &&
      (role?.businessId
        ? permission.scope !== "PLATFORM"
        : permission.scope === "PLATFORM"),
  );
  const visible = permissions.filter((permission) =>
    [permission.name, permission.code, permission.module].some((value) =>
      value.toLowerCase().includes(search.toLowerCase()),
    ),
  );
  const mutation = useMutation({
    mutationFn: () =>
      platformApi.setRolePermissions(role!.id, selected, {
        idempotencyKey: createId(),
      }),
    onSuccess: () => {
      showToast("Role permissions updated", "success");
      onSaved();
    },
    onError: (error) =>
      showToast(errorMessage(error, "Unable to update permissions"), "error"),
  });
  const toggle = (id: string) =>
    setSelected((current) =>
      current.includes(id)
        ? current.filter((value) => value !== id)
        : [...current, id],
    );
  return (
    <Modal
      isOpen={!!role}
      onClose={onClose}
      title={`Manage permissions${role ? ` — ${role.name}` : ""}`}
      size="xl"
      className="border border-border bg-card"
      contentClassName="bg-card"
    >
      {role && (
        <div className="space-y-4">
          <Alert variant="info">
            {role.businessId
              ? `Managing business and branch permissions for ${role.businessName}.`
              : "Managing platform permissions. Core platform role-management grants are protected against removal."}
          </Alert>
          <Input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            leftIcon={<Search className="h-4 w-4" />}
            placeholder="Search available permissions..."
          />
          <div className="max-h-[50vh] overflow-y-auto rounded-xl border border-border">
            {permissionsQuery.isLoading ? (
              <div className="flex items-center justify-center p-10 text-sm text-muted-foreground">
                <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                Loading permissions...
              </div>
            ) : (
              visible.map((permission) => {
                const checked = selected.includes(permission.id);
                return (
                  <button
                    key={permission.id}
                    type="button"
                    onClick={() => toggle(permission.id)}
                    className="flex w-full items-start gap-3 border-b border-border p-3 text-left last:border-0 hover:bg-surface-secondary/50"
                  >
                    <span
                      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border ${checked ? "border-primary bg-primary text-primary-foreground" : "border-border"}`}
                    >
                      {checked && <Check className="h-3.5 w-3.5" />}
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-medium text-foreground">
                        {permission.name}
                      </span>
                      <code className="block break-all text-[11px] text-muted-foreground">
                        {permission.code}
                      </code>
                    </span>
                  </button>
                );
              })
            )}
          </div>
          <div className="flex items-center justify-between border-t border-border pt-4">
            <span className="text-xs text-muted-foreground">
              {selected.length} selected
            </span>
            <div className="flex gap-2">
              <Button
                variant="ghost"
                onClick={onClose}
                disabled={mutation.isPending}
              >
                Cancel
              </Button>
              <Button
                onClick={() => mutation.mutate()}
                isLoading={mutation.isPending}
              >
                Save permissions
              </Button>
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}

function PermissionChips({
  permissions,
}: {
  permissions: PlatformPermission[];
}) {
  if (!permissions.length)
    return (
      <p className="rounded-xl border border-dashed border-border p-5 text-center text-sm text-muted-foreground">
        No permissions assigned.
      </p>
    );
  const grouped = permissions.reduce<Record<string, PlatformPermission[]>>(
    (result, permission) => {
      (result[permission.module] ??= []).push(permission);
      return result;
    },
    {},
  );
  return (
    <div className="max-h-72 space-y-4 overflow-y-auto pr-1">
      {Object.entries(grouped).map(([module, items]) => (
        <section key={module}>
          <h5 className="mb-2 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
            {module}
          </h5>
          <div className="flex flex-wrap gap-2">
            {items.map((permission) => (
              <code
                key={permission.id}
                className="rounded-lg border border-border bg-surface-secondary px-2.5 py-1.5 text-[11px] text-foreground"
              >
                {permission.code}
              </code>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
