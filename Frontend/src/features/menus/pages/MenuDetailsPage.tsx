import { SortableTable } from "@/components/common/SortableTable";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useParams } from "react-router-dom";
import {
  Building2,
  ListPlus,
  Pencil,
  Star,
  ToggleLeft,
  UtensilsCrossed,
} from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { LoadingScreen } from "@/components/common/LoadingScreen";
import { EmptyState } from "@/components/common/EmptyState";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { useAuth } from "@/hooks/useAuth";
import { usePermissions } from "@/hooks/usePermissions";
import type { ApiError } from "@/types/api.types";
import { posKeys } from "@/features/sales/api/pos.keys";
import { menusApi } from "../api/menus.api";
import { menuKeys } from "../api/menus.keys";
type Action = "branches" | "default" | "status" | null;
export default function MenuDetailsPage() {
  const { id = "" } = useParams();
  const nav = useNavigate();
  const client = useQueryClient();
  const { showToast } = useToast();
  const { user } = useAuth();
  const { hasPermission } = usePermissions();
  const canManage = hasPermission("menus.manage");
  const [action, setAction] = useState<Action>(null);
  const menuQuery = useQuery({
    queryKey: menuKeys.detail(id),
    queryFn: ({ signal }) => menusApi.menu(id, { signal }),
    enabled: !!id,
  });
  const categoriesQuery = useQuery({
    queryKey: menuKeys.categories(id),
    queryFn: ({ signal }) => menusApi.categories(id, { signal }),
    enabled: !!id,
  });
  const itemsQuery = useQuery({
    queryKey: menuKeys.items(id),
    queryFn: ({ signal }) => menusApi.items(id, { signal }),
    enabled: !!id,
  });
  const menu = menuQuery.data?.data;
  const [branchIds, setBranchIds] = useState<string[]>([]);
  const openBranches = () => {
    setBranchIds(menu?.branches.map((x) => x.id) ?? []);
    setAction("branches");
  };
  const mutation = useMutation({
    mutationFn: async () => {
      if (!menu || !action) throw new Error("Menu not available");
      if (action === "branches")
        return menusApi.branches(menu.id, { branchIds });
      if (action === "default") return menusApi.setDefault(menu.id);
      return menusApi.menuStatus(menu.id, { value: !menu.isActive });
    },
    onSuccess: async () => {
      showToast("Menu updated", "success");
      setAction(null);
      await Promise.all([
        client.invalidateQueries({ queryKey: menuKeys.all }),
        client.invalidateQueries({ queryKey: posKeys.all }),
      ]);
    },
    onError: (e: ApiError) =>
      showToast(e.message || "Menu update failed", "error"),
  });
  if (menuQuery.isLoading)
    return <LoadingScreen text="Loading menu details..." />;
  if (!menu)
    return (
      <div className="space-y-4">
        <PageHeader title="Menu" back backPath="/menu" />
        <Alert variant="error">
          {(menuQuery.error as ApiError)?.message ||
            "This menu does not exist or is not accessible."}
        </Alert>
      </div>
    );
  const categories = categoriesQuery.data?.data ?? [];
  const items = itemsQuery.data?.data ?? [];
  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title={menu.name}
        subtitle={
          menu.description || "Menu configuration and operational contents"
        }
        icon={<UtensilsCrossed className="h-6 w-6" />}
        back
        backPath="/menu"
        actions={
          <div className="flex flex-wrap justify-end gap-2">
            {canManage && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => nav(`/menu/${id}/edit`)}
              >
                <Pencil className="h-4 w-4" />
                Edit
              </Button>
            )}
            <Button size="sm" onClick={() => nav(`/menu/items?menuId=${id}`)}>
              <ListPlus className="h-4 w-4" />
              Manage Items
            </Button>
          </div>
        }
      />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <Info label="Code" value={menu.code} />
        <Info label="Status" value={menu.isActive ? "Active" : "Inactive"} />
        <Info label="Default" value={menu.isDefault ? "Yes" : "No"} />
        <Info label="Items" value={String(menu.itemCount)} />
      </div>
      <div className="grid gap-6 xl:grid-cols-[360px_minmax(0,1fr)]">
        <Card>
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">Assigned branches</h2>
            {canManage && (
              <Button size="xs" variant="outline" onClick={openBranches}>
                Change
              </Button>
            )}
          </div>
          <div className="mt-4 space-y-2">
            {menu.branches.length ? (
              menu.branches.map((b) => (
                <div
                  key={b.id}
                  className="flex items-center gap-3 rounded-lg bg-surface-secondary p-3"
                >
                  <Building2 className="h-4 w-4 text-primary" />
                  <span className="text-sm font-medium">{b.name}</span>
                  <span className="ml-auto font-mono text-xs text-muted-foreground">
                    {b.code}
                  </span>
                </div>
              ))
            ) : (
              <EmptyState
                title="No branches assigned"
                description="Assign at least one branch before using this menu in POS."
              />
            )}
          </div>
          {canManage && (
            <div className="mt-5 grid gap-2">
              <Button
                variant="outline"
                disabled={menu.isDefault || !menu.isActive}
                onClick={() => setAction("default")}
              >
                <Star className="h-4 w-4" />
                Make Default
              </Button>
              <Button variant="outline" onClick={() => setAction("status")}>
                <ToggleLeft className="h-4 w-4" />
                {menu.isActive ? "Deactivate" : "Activate"}
              </Button>
            </div>
          )}
        </Card>
        <Card padding="none" className="overflow-hidden">
          <div className="border-b border-border p-5">
            <h2 className="font-semibold">Categories and items</h2>
            <p className="text-sm text-muted-foreground">
              {categories.length} categories · {items.length} items
            </p>
          </div>
          {itemsQuery.isLoading ? (
            <LoadingScreen text="Loading menu items..." />
          ) : !items.length ? (
            <div className="p-10">
              <EmptyState
                title="No menu items"
                description="Use Manage Items to add categories and saleable products."
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <SortableTable className="w-full min-w-[700px]">
                <thead className="bg-surface-secondary text-left text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="px-5 py-3">Item</th>
                    <th className="px-5 py-3">Category</th>
                    <th className="px-5 py-3">Station</th>
                    <th className="px-5 py-3">Availability</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {items.map((item) => (
                    <tr key={item.id}>
                      <td className="px-5 py-4">
                        <p className="font-semibold">{item.displayName}</p>
                        <p className="text-xs text-muted-foreground">
                          {item.productName}
                        </p>
                      </td>
                      <td className="px-5 py-4 text-sm">{item.categoryName}</td>
                      <td className="px-5 py-4 text-sm">
                        {item.preparationStationName || "No station"}
                      </td>
                      <td className="px-5 py-4">
                        <span
                          className={`rounded-full px-2 py-1 text-xs font-bold ${item.isActive && item.isAvailable ? "bg-success/10 text-success" : "bg-warning/10 text-warning"}`}
                        >
                          {!item.isActive
                            ? "Inactive"
                            : item.isAvailable
                              ? "Available"
                              : "Unavailable"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </SortableTable>
            </div>
          )}
        </Card>
      </div>
      <Modal
        isOpen={!!action}
        onClose={() => setAction(null)}
        title={
          action === "branches"
            ? "Assign branches"
            : action === "default"
              ? "Make default menu"
              : `${menu.isActive ? "Deactivate" : "Activate"} menu`
        }
        size="md"
      >
        {action === "branches" ? (
          <div className="space-y-4">
            {(user?.branches ?? []).map((b) => (
              <label
                key={b.id}
                className="flex items-center gap-3 rounded-lg border border-border p-3"
              >
                <input
                  type="checkbox"
                  className="accent-primary"
                  checked={branchIds.includes(b.id)}
                  onChange={(e) =>
                    setBranchIds((ids) =>
                      e.target.checked
                        ? [...ids, b.id]
                        : ids.filter((x) => x !== b.id),
                    )
                  }
                />
                <span>{b.name}</span>
              </label>
            ))}
            <Actions
              busy={mutation.isPending}
              cancel={() => setAction(null)}
              submit={() => mutation.mutate()}
            />
          </div>
        ) : (
          <div className="space-y-4">
            <Alert
              variant={
                action === "status" && menu.isActive ? "warning" : "info"
              }
            >
              {action === "default"
                ? "This replaces the current business default menu."
                : menu.isActive
                  ? "This menu will no longer be available for normal operations."
                  : "This restores operational access for assigned branches."}
            </Alert>
            <Actions
              busy={mutation.isPending}
              cancel={() => setAction(null)}
              submit={() => mutation.mutate()}
            />
          </div>
        )}
      </Modal>
    </div>
  );
}
function Info({ label, value }: { label: string; value: string }) {
  return (
    <Card>
      <p className="text-xs uppercase text-muted-foreground">{label}</p>
      <p className="mt-1 text-lg font-bold">{value}</p>
    </Card>
  );
}
function Actions({
  busy,
  cancel,
  submit,
}: {
  busy: boolean;
  cancel: () => void;
  submit: () => void;
}) {
  return (
    <div className="flex justify-end gap-2 border-t border-border pt-4">
      <Button variant="outline" onClick={cancel}>
        Cancel
      </Button>
      <Button isLoading={busy} onClick={submit}>
        Confirm
      </Button>
    </div>
  );
}
