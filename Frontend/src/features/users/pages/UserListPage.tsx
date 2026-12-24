import { SortableTable } from "@/components/common/SortableTable";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2,
  Eye,
  MailPlus,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  UserRound,
  UserRoundCheck,
  UserRoundX,
  Users,
} from "lucide-react";
import { branchesApi } from "@/features/branches/api/branches.api";
import { rolesApi } from "@/features/users/api/roles.api";
import {
  usersApi,
  type BusinessUser,
  type InviteUserInput,
  type UserStatusFilter,
} from "@/features/users/api/users.api";
import { usersKeys } from "@/features/users/api/users.keys";
import { useDebounce } from "@/hooks/useDebounce";
import { usePermissions } from "@/hooks/usePermissions";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Modal, ConfirmModal } from "@/components/ui/Modal";
import { StatusBadge } from "@/components/common/StatusBadge";
import { Pagination } from "@/components/common/Pagination";
import { useToast } from "@/components/ui/Toast";
import type { ApiError } from "@/types/api.types";

type ModalMode = "create" | "view" | "edit" | null;
type RoleOption = { id: string; name: string; code: string; isActive: boolean };
type BranchOption = { id: string; name: string; code: string; status: string };
type UserForm = Omit<InviteUserInput, "phone"> & {
  phone: string;
  roleIds: string[];
  branchIds: string[];
  defaultBranchId: string;
};

const emptyForm: UserForm = {
  firstName: "",
  lastName: "",
  email: "",
  phone: "",
  roleIds: [],
  branchIds: [],
  defaultBranchId: "",
};

function message(error: unknown) {
  return (error as ApiError)?.message || "The request could not be completed.";
}

