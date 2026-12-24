import { SortableTable } from "@/components/common/SortableTable";
import { createId } from "@/lib/random-id";
import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useParams } from "react-router-dom";
import { BookOpen, CheckCircle2, Plus, Save, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { LoadingScreen } from "@/components/common/LoadingScreen";
import { Alert } from "@/components/ui/Alert";
import { Button, IconButton } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { usePermissions } from "@/hooks/usePermissions";
import type { ApiError } from "@/types/api.types";
import { formatCurrency } from "@/utils/currency";
import { productsApi } from "@/features/products/api/products.api";
import { unitsApi } from "@/features/products/api/units.api";
import { productKeys } from "@/features/products/api/products.keys";
import { recipesApi } from "../api/recipes.api";
import { menusApi } from "../api/menus.api";
import { menuKeys } from "../api/menus.keys";
import type { RecipeIngredient } from "../menus.types";
type Row = {
  key: string;
  productId: string;
  unitId: string;
  quantity: string;
  wastagePercentage: string;
  stockLocationType: string;
};
export default function RecipeDetailsPage() {
  const { id = "" } = useParams();
  const client = useQueryClient();
  const { showToast } = useToast();
  const { hasPermission } = usePermissions();
  const canManage = hasPermission("recipes.manage");
  const canCost = hasPermission("recipe_costs.view");
  const [rows, setRows] = useState<Row[]>([]);
  const [dirty, setDirty] = useState(false);
  const [confirmActivate, setConfirmActivate] = useState(false);
  const query = useQuery({
    queryKey: menuKeys.recipe(id),
    queryFn: ({ signal }) => recipesApi.getRecipe(id, { signal }),
    enabled: !!id,
  });
  const recipe = query.data?.data;
  const itemQuery = useQuery({
    queryKey: menuKeys.item(recipe?.menuItemId),
    queryFn: ({ signal }) => menusApi.getItem(recipe!.menuItemId, { signal }),
    enabled: !!recipe?.menuItemId,
  });
  const costQuery = useQuery({
    queryKey: menuKeys.recipeCost(id),
    queryFn: ({ signal }) => recipesApi.cost(id, { signal }),
    enabled: !!id && canCost,
  });
  const productsQuery = useQuery({
    queryKey: productKeys.list({ recipe: true }),
    queryFn: ({ signal }) =>
      productsApi.list({ page: 1, limit: 100, isActive: true }, { signal }),
  });
  const unitsQuery = useQuery({
    queryKey: productKeys.units,
    queryFn: ({ signal }) => unitsApi.list({ signal }),
  });
  const products = productsQuery.data?.data.data ?? [];
  const units = unitsQuery.data?.data ?? [];
  useEffect(() => {
    if (!recipe || dirty) return;
    setRows(
      recipe.ingredients.map((x: RecipeIngredient) => ({
        key: x.id ?? createId(),
        productId: x.productId,
        unitId: x.unitId,
        quantity: String(x.quantity),
        wastagePercentage: String(x.wastagePercentage ?? 0),
        stockLocationType: x.stockLocationType ?? "",
      })),
    );
  }, [recipe, dirty]);
  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (dirty) e.preventDefault();
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);
  const errors = useMemo(() => {
    const list: string[] = [];
    if (!rows.length)
      list.push("Add at least one ingredient before saving or activation.");
    const seen = new Set<string>();
    rows.forEach((r, i) => {
      if (!r.productId || !r.unitId || Number(r.quantity) <= 0)
        list.push(`Ingredient ${i + 1} is incomplete.`);
      const key = `${r.productId}:${r.unitId}`;
      if (seen.has(key))
        list.push(
          `Ingredient ${i + 1} duplicates a product and unit combination.`,
        );
      seen.add(key);
      const product = products.find((p) => p.id === r.productId);
      if (product && r.unitId !== product.baseUnitId)
        list.push(`${product.name} must use its base unit in this editor.`);
    });
    return list;
  }, [rows, products]);
  const save = useMutation({
    mutationFn: () =>
      recipesApi.ingredients(id, {
        ingredients: rows.map((r) => ({
          productId: r.productId,
          unitId: r.unitId,
          quantity: Number(r.quantity),
          wastagePercentage: Number(r.wastagePercentage || 0),
          stockLocationType: r.stockLocationType.trim() || undefined,
        })),
      }),
    onSuccess: async () => {
      setDirty(false);
      showToast("Complete ingredient list saved", "success");
      await Promise.all([
        client.invalidateQueries({ queryKey: menuKeys.recipe(id) }),
        client.invalidateQueries({ queryKey: menuKeys.recipeCost(id) }),
      ]);
    },
    onError: (e: ApiError) => showToast(e.message, "error"),
  });
  const activate = useMutation({
    mutationFn: () => recipesApi.activate(id),
    onSuccess: async () => {
      setConfirmActivate(false);
      showToast("Recipe activated for future sales", "success");
      await client.invalidateQueries({ queryKey: ["recipes"] });
    },
    onError: (e: ApiError) => showToast(e.message, "error"),
  });
  if (query.isLoading) return <LoadingScreen text="Loading recipe..." />;
  if (!recipe)
    return (
      <Alert variant="error">
        {(query.error as ApiError)?.message || "Recipe not found"}
      </Alert>
    );
  const editable = canManage && !recipe.isActive;
  const update = (
    key: string,
    field: keyof Omit<Row, "key">,
    value: string,
  ) => {
    setRows((all) =>
      all.map((r) =>
        r.key === key
          ? {
              ...r,
              [field]: value,
              ...(field === "productId"
                ? {
                    unitId:
                      products.find((p) => p.id === value)?.baseUnitId ?? "",
                  }
                : {}),
            }
          : r,
      ),
    );
    setDirty(true);
  };
  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title={recipe.name}
        subtitle={`${recipe.menuItemName} · ${recipe.code} · Version ${recipe.version}`}
        icon={<BookOpen className="h-6 w-6" />}
        back
        backPath={`/menu/recipes?menuId=${recipe.menuId}&itemId=${recipe.menuItemId}`}
        actions={
          editable ? (
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  setRows((x) => [
                    ...x,
                    {
                      key: createId(),
                      productId: "",
                      unitId: "",
                      quantity: "1",
                      wastagePercentage: "0",
                      stockLocationType: "",
                    },
                  ])
                }
              >
                <Plus className="h-4 w-4" />
                Add Ingredient
              </Button>
              <Button
                size="sm"
                disabled={!dirty || !!errors.length}
                isLoading={save.isPending}
                onClick={() => save.mutate()}
              >
                <Save className="h-4 w-4" />
                Save Ingredients
              </Button>
            </div>
          ) : undefined
        }
      />
      {recipe.isActive && (
        <Alert variant="info" title="Active recipe is read-only">
          Create a new recipe version from the recipe list to change ingredients
          without rewriting historical operations.
        </Alert>
      )}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <Info label="Status" value={recipe.isActive ? "Active" : "Draft"} />
        <Info label="Output quantity" value={recipe.outputQuantity} />
        <Info
          label="Effective from"
          value={
            recipe.effectiveFrom
              ? new Date(recipe.effectiveFrom).toLocaleString()
              : "Not active"
          }
        />
        <Info
          label="Updated"
          value={new Date(recipe.updatedAt).toLocaleString()}
        />
      </div>
      {canCost && (
        <Card>
          <h2 className="font-semibold">Recipe cost estimate</h2>
          {costQuery.isLoading ? (
            <p className="mt-3 text-sm text-muted-foreground">
              Calculating cost...
            </p>
          ) : costQuery.data?.data ? (
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <Info
                label="Ingredient cost"
                value={formatCurrency(Number(costQuery.data.data.totalCost))}
              />
              <Info
                label="Cost per output unit"
                value={formatCurrency(
                  Number(costQuery.data.data.costPerOutput),
                )}
              />
            </div>
          ) : (
            <p className="mt-3 text-sm text-muted-foreground">
              Cost unavailable
            </p>
          )}
          <p className="mt-3 text-xs text-muted-foreground">
            This is an ingredient estimate, not the business’s final net profit.
          </p>
        </Card>
      )}
      <Card padding="none" className="overflow-hidden">
        <div className="border-b border-border p-5">
          <h2 className="font-semibold">Ingredients</h2>
          <p className="text-sm text-muted-foreground">
            Saving replaces the recipe’s complete ingredient list. Base
            catalogue units are used to guarantee valid conversion.
          </p>
        </div>
        {!rows.length ? (
          <div className="p-8 text-center text-sm text-muted-foreground">
            No ingredients have been configured.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <SortableTable className="w-full min-w-[920px]">
              <thead className="bg-surface-secondary text-left text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Product</th>
                  <th className="px-4 py-3">Quantity</th>
                  <th className="px-4 py-3">Unit</th>
                  <th className="px-4 py-3">Wastage %</th>
                  <th className="px-4 py-3">Stock location type</th>
                  {editable && <th className="px-4 py-3" />}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((row) => (
                  <tr key={row.key}>
                    <td className="px-4 py-3">
                      <select
                        disabled={!editable}
                        className="h-10 w-full rounded-md border border-border bg-surface px-3 text-sm"
                        value={row.productId}
                        onChange={(e) =>
                          update(row.key, "productId", e.target.value)
                        }
                      >
                        <option value="">Select product</option>
                        {products
                          .filter(
                            (p) =>
                              p.trackInventory &&
                              p.id !== itemQuery.data?.data.productId,
                          )
                          .map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name} ({p.sku})
                            </option>
                          ))}
                      </select>
                    </td>
                    <td className="px-4 py-3">
                      <Input
                        disabled={!editable}
                        type="number"
                        min="0.0001"
                        step="0.0001"
                        value={row.quantity}
                        onChange={(e) =>
                          update(row.key, "quantity", e.target.value)
                        }
                      />
                    </td>
                    <td className="px-4 py-3 text-sm">
                      {units.find((u) => u.id === row.unitId)?.name ||
                        "Select product"}
                    </td>
                    <td className="px-4 py-3">
                      <Input
                        disabled={!editable}
                        type="number"
                        min="0"
                        max="100"
                        step="0.0001"
                        value={row.wastagePercentage}
                        onChange={(e) =>
                          update(row.key, "wastagePercentage", e.target.value)
                        }
                      />
                    </td>
                    <td className="px-4 py-3">
                      <Input
                        disabled={!editable}
                        value={row.stockLocationType}
                        onChange={(e) =>
                          update(row.key, "stockLocationType", e.target.value)
                        }
                        placeholder="Optional"
                      />
                    </td>
                    {editable && (
                      <td className="px-4 py-3">
                        <IconButton
                          title="Remove ingredient"
                          className="text-destructive"
                          onClick={() => {
                            setRows((x) => x.filter((r) => r.key !== row.key));
                            setDirty(true);
                          }}
                        >
                          <Trash2 className="h-4 w-4" />
                        </IconButton>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </SortableTable>
          </div>
        )}
      </Card>
      {!!errors.length && dirty && (
        <Alert variant="warning" title="Review ingredients">
          <ul className="list-disc pl-5 text-sm">
            {errors.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        </Alert>
      )}
      {canManage && !recipe.isActive && (
        <div className="flex justify-end">
          <Button
            disabled={dirty || !!errors.length}
            onClick={() => setConfirmActivate(true)}
          >
            <CheckCircle2 className="h-4 w-4" />
            Activate Recipe
          </Button>
        </div>
      )}
      <Modal
        isOpen={confirmActivate}
        onClose={() => setConfirmActivate(false)}
        title="Activate recipe"
        size="sm"
      >
        <Alert variant="warning">
          This recipe will be used for applicable future sales and will replace
          the current active version. Unsaved changes cannot be activated.
        </Alert>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="outline" onClick={() => setConfirmActivate(false)}>
            Cancel
          </Button>
          <Button
            isLoading={activate.isPending}
            onClick={() => activate.mutate()}
          >
            Activate
          </Button>
        </div>
      </Modal>
    </div>
  );
}
function Info({ label, value }: { label: string; value: string }) {
  return (
    <Card>
      <p className="text-xs uppercase text-muted-foreground">{label}</p>
      <p className="mt-1 text-base font-bold">{value}</p>
    </Card>
  );
}
