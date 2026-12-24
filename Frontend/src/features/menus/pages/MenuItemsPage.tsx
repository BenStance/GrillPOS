import { SortableTable } from "@/components/common/SortableTable";
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  Eye,
  FolderPlus,
  Grid2X2,
  Plus,
  Search,
  ToggleLeft,
  Utensils,
} from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { EmptyState } from "@/components/common/EmptyState";
import { LoadingScreen } from "@/components/common/LoadingScreen";
import { Alert } from "@/components/ui/Alert";
import { Button, IconButton } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { AutoNumberInput } from "@/features/settings/components/AutoNumberInput";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { usePermissions } from "@/hooks/usePermissions";
import type { ApiError } from "@/types/api.types";
import { productsApi } from "@/features/products/api/products.api";
import { productKeys } from "@/features/products/api/products.keys";
import { posKeys } from "@/features/sales/api/pos.keys";
import { menusApi } from "../api/menus.api";
import { menuKeys } from "../api/menus.keys";
import type {
  MenuCategoryInput,
  MenuItem,
  MenuItemInput,
} from "../menus.types";
type Dialog =
  | "category"
  | "item"
  | "view"
  | "categoryStatus"
  | "availability"
  | "itemStatus"
  | null;
export default function MenuItemsPage() {
  const [params, setParams] = useSearchParams();
  const nav = useNavigate();
  const client = useQueryClient();
  const { showToast } = useToast();
  const { hasPermission } = usePermissions();
  const canManage = hasPermission("menus.manage");
  const menuId = params.get("menuId") ?? "";
  const [categoryId, setCategoryId] = useState("ALL");
  const [search, setSearch] = useState("");
  const [dialog, setDialog] = useState<Dialog>(null);
  const [selectedItem, setSelectedItem] = useState<MenuItem | null>(null);
  const [selectedCategoryId, setSelectedCategoryId] = useState("");
  const menusQuery = useQuery({
    queryKey: menuKeys.list,
    queryFn: ({ signal }) => menusApi.menus({ signal }),
  });
  const categoriesQuery = useQuery({
    queryKey: menuKeys.categories(menuId),
    queryFn: ({ signal }) => menusApi.categories(menuId, { signal }),
    enabled: !!menuId,
  });
  const itemsQuery = useQuery({
    queryKey: menuKeys.items(menuId),
    queryFn: ({ signal }) => menusApi.items(menuId, { signal }),
    enabled: !!menuId,
  });
  const stationsQuery = useQuery({
    queryKey: menuKeys.stations,
    queryFn: ({ signal }) => menusApi.stations({ signal }),
    enabled: dialog === "item",
  });
  const productsQuery = useQuery({
    queryKey: productKeys.list({ menu: true }),
    queryFn: ({ signal }) =>
      productsApi.list({ page: 1, limit: 100, isActive: true }, { signal }),
    enabled: dialog === "item",
  });
  const detailQuery = useQuery({
    queryKey: menuKeys.item(selectedItem?.id),
    queryFn: ({ signal }) => menusApi.getItem(selectedItem!.id, { signal }),
    enabled: dialog === "view" && !!selectedItem,
  });
  const menus = menusQuery.data?.data ?? [];
  const categories = categoriesQuery.data?.data ?? [];
  const items = itemsQuery.data?.data ?? [];
  const visible = useMemo(
    () =>
      items.filter(
        (x) =>
          (categoryId === "ALL" || x.menuCategoryId === categoryId) &&
          `${x.displayName} ${x.productName} ${x.productSku}`
            .toLowerCase()
            .includes(search.toLowerCase()),
      ),
    [items, categoryId, search],
  );
  const refresh = async () =>
    Promise.all([
      client.invalidateQueries({ queryKey: menuKeys.all }),
      client.invalidateQueries({ queryKey: posKeys.all }),
    ]);
  const categorySave = useMutation({
    mutationFn: (input: MenuCategoryInput) => menusApi.category(menuId, input),
    onSuccess: async () => {
      showToast("Menu category added", "success");
      setDialog(null);
      await refresh();
    },
    onError: (e: ApiError) => showToast(e.message, "error"),
  });
  const itemSave = useMutation({
    mutationFn: (input: MenuItemInput) => menusApi.item(menuId, input),
    onSuccess: async () => {
      showToast("Menu item added", "success");
      setDialog(null);
      await refresh();
    },
    onError: (e: ApiError) => showToast(e.message, "error"),
  });
  const toggle = useMutation({
    mutationFn: async () => {
      if (dialog === "categoryStatus") {
        const c = categories.find((x) => x.id === selectedCategoryId)!;
        return menusApi.categoryStatus(menuId, c.id, { value: !c.isActive });
      }
      if (!selectedItem) throw new Error("Select an item");
      return dialog === "availability"
        ? menusApi.availability(selectedItem.id, {
            value: !selectedItem.isAvailable,
          })
        : menusApi.itemStatus(selectedItem.id, {
            value: !selectedItem.isActive,
          });
    },
    onSuccess: async () => {
      showToast("Status updated", "success");
      setDialog(null);
      setSelectedItem(null);
      await refresh();
    },
    onError: (e: ApiError) => showToast(e.message, "error"),
  });
  if (menusQuery.isLoading)
    return <LoadingScreen text="Loading menu workspace..." />;
  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="Menu Items"
        subtitle="Organise categories, saleable products, availability and preparation routing."
        icon={<Grid2X2 className="h-6 w-6" />}
        actions={
          canManage && menuId ? (
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={() => setDialog("category")}
              >
                <FolderPlus className="h-4 w-4" />
                Add Category
              </Button>
              <Button size="sm" onClick={() => setDialog("item")}>
                <Plus className="h-4 w-4" />
                Add Item
              </Button>
            </div>
          ) : undefined
        }
      />
      <Card>
        <div className="grid gap-4 md:grid-cols-[minmax(220px,320px)_minmax(180px,260px)_1fr]">
          <Select
            label="Menu"
            value={menuId}
            onChange={(id) => {
              setParams(id ? { menuId: id } : {});
              setCategoryId("ALL");
            }}
            options={menus.map((x) => ({ value: x.id, label: x.name }))}
          />
          <Select
            label="Category"
            value={categoryId}
            onChange={setCategoryId}
            options={[
              { value: "ALL", label: "All categories" },
              ...categories.map((x) => ({
                value: x.id,
                label: `${x.name}${x.isActive ? "" : " (Inactive)"}`,
              })),
            ]}
          />
          <Input
            label="Search this menu"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            leftIcon={<Search className="h-4 w-4" />}
            placeholder="Item name or SKU"
          />
        </div>
      </Card>
      {!menuId ? (
        <Card>
          <EmptyState
            icon={<Utensils className="h-12 w-12" />}
            title="Select a menu"
            description="Choose a menu to manage its categories and items."
          />
        </Card>
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            {categories.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCategoryId(c.id)}
                className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${categoryId === c.id ? "border-primary bg-primary text-primary-foreground" : "border-border bg-surface"}`}
              >
                {c.name}{" "}
                <span className="opacity-70">
                  ({items.filter((x) => x.menuCategoryId === c.id).length})
                </span>
                {canManage && (
                  <span
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedCategoryId(c.id);
                      setDialog("categoryStatus");
                    }}
                    className="ml-2 underline"
                  >
                    {c.isActive ? "Disable" : "Enable"}
                  </span>
                )}
              </button>
            ))}
          </div>
          {itemsQuery.error && (
            <Alert variant="error">
              {(itemsQuery.error as ApiError).message}
            </Alert>
          )}
          <Card padding="none" className="overflow-hidden">
            {itemsQuery.isLoading ? (
              <LoadingScreen text="Loading items..." />
            ) : !visible.length ? (
              <div className="p-10">
                <EmptyState
                  title="No menu items found"
                  description="Add an item or adjust the selected category and search."
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <SortableTable className="w-full min-w-[920px]">
                  <thead className="bg-surface-secondary text-left text-xs uppercase text-muted-foreground">
                    <tr>
                      <th className="px-5 py-3">Menu item</th>
                      <th className="px-5 py-3">Category</th>
                      <th className="px-5 py-3">Preparation station</th>
                      <th className="px-5 py-3">Operational state</th>
                      <th className="px-5 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {visible.map((item) => (
                      <tr
                        key={item.id}
                        className="hover:bg-surface-secondary/40"
                      >
                        <td className="px-5 py-4">
                          <p className="font-semibold">{item.displayName}</p>
                          <p className="text-xs text-muted-foreground">
                            {item.productName} · {item.productSku}
                          </p>
                        </td>
                        <td className="px-5 py-4 text-sm">
                          {item.categoryName}
                        </td>
                        <td className="px-5 py-4 text-sm">
                          {item.preparationStationName || "No station"}
                        </td>
                        <td className="px-5 py-4">
                          <div className="flex gap-1">
                            <Badge
                              text={item.isActive ? "Active" : "Inactive"}
                              active={item.isActive}
                            />
                            <Badge
                              text={
                                item.isAvailable ? "Available" : "Unavailable"
                              }
                              active={item.isAvailable}
                            />
                          </div>
                        </td>
                        <td className="px-5 py-4">
                          <div className="flex justify-end gap-1">
                            <IconButton
                              title="View item"
                              onClick={() => {
                                setSelectedItem(item);
                                setDialog("view");
                              }}
                            >
                              <Eye className="h-4 w-4" />
                            </IconButton>
                            <Button
                              size="xs"
                              variant="outline"
                              onClick={() =>
                                nav(
                                  `/menu/recipes?menuId=${menuId}&itemId=${item.id}`,
                                )
                              }
                            >
                              Manage Recipes
                            </Button>
                            {canManage && (
                              <>
                                <Button
                                  size="xs"
                                  variant="outline"
                                  onClick={() => {
                                    setSelectedItem(item);
                                    setDialog("availability");
                                  }}
                                >
                                  {item.isAvailable
                                    ? "Mark unavailable"
                                    : "Mark available"}
                                </Button>
                                <IconButton
                                  title={
                                    item.isActive ? "Deactivate" : "Activate"
                                  }
                                  onClick={() => {
                                    setSelectedItem(item);
                                    setDialog("itemStatus");
                                  }}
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
          <Alert variant="info" title="Active and available are different">
            Inactive items are removed from normal operational use. Unavailable
            items stay configured but are temporarily blocked from ordering.
          </Alert>
        </>
      )}
      <Modal
        isOpen={dialog === "category"}
        onClose={() => setDialog(null)}
        title="Add menu category"
        size="md"
      >
        <CategoryForm
          busy={categorySave.isPending}
          onCancel={() => setDialog(null)}
          onSubmit={(v) => categorySave.mutate(v)}
        />
      </Modal>
      <Modal
        isOpen={dialog === "item"}
        onClose={() => setDialog(null)}
        title="Add menu item"
        size="lg"
      >
        <ItemForm
          busy={itemSave.isPending}
          categories={categories.filter((x) => x.isActive)}
          products={productsQuery.data?.data.data ?? []}
          stations={(stationsQuery.data?.data ?? []).filter((x) => x.isActive)}
          onCancel={() => setDialog(null)}
          onSubmit={(v) => itemSave.mutate(v)}
        />
      </Modal>
      <Modal
        isOpen={dialog === "view"}
        onClose={() => setDialog(null)}
        title="Menu item details"
        size="md"
      >
        {detailQuery.isLoading ? (
          <LoadingScreen text="Loading item..." />
        ) : detailQuery.data?.data ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <Info
              label="Display name"
              value={detailQuery.data.data.displayName}
            />
            <Info
              label="Catalogue product"
              value={detailQuery.data.data.productName}
            />
            <Info label="Category" value={detailQuery.data.data.categoryName} />
            <Info
              label="Preparation station"
              value={detailQuery.data.data.preparationStationName || "None"}
            />
            <div className="sm:col-span-2">
              <Info
                label="Description"
                value={detailQuery.data.data.description || "No description"}
              />
            </div>
          </div>
        ) : (
          <Alert variant="error">Unable to load this item.</Alert>
        )}
      </Modal>
      <Modal
        isOpen={["categoryStatus", "availability", "itemStatus"].includes(
          dialog ?? "",
        )}
        onClose={() => setDialog(null)}
        title="Confirm status change"
        size="sm"
      >
        <Alert variant="warning">
          This change affects what staff can sell through POS.
        </Alert>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="outline" onClick={() => setDialog(null)}>
            Cancel
          </Button>
          <Button isLoading={toggle.isPending} onClick={() => toggle.mutate()}>
            Confirm
          </Button>
        </div>
      </Modal>
    </div>
  );
}
function CategoryForm({
  busy,
  onCancel,
  onSubmit,
}: {
  busy: boolean;
  onCancel: () => void;
  onSubmit: (v: MenuCategoryInput) => void;
}) {
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [order, setOrder] = useState("0");
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (code.trim() && name.trim())
          onSubmit({
            code: code.trim(),
            name: name.trim(),
            displayOrder: Number(order || 0),
          });
      }}
    >
      <AutoNumberInput
        label="Category code"
        documentType="MENU_CATEGORY"
        required
        value={code}
        onValueChange={(next) => setCode(next.toUpperCase())}
      />
      <Input
        label="Category name"
        required
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <Input
        label="Display order"
        type="number"
        min="0"
        value={order}
        onChange={(e) => setOrder(e.target.value)}
      />
      <FormActions busy={busy} cancel={onCancel} label="Add Category" />
    </form>
  );
}
function ItemForm({
  busy,
  categories,
  products,
  stations,
  onCancel,
  onSubmit,
}: {
  busy: boolean;
  categories: Array<{ id: string; name: string }>;
  products: Array<{ id: string; name: string; sku: string }>;
  stations: Array<{ id: string; name: string; branchName: string }>;
  onCancel: () => void;
  onSubmit: (v: MenuItemInput) => void;
}) {
  const [category, setCategory] = useState("");
  const [product, setProduct] = useState("");
  const [station, setStation] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [order, setOrder] = useState("0");
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (category && product && name.trim())
          onSubmit({
            menuCategoryId: category,
            productId: product,
            preparationStationId: station || undefined,
            displayName: name.trim(),
            description: description.trim() || undefined,
            displayOrder: Number(order || 0),
          });
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Select
          label="Category"
          value={category}
          onChange={setCategory}
          options={categories.map((x) => ({ value: x.id, label: x.name }))}
        />
        <Select
          label="Catalogue product"
          value={product}
          onChange={(v) => {
            setProduct(v);
            setName(products.find((x) => x.id === v)?.name ?? "");
          }}
          options={products.map((x) => ({
            value: x.id,
            label: `${x.name} (${x.sku})`,
          }))}
        />
      </div>
      <Input
        label="Display name"
        required
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <Input
        label="Description"
        value={description}
        onChange={(e) => setDescription(e.target.value)}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <Select
          label="Preparation station (optional)"
          value={station}
          onChange={setStation}
          options={stations.map((x) => ({
            value: x.id,
            label: `${x.name} · ${x.branchName}`,
          }))}
          optional
        />
        <Input
          label="Display order"
          type="number"
          min="0"
          value={order}
          onChange={(e) => setOrder(e.target.value)}
        />
      </div>
      <p className="text-xs text-muted-foreground">
        Selling prices and units are maintained against the catalogue product;
        this API links the existing product to the menu.
      </p>
      <FormActions busy={busy} cancel={onCancel} label="Add Item" />
    </form>
  );
}
function Select({
  label,
  value,
  onChange,
  options,
  optional,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: Array<{ value: string; label: string }>;
  optional?: boolean;
}) {
  return (
    <label className="space-y-1.5">
      <span className="text-sm font-medium">{label}</span>
      <select
        className="h-10 w-full rounded-md border border-border bg-surface px-3 text-sm"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="">{optional ? "None" : "Select..."}</option>
        {options.map((x) => (
          <option key={x.value} value={x.value}>
            {x.label}
          </option>
        ))}
      </select>
    </label>
  );
}
function FormActions({
  busy,
  cancel,
  label,
}: {
  busy: boolean;
  cancel: () => void;
  label: string;
}) {
  return (
    <div className="flex justify-end gap-2 border-t border-border pt-4">
      <Button variant="outline" onClick={cancel}>
        Cancel
      </Button>
      <Button type="submit" isLoading={busy}>
        {label}
      </Button>
    </div>
  );
}
function Badge({ text, active }: { text: string; active: boolean }) {
  return (
    <span
      className={`rounded-full px-2 py-1 text-[11px] font-bold ${active ? "bg-success/10 text-success" : "bg-warning/10 text-warning"}`}
    >
      {text}
    </span>
  );
}
function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs uppercase text-muted-foreground">{label}</p>
      <p className="mt-1 text-sm font-semibold">{value}</p>
    </div>
  );
}