function dateTime(value?: string | null) {
  if (!value) return "Never";
  return new Intl.DateTimeFormat("en-TZ", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export function UserListPage() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const { hasPermission } = usePermissions();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<"ALL" | UserStatusFilter>("ALL");
  const [mode, setMode] = useState<ModalMode>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [confirmUser, setConfirmUser] = useState<BusinessUser | null>(null);
  const [form, setForm] = useState<UserForm>(emptyForm);
  const debouncedSearch = useDebounce(search.trim(), 350);
  const filters = useMemo(
    () => ({
      page,
      limit: 10,
      ...(debouncedSearch ? { search: debouncedSearch } : {}),
      ...(status !== "ALL" ? { status } : {}),
    }),
    [page, debouncedSearch, status],
  );

  useEffect(() => setPage(1), [debouncedSearch, status]);

  const usersQuery = useQuery({
    queryKey: usersKeys.list(filters),
    queryFn: ({ signal }) => usersApi.list(filters, { signal }),
    placeholderData: (previous) => previous,
  });
  const detailQuery = useQuery({
    queryKey: usersKeys.detail(selectedId || ""),
    queryFn: ({ signal }) => usersApi.get(selectedId!, { signal }),
    enabled: Boolean(selectedId && mode),
  });
  const rolesQuery = useQuery({
    queryKey: ["roles", "user-options"],
    queryFn: ({ signal }) => rolesApi.list({ signal }),
  });
  const branchesQuery = useQuery({
    queryKey: ["branches", "user-options"],
    queryFn: ({ signal }) => branchesApi.list({ signal, query: { page: 1, limit: 100 } }),
  });

  const roles = ((rolesQuery.data?.data || []) as RoleOption[]).filter(
    (role) => role.isActive,
  );
  const rawBranches = branchesQuery.data?.data as
    | [BranchOption[], number]
    | BranchOption[]
    | undefined;
  const branches = (Array.isArray(rawBranches?.[0])
    ? rawBranches[0]
    : rawBranches || []) as BranchOption[];
  const detail = detailQuery.data?.data;

  useEffect(() => {
    if (mode !== "edit" || !detail) return;
    setForm({
      firstName: detail.firstName,
      lastName: detail.lastName,
      email: detail.email,
      phone: detail.phone || "",
      roleIds: detail.roles
        .map((role) => role.roleId || role.id || "")
        .filter(Boolean),
      branchIds: detail.branches?.map((branch) => branch.branchId) || [],
      defaultBranchId:
        detail.defaultBranchId ||
        detail.branches?.find((branch) => branch.isDefault)?.branchId ||
        "",
    });
  }, [detail, mode]);

  const invalidate = async () => {
    await queryClient.invalidateQueries({ queryKey: usersKeys.all });
  };

  const createMutation = useMutation({
    mutationFn: async (input: UserForm) => {
      const created = await usersApi.create({
        firstName: input.firstName.trim(),
        lastName: input.lastName.trim(),
        email: input.email.trim().toLowerCase(),
        phone: input.phone.trim() || undefined,
      });
      if (input.roleIds.length) {
        await usersApi.roles(created.data.id, {
          assignments: input.roleIds.map((roleId) => ({ roleId })),
        });
      }
      if (input.branchIds.length && input.defaultBranchId) {
        await usersApi.branches(created.data.id, {
          branchIds: input.branchIds,
          defaultBranchId: input.defaultBranchId,
        });
      }
      return created;
    },
    onSuccess: async () => {
      await invalidate();
      closeModal();
      showToast("User invited successfully. An activation email has been sent.", "success");
    },
    onError: (error) => showToast(message(error), "error"),
  });
  const updateMutation = useMutation({
    mutationFn: async ({ id, input }: { id: string; input: UserForm }) => {
      const updated = await usersApi.update(id, {
        firstName: input.firstName,
        lastName: input.lastName,
        phone: input.phone || null,
      });
      const previousRoles = (detail?.roles || [])
        .map((role) => role.roleId || role.id || "")
        .filter(Boolean)
        .sort();
      const nextRoles = [...input.roleIds].sort();
      if (
        hasPermission("roles.assign") &&
        JSON.stringify(previousRoles) !== JSON.stringify(nextRoles)
      ) {
        await usersApi.roles(id, {
          assignments: input.roleIds.map((roleId) => ({ roleId })),
        });
      }
      const previousBranches = (detail?.branches || [])
        .map((branch) => branch.branchId)
        .sort();
      const nextBranches = [...input.branchIds].sort();
      if (
        hasPermission("users.assign_branches") &&
        input.branchIds.length &&
        input.defaultBranchId &&
        (JSON.stringify(previousBranches) !== JSON.stringify(nextBranches) ||
          detail?.defaultBranchId !== input.defaultBranchId)
      ) {
        await usersApi.branches(id, {
          branchIds: input.branchIds,
          defaultBranchId: input.defaultBranchId,
        });
      }
      return updated;
    },
    onSuccess: async () => {
      await invalidate();
      closeModal();
      showToast("User details updated.", "success");
    },
    onError: (error) => showToast(message(error), "error"),
  });
  const statusMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      usersApi.status(id, isActive),
    onSuccess: async (_, input) => {
      await invalidate();
      setConfirmUser(null);
      showToast(input.isActive ? "User activated." : "User deactivated.", "success");
    },
    onError: (error) => showToast(message(error), "error"),
  });
  const resendMutation = useMutation({
    mutationFn: (id: string) => usersApi.resendActivation(id),
    onSuccess: () => showToast("Activation email sent.", "success"),
    onError: (error) => showToast(message(error), "error"),
  });

  function closeModal() {
    setMode(null);
    setSelectedId(null);
    setForm(emptyForm);
  }
  function openCreate() {
    setForm(emptyForm);
    setSelectedId(null);
    setMode("create");
  }
  function openUser(user: BusinessUser, nextMode: "view" | "edit") {
    setSelectedId(user.id);
    setForm({
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email,
      phone: user.phone || "",
      roleIds: user.roles.map((role) => role.roleId || role.id!).filter(Boolean),
      branchIds: [],
      defaultBranchId: user.defaultBranchId || "",
    });
    setMode(nextMode);
  }
  function submit(event: FormEvent) {
    event.preventDefault();
    if (!form.firstName.trim() || !form.lastName.trim()) {
      showToast("First and last name are required.", "warning");
      return;
    }
    if (mode === "create") {
      if (!form.email.trim()) {
        showToast("Email is required.", "warning");
        return;
      }
      if (form.branchIds.length && !form.defaultBranchId) {
        showToast("Choose a default branch.", "warning");
        return;
      }
      createMutation.mutate(form);
    } else if (mode === "edit" && selectedId) {
      if (
        canAssignBranches &&
        (detail?.branches?.length || 0) > 0 &&
        form.branchIds.length === 0
      ) {
        showToast("A user with branch access must keep at least one branch.", "warning");
        return;
      }
      updateMutation.mutate({
        id: selectedId,
        input: {
          ...form,
          firstName: form.firstName.trim(),
          lastName: form.lastName.trim(),
          phone: form.phone.trim(),
        },
      });
    }
  }

  const canInvite = hasPermission("users.invite");
  const canManage = hasPermission("users.manage");
  const canDeactivate = hasPermission("users.deactivate");
  const canAssignRoles = hasPermission("roles.assign");
  const canAssignBranches = hasPermission("users.assign_branches");
  const data = usersQuery.data?.data;
  const users = data?.items || [];
  const activeCount = users.filter((user) => user.isActive).length;

  return (
    <div className="space-y-6 pb-10">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-primary">
            <ShieldCheck className="h-4 w-4" /> Access control
          </div>
          <h1 className="text-3xl font-bold text-foreground">Users</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Invite staff, review access, and control active accounts from one place.
          </p>
        </div>
        {canInvite && (
          <Button onClick={openCreate} icon={<Plus className="h-4 w-4" />}>
            Invite user
          </Button>
        )}
      </header>

      <section className="grid gap-3 sm:grid-cols-3">
        <Card padding="sm" className="flex items-center gap-3">
          <span className="rounded-xl bg-primary/10 p-3 text-primary"><Users className="h-5 w-5" /></span>
          <div><p className="text-xs text-muted-foreground">Total users</p><p className="text-2xl font-bold text-foreground">{data?.meta.total || 0}</p></div>
        </Card>
        <Card padding="sm" className="flex items-center gap-3">
          <span className="rounded-xl bg-success/10 p-3 text-success"><UserRoundCheck className="h-5 w-5" /></span>
          <div><p className="text-xs text-muted-foreground">Active on this page</p><p className="text-2xl font-bold text-foreground">{activeCount}</p></div>
        </Card>
        <Card padding="sm" className="flex items-center gap-3">
          <span className="rounded-xl bg-information/10 p-3 text-information"><ShieldCheck className="h-5 w-5" /></span>
          <div><p className="text-xs text-muted-foreground">Roles available</p><p className="text-2xl font-bold text-foreground">{roles.length}</p></div>
        </Card>
      </section>

      <Card padding="none" className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-border p-4 md:flex-row md:items-center">
          <label className="relative min-w-0 flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search by name, email or phone" className="w-full rounded-xl border border-border bg-background py-2.5 pl-10 pr-3 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/15" />
          </label>
          <select value={status} onChange={(event) => setStatus(event.target.value as typeof status)} className="rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none focus:border-primary">
            <option value="ALL">All statuses</option><option value="ACTIVE">Active</option><option value="INACTIVE">Inactive</option>
          </select>
          <Button variant="outline" onClick={() => usersQuery.refetch()} disabled={usersQuery.isFetching} icon={<RefreshCw className={`h-4 w-4 ${usersQuery.isFetching ? "animate-spin" : ""}`} />}>Refresh</Button>
        </div>

        {usersQuery.isError ? (
          <div className="p-10 text-center"><p className="font-semibold text-destructive">Unable to load users</p><p className="mt-1 text-sm text-muted-foreground">{message(usersQuery.error)}</p></div>
        ) : usersQuery.isLoading ? (
          <div className="flex items-center justify-center gap-2 p-16 text-muted-foreground"><RefreshCw className="h-5 w-5 animate-spin" /> Loading users...</div>
        ) : users.length === 0 ? (
          <div className="p-16 text-center"><UserRound className="mx-auto h-10 w-10 text-muted-foreground" /><p className="mt-3 font-semibold text-foreground">No users found</p><p className="text-sm text-muted-foreground">Change the filters or invite your first team member.</p></div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <SortableTable className="w-full min-w-[850px] text-left text-sm">
                <thead className="bg-surface-secondary text-xs uppercase tracking-wide text-muted-foreground"><tr><th className="px-5 py-3">User</th><th className="px-5 py-3">Roles</th><th className="px-5 py-3">Status</th><th className="px-5 py-3">Last login</th><th className="px-5 py-3 text-right">Actions</th></tr></thead>
                <tbody className="divide-y divide-border">
                  {users.map((user) => (
                    <tr key={user.id} className="transition-colors hover:bg-surface-secondary/60">
                      <td className="px-5 py-4"><div className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 font-bold text-primary">{user.firstName[0]}{user.lastName[0]}</span><div><p className="font-semibold text-foreground">{user.firstName} {user.lastName}{user.isOwner && <span className="ml-2 rounded bg-warning/10 px-1.5 py-0.5 text-[10px] font-bold text-warning">OWNER</span>}</p><p className="text-xs text-muted-foreground">{user.email}</p></div></div></td>
                      <td className="px-5 py-4"><div className="flex max-w-xs flex-wrap gap-1">{user.roles.length ? user.roles.slice(0, 3).map((role) => <span key={`${role.roleId}-${role.branchId || "all"}`} className="rounded-full bg-information/10 px-2 py-1 text-xs text-information">{role.name || role.code || "Role"}</span>) : <span className="text-muted-foreground">No role</span>}</div></td>
                      <td className="px-5 py-4"><StatusBadge status={user.isActive ? "success" : "error"} label={user.isActive ? "Active" : "Inactive"} size="sm" /></td>
                      <td className="px-5 py-4 text-muted-foreground">{dateTime(user.lastLoginAt)}</td>
                      <td className="px-5 py-4"><div className="flex justify-end gap-1">
                        <button onClick={() => openUser(user, "view")} title="View user" className="rounded-lg p-2 text-muted-foreground hover:bg-primary/10 hover:text-primary"><Eye className="h-4 w-4" /></button>
                        {canManage && <button onClick={() => openUser(user, "edit")} title="Edit user" className="rounded-lg p-2 text-muted-foreground hover:bg-information/10 hover:text-information"><Pencil className="h-4 w-4" /></button>}
                        {canInvite && !user.emailVerifiedAt && <button onClick={() => resendMutation.mutate(user.id)} title="Resend activation" className="rounded-lg p-2 text-muted-foreground hover:bg-warning/10 hover:text-warning"><MailPlus className="h-4 w-4" /></button>}
                        {canDeactivate && <button onClick={() => setConfirmUser(user)} title={user.isActive ? "Deactivate user" : "Activate user"} className={`rounded-lg p-2 ${user.isActive ? "text-muted-foreground hover:bg-destructive/10 hover:text-destructive" : "text-success hover:bg-success/10"}`}>{user.isActive ? <UserRoundX className="h-4 w-4" /> : <UserRoundCheck className="h-4 w-4" />}</button>}
                      </div></td>
                    </tr>
                  ))}
                </tbody>
              </SortableTable>
            </div>
            <div className="flex flex-col gap-3 border-t border-border px-5 py-4 sm:flex-row sm:items-center sm:justify-between"><p className="text-sm text-muted-foreground">Showing {users.length} of {data?.meta.total || 0} users</p><Pagination currentPage={page} totalPages={Math.max(data?.meta.totalPages || 1, 1)} onPageChange={setPage} /></div>
          </>
        )}
      </Card>

      <Modal isOpen={mode !== null} onClose={closeModal} size="xl" title={mode === "create" ? "Invite a team member" : mode === "edit" ? "Edit user" : "User details"} description={mode === "create" ? "The user will receive a secure account activation link." : undefined}>
        {mode !== "create" && detailQuery.isLoading ? (
          <div className="flex justify-center p-12"><RefreshCw className="h-6 w-6 animate-spin text-primary" /></div>
        ) : mode === "view" && detail ? (
          <div className="space-y-6">
            <div className="flex items-center gap-4 rounded-2xl bg-gradient-to-r from-primary/10 to-warning/10 p-5"><span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary font-bold text-primary-foreground">{detail.firstName[0]}{detail.lastName[0]}</span><div><h3 className="text-xl font-bold text-foreground">{detail.firstName} {detail.lastName}</h3><p className="text-sm text-muted-foreground">{detail.email}</p></div></div>
            <div className="grid gap-4 sm:grid-cols-2"><Info label="Phone" value={detail.phone || "Not provided"} /><Info label="Account status" value={detail.isActive ? "Active" : "Inactive"} /><Info label="Email verification" value={detail.emailVerifiedAt ? `Verified ${dateTime(detail.emailVerifiedAt)}` : "Activation pending"} /><Info label="Last login" value={dateTime(detail.lastLoginAt)} /></div>
            <section><h4 className="mb-2 text-sm font-semibold text-foreground">Assigned roles</h4><div className="flex flex-wrap gap-2">{detail.roles.length ? detail.roles.map((role) => <span key={`${role.roleId}-${role.branchId || "all"}`} className="rounded-full bg-information/10 px-3 py-1.5 text-sm text-information">{role.name || role.code}</span>) : <span className="text-sm text-muted-foreground">No roles assigned</span>}</div></section>
            <section><h4 className="mb-2 text-sm font-semibold text-foreground">Branch access</h4><div className="grid gap-2 sm:grid-cols-2">{detail.branches?.length ? detail.branches.map((branch) => <div key={branch.branchId} className="flex items-center justify-between rounded-xl border border-border p-3"><span className="text-sm font-medium text-foreground">{branch.name || branch.code}</span>{branch.isDefault && <span className="text-xs font-semibold text-primary">Default</span>}</div>) : <span className="text-sm text-muted-foreground">No branches assigned</span>}</div></section>
            <div className="flex justify-end gap-2">{canManage && <Button variant="outline" onClick={() => setMode("edit")} icon={<Pencil className="h-4 w-4" />}>Edit</Button>}<Button onClick={closeModal}>Close</Button></div>
          </div>
        ) : mode === "view" ? (
          <p className="py-10 text-center text-destructive">{message(detailQuery.error)}</p>
        ) : (
          <form onSubmit={submit} className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2"><Field label="First name" value={form.firstName} onChange={(value) => setForm((current) => ({ ...current, firstName: value }))} required /><Field label="Last name" value={form.lastName} onChange={(value) => setForm((current) => ({ ...current, lastName: value }))} required /><Field label="Email address" type="email" value={form.email} onChange={(value) => setForm((current) => ({ ...current, email: value }))} required={mode === "create"} disabled={mode === "edit"} /><Field label="Phone number" type="tel" value={form.phone || ""} onChange={(value) => setForm((current) => ({ ...current, phone: value }))} /></div>
            {mode === "edit" && <p className="rounded-xl bg-information/10 p-3 text-xs text-information">Email is an account identity and cannot be changed by a business administrator.</p>}
            {(mode === "create" || mode === "edit") && <>
              {canAssignRoles && <section><h4 className="mb-2 text-sm font-semibold text-foreground">{mode === "create" ? "Initial roles" : "Assigned roles"}</h4><div className="grid gap-2 sm:grid-cols-2">{roles.map((role) => <CheckOption key={role.id} checked={form.roleIds.includes(role.id)} label={role.name} detail={role.code} onChange={() => setForm((current) => ({ ...current, roleIds: current.roleIds.includes(role.id) ? current.roleIds.filter((id) => id !== role.id) : [...current.roleIds, role.id] }))} />)}</div></section>}
              {canAssignBranches && <section><h4 className="mb-2 text-sm font-semibold text-foreground">Branch access</h4><div className="grid gap-2 sm:grid-cols-2">{branches.filter((branch) => branch.status === "ACTIVE").map((branch) => <CheckOption key={branch.id} checked={form.branchIds.includes(branch.id)} label={branch.name} detail={branch.code} onChange={() => setForm((current) => { const branchIds = current.branchIds.includes(branch.id) ? current.branchIds.filter((id) => id !== branch.id) : [...current.branchIds, branch.id]; return { ...current, branchIds, defaultBranchId: branchIds.includes(current.defaultBranchId) ? current.defaultBranchId : branchIds[0] || "" }; })} />)}</div>{form.branchIds.length > 0 && <label className="mt-3 block text-sm font-medium text-foreground">Default branch<select value={form.defaultBranchId} onChange={(event) => setForm((current) => ({ ...current, defaultBranchId: event.target.value }))} className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2.5 text-foreground">{branches.filter((branch) => form.branchIds.includes(branch.id)).map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}</select></label>}</section>}
            </>}
            <div className="flex justify-end gap-2 border-t border-border pt-4"><Button variant="ghost" onClick={closeModal}>Cancel</Button><Button type="submit" isLoading={createMutation.isPending || updateMutation.isPending}>{mode === "create" ? "Send invitation" : "Save changes"}</Button></div>
          </form>
        )}
      </Modal>

      <ConfirmModal isOpen={Boolean(confirmUser)} onClose={() => setConfirmUser(null)} onConfirm={() => confirmUser && statusMutation.mutate({ id: confirmUser.id, isActive: !confirmUser.isActive })} isLoading={statusMutation.isPending} variant={confirmUser?.isActive ? "danger" : "primary"} title={confirmUser?.isActive ? "Deactivate user?" : "Activate user?"} message={confirmUser?.isActive ? `${confirmUser.firstName} will immediately lose access to this business.` : `${confirmUser?.firstName} will regain access to this business.`} confirmText={confirmUser?.isActive ? "Deactivate" : "Activate"} />
    </div>
  );
}

function Field({ label, value, onChange, type = "text", required, disabled }: { label: string; value: string; onChange: (value: string) => void; type?: string; required?: boolean; disabled?: boolean }) {
  return <label className="text-sm font-medium text-foreground">{label}<input type={type} value={value} onChange={(event) => onChange(event.target.value)} required={required} disabled={disabled} className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2.5 text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 disabled:cursor-not-allowed disabled:opacity-60" /></label>;
}
function Info({ label, value }: { label: string; value: string }) {
  return <div className="rounded-xl border border-border p-4"><p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p><p className="mt-1 break-words text-sm font-semibold text-foreground">{value}</p></div>;
}
function CheckOption({ checked, label, detail, onChange }: { checked: boolean; label: string; detail: string; onChange: () => void }) {
  return <button type="button" onClick={onChange} className={`flex items-center gap-3 rounded-xl border p-3 text-left transition ${checked ? "border-primary bg-primary/5" : "border-border hover:bg-surface-secondary"}`}><span className={`flex h-5 w-5 items-center justify-center rounded-md border ${checked ? "border-primary bg-primary text-primary-foreground" : "border-border"}`}>{checked && <CheckCircle2 className="h-3.5 w-3.5" />}</span><span><span className="block text-sm font-medium text-foreground">{label}</span><span className="block text-xs text-muted-foreground">{detail}</span></span></button>;
}

export default UserListPage;
