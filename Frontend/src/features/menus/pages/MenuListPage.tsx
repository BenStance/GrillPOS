import { SortableTable } from "@/components/common/SortableTable";
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import {
  Building2,
  Eye,
  ListPlus,
  Pencil,
  Plus,
  Search,
  Star,
  ToggleLeft,
  UtensilsCrossed,
} from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { LoadingScreen } from "@/components/common/LoadingScreen";
import { EmptyState } from "@/components/common/EmptyState";
import { Alert } from "@/components/ui/Alert";
import { Button, IconButton } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { useAuth } from "@/hooks/useAuth";
import { usePermissions } from "@/hooks/usePermissions";
import type { ApiError } from "@/types/api.types";
import { posKeys } from "@/features/sales/api/pos.keys";
import { menusApi } from "../api/menus.api";
import { menuKeys } from "../api/menus.keys";
import type { Menu } from "../menus.types";

type Action = "branches" | "default" | "status" | null;
export default function MenuListPage() {
  const nav = useNavigate();
  const client = useQueryClient();
  const { showToast } = useToast();
  const { user } = useAuth();
  const { hasPermission } = usePermissions();
  const canManage = hasPermission("menus.manage");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("ALL");
  const [selected, setSelected] = useState<Menu | null>(null);
  const [action, setAction] = useState<Action>(null);
  const [branchIds, setBranchIds] = useState<string[]>([]);
  const query = useQuery({
    queryKey: menuKeys.list,
    queryFn: ({ signal }) => menusApi.menus({ signal }),
  });
  const menus = query.data?.data ?? [];
  const visible = useMemo(
    () =>
      menus.filter(
        (m) =>
          (status === "ALL" || (status === "ACTIVE") === m.isActive) &&
          `${m.name} ${m.code} ${m.description ?? ""}`
            .toLowerCase()
            .includes(search.toLowerCase()),
      ),
    [menus, search, status],
  );
  const open = (mode: Exclude<Action, null>, menu: Menu) => {
    setSelected(menu);
    setAction(mode);
    setBranchIds(menu.branches.map((x) => x.id));
  };
  const close = () => {
    setSelected(null);
    setAction(null);
  };
  const mutation = useMutation({
    mutationFn: async () => {
      if (!selected || !action) throw new Error("Select a menu");
      if (action === "branches")
        return menusApi.branches(selected.id, { branchIds });
      if (action === "default") return menusApi.setDefault(selected.id);
      return menusApi.menuStatus(selected.id, { value: !selected.isActive });
    },
    onSuccess: async () => {
      showToast(
        action === "branches"
          ? "Branch assignments updated"
          : action === "default"
            ? "Default menu updated"
            : "Menu status updated",
        "success",
      );
      close();
      await Promise.all([
        client.invalidateQueries({ queryKey: menuKeys.all }),
        client.invalidateQueries({ queryKey: posKeys.all }),
      ]);
    },
    onError: (e: ApiError) =>
      showToast(e.message || "Menu update failed", "error"),
  });
  if (query.isLoading) return <LoadingScreen text="Loading menus..." />;
  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="Menus"
        subtitle="Control what each branch can sell and route items to preparation teams."
        icon={<UtensilsCrossed className="h-6 w-6" />}
        actions={
          canManage ? (
            <Button size="sm" onClick={() => nav("/menu/create")}>
              <Plus className="h-4 w-4" />
              Create Menu
            </Button>
          ) : undefined
        }
      />
      {query.error && (
        <Alert variant="error">{(query.error as ApiError).message}</Alert>
      )}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Metric label="Menus" value={menus.length} />
        <Metric label="Active" value={menus.filter((m) => m.isActive).length} />
        <Metric
          label="Assigned branches"
          value={
            new Set(menus.flatMap((m) => m.branches.map((b) => b.id))).size
          }
        />
        <Metric
          label="Menu items"
          value={menus.reduce((n, m) => n + Number(m.itemCount || 0), 0)}
        />
      </div>
      <Card padding="none" className="overflow-hidden">
        <div className="grid gap-3 border-b border-border p-4 sm:grid-cols-[1fr_180px]">
          <Input
            type="search"
            placeholder="Search this menu list..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            leftIcon={<Search className="h-4 w-4" />}
          />
          <select
            aria-label="Filter menu status"
            className="h-10 rounded-md border border-border bg-surface px-3 text-sm"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="ALL">All statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
          </select>
        </div>
        {!visible.length ? (
          <div className="p-10">
            <EmptyState
              title="No menus found"
              description="Create a menu or adjust the local filters."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <SortableTable className="w-full min-w-[980px]">
              <thead className="bg-surface-secondary text-left text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-5 py-3">Menu</th>
                  <th className="px-5 py-3">Branches</th>
                  <th className="px-5 py-3">Items</th>
                  <th className="px-5 py-3">Availability</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {visible.map((m) => (
                  <tr key={m.id} className="hover:bg-surface-secondary/40">
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-2">
                        <p className="font-semibold">{m.name}</p>
                        {m.isDefault && (
                          <span className="rounded-full bg-warning/10 px-2 py-0.5 text-[11px] font-bold text-warning">
                            Default
                          </span>
                        )}
                      </div>
                      <p className="font-mono text-xs text-muted-foreground">
                        {m.code}
                      </p>
                      <p className="mt-1 max-w-sm truncate text-xs text-muted-foreground">
                        {m.description || "No description"}
                      </p>
                    </td>
                    <td className="px-5 py-4 text-sm">
                      {m.branches.length ? (
                        m.branches.map((b) => b.name).join(", ")
                      ) : (
                        <span className="text-warning">Not assigned</span>
                      )}
                    </td>
                    <td className="px-5 py-4 text-sm font-semibold">
                      {m.itemCount}
                    </td>
                    <td className="px-5 py-4 text-xs text-muted-foreground">
                      {m.startsAt
                        ? new Date(m.startsAt).toLocaleDateString()
                        : "Any time"}{" "}
                      –{" "}
                      {m.endsAt
                        ? new Date(m.endsAt).toLocaleDateString()
                        : "Open ended"}
                    </td>
                    <td className="px-5 py-4">
                      <Badge active={m.isActive} />
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex justify-end gap-1">
                        <IconButton
                          title="View"
                          onClick={() => nav(`/menu/${m.id}`)}
                        >
                          <Eye className="h-4 w-4" />
                        </IconButton>
                        {canManage && (
                          <>
                            <IconButton
                              title="Edit"
                              onClick={() => nav(`/menu/${m.id}/edit`)}
                            >
                              <Pencil className="h-4 w-4" />
                            </IconButton>
                            <IconButton
                              title="Manage items"
                              onClick={() => nav(`/menu/items?menuId=${m.id}`)}
                            >
                              <ListPlus className="h-4 w-4" />
                            </IconButton>
                            <IconButton
                              title="Assign branches"
                              onClick={() => open("branches", m)}
                            >
                              <Building2 className="h-4 w-4" />
                            </IconButton>
                            {!m.isDefault && m.isActive && (
                              <IconButton
                                title="Make default"
                                onClick={() => open("default", m)}
                              >
                                <Star className="h-4 w-4" />
                              </IconButton>
                            )}
                            <IconButton
                              title={m.isActive ? "Deactivate" : "Activate"}
                              onClick={() => open("status", m)}
                            >
                              <ToggleLeft className="h-4 w-4" />
                            </IconButton>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </SortableTable>
          </div>
        )}
      </Card>
      <Modal
        isOpen={!!action && !!selected}
        onClose={close}
        title={
          action === "branches"
            ? `Assign ${selected?.name} to branches`
            : action === "default"
              ? "Make default menu"
              : `${selected?.isActive ? "Deactivate" : "Activate"} menu`
        }
        size="md"
      >
        {action === "branches" ? (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Only assigned branches can use this menu in POS.
            </p>
            <div className="max-h-64 space-y-2 overflow-y-auto">
              {(user?.branches ?? []).map((b) => (
                <label
                  key={b.id}
                  className="flex items-center gap-3 rounded-lg border border-border p-3"
                >
                  <input
                    type="checkbox"
                    checked={branchIds.includes(b.id)}
                    onChange={(e) =>
                      setBranchIds((ids) =>
                        e.target.checked
                          ? [...ids, b.id]
                          : ids.filter((id) => id !== b.id),
                      )
                    }
                    className="h-4 w-4 accent-primary"
                  />
                  <span className="text-sm font-medium">{b.name}</span>
                  <span className="ml-auto font-mono text-xs text-muted-foreground">
                    {b.code}
                  </span>
                </label>
              ))}
            </div>
            <Actions
              cancel={close}
              submit={() => mutation.mutate()}
              busy={mutation.isPending}
              label="Save Assignments"
            />
          </div>
        ) : (
          <div className="space-y-4">
            <Alert
              variant={
                action === "status" && selected?.isActive ? "warning" : "info"
              }
            >
              {action === "default"
                ? "This menu will replace the current business default. It must remain active."
                : selected?.isActive
                  ? "This hides the menu from normal operational use."
                  : "This makes the menu available to its assigned branches again."}
            </Alert>
            <Actions
              cancel={close}
              submit={() => mutation.mutate()}
              busy={mutation.isPending}
              label="Confirm"
            />
          </div>
        )}
      </Modal>
    </div>
  );
}
function Metric({ label, value }: { label: string; value: number }) {
  return (
    <Card>
      <p className="text-xs uppercase text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-bold">{value}</p>
    </Card>
  );
}
function Badge({ active }: { active: boolean }) {
  return (
    <span
      className={`rounded-full px-2.5 py-1 text-xs font-bold ${active ? "bg-success/10 text-success" : "bg-surface-secondary text-muted-foreground"}`}
    >
      {active ? "Active" : "Inactive"}
    </span>
  );
}
function Actions({
  cancel,
  submit,
  busy,
  label,
}: {
  cancel: () => void;
  submit: () => void;
  busy: boolean;
  label: string;
}) {
  return (
    <div className="flex justify-end gap-2 border-t border-border pt-4">
      <Button variant="outline" onClick={cancel}>
        Cancel
      </Button>
      <Button onClick={submit} isLoading={busy}>
        {label}
      </Button>
    </div>
  );
}
