import { SortableTable } from "@/components/common/SortableTable";
import { useState } from "react";
import {
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useNavigate, useSearchParams } from "react-router-dom";
import { BookOpen, CheckCircle2, Eye, Plus } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { EmptyState } from "@/components/common/EmptyState";
import { LoadingScreen } from "@/components/common/LoadingScreen";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { AutoNumberInput } from "@/features/settings/components/AutoNumberInput";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { usePermissions } from "@/hooks/usePermissions";
import type { ApiError } from "@/types/api.types";
import { menusApi } from "../api/menus.api";
import { recipesApi } from "../api/recipes.api";
import { menuKeys } from "../api/menus.keys";
import type { RecipeInput } from "../menus.types";
export default function RecipeListPage() {
  const [params, setParams] = useSearchParams();
  const nav = useNavigate();
  const client = useQueryClient();
  const { showToast } = useToast();
  const { hasPermission } = usePermissions();
  const canManage = hasPermission("recipes.manage");
  const menuId = params.get("menuId") ?? "";
  const itemId = params.get("itemId") ?? "";
  const [creating, setCreating] = useState(false);
  const [activating, setActivating] = useState<string | null>(null);
  const menusQuery = useQuery({
    queryKey: menuKeys.list,
    queryFn: ({ signal }) => menusApi.menus({ signal }),
  });
  const menus = menusQuery.data?.data ?? [];
  const itemQueries = useQueries({
    queries: menus.map((menu) => ({
      queryKey: menuKeys.items(menu.id),
      queryFn: ({ signal }: { signal: AbortSignal }) =>
        menusApi.items(menu.id, { signal }),
    })),
  });
  const recipesQuery = useQuery({
    queryKey: menuKeys.recipes(itemId),
    queryFn: ({ signal }) => recipesApi.recipes(itemId, { signal }),
    enabled: !!itemId,
  });
  const items = itemQueries.flatMap((query, index) =>
    (query.data?.data ?? []).map((item) => ({
      ...item,
      menuName: menus[index].name,
    })),
  );
  const selectedItem = items.find((item) => item.id === itemId);
  const recipes = recipesQuery.data?.data ?? [];
  const create = useMutation({
    mutationFn: (input: RecipeInput) => recipesApi.recipe(itemId, input),
    onSuccess: async (r) => {
      showToast(
        "Recipe draft created. Add ingredients before activation.",
        "success",
      );
      setCreating(false);
      await client.invalidateQueries({ queryKey: menuKeys.recipes(itemId) });
      nav(`/menu/recipes/${r.data.id}`);
    },
    onError: (e: ApiError) => showToast(e.message, "error"),
  });
  const activate = useMutation({
    mutationFn: (id: string) => recipesApi.activate(id),
    onSuccess: async () => {
      showToast("Recipe activated for future sales", "success");
      setActivating(null);
      await client.invalidateQueries({ queryKey: menuKeys.recipes(itemId) });
    },
    onError: (e: ApiError) => showToast(e.message, "error"),
  });
  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="Recipes"
        subtitle="Select a menu item to manage its recipe versions and ingredients."
        icon={<BookOpen className="h-6 w-6" />}
        actions={
          canManage && itemId ? (
            <Button size="sm" onClick={() => setCreating(true)}>
              <Plus className="h-4 w-4" />
              Create Recipe
            </Button>
          ) : undefined
        }
      />
      <Card>
        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            label="Filter by menu (optional)"
            value={menuId}
            onChange={(v) => setParams(v ? { menuId: v } : {})}
            options={menus.map((x) => ({ value: x.id, label: x.name }))}
          />
          <Select
            label="Menu item"
            value={itemId}
            onChange={(v) =>
              setParams(
                v
                  ? { ...(menuId ? { menuId } : {}), itemId: v }
                  : menuId
                    ? { menuId }
                    : {},
              )
            }
            options={items
              .filter((item) => !menuId || item.menuId === menuId)
              .map((x) => ({
                value: x.id,
                label: `${x.displayName} (${x.menuName})`,
              }))}
          />
        </div>
        {itemQueries.some((query) => query.isLoading) && (
          <p className="mt-2 text-sm text-muted-foreground">
            Loading menu items...
          </p>
        )}
        {(menusQuery.isError || itemQueries.some((query) => query.isError)) && (
          <Alert variant="error" className="mt-3">
            Some menu items could not be loaded. Refresh and try again.
          </Alert>
        )}
      </Card>
      {!itemId ? (
        <Card>
          <EmptyState
            title="Select a menu item"
            description="Recipes are versioned and listed for one menu item at a time."
          />
        </Card>
      ) : recipesQuery.isLoading ? (
        <LoadingScreen text="Loading recipes..." />
      ) : recipesQuery.error ? (
        <Alert variant="error">
          {(recipesQuery.error as ApiError).message}
        </Alert>
      ) : (
        <Card padding="none" className="overflow-hidden">
          {!recipes.length ? (
            <div className="p-10">
              <EmptyState
                title="No recipes yet"
                description="Create a draft recipe, add its ingredients, then activate it."
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <SortableTable className="w-full min-w-[760px]">
                <thead className="bg-surface-secondary text-left text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="px-5 py-3">Recipe</th>
                    <th className="px-5 py-3">Version</th>
                    <th className="px-5 py-3">Output</th>
                    <th className="px-5 py-3">Ingredients</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {recipes.map((r) => (
                    <tr key={r.id} className="hover:bg-surface-secondary/40">
                      <td className="px-5 py-4">
                        <p className="font-semibold">{r.name}</p>
                        <p className="font-mono text-xs text-muted-foreground">
                          {r.code}
                        </p>
                      </td>
                      <td className="px-5 py-4 text-sm">v{r.version}</td>
                      <td className="px-5 py-4 text-sm">{r.outputQuantity}</td>
                      <td className="px-5 py-4 text-sm">{r.ingredientCount}</td>
                      <td className="px-5 py-4">
                        <span
                          className={`rounded-full px-2.5 py-1 text-xs font-bold ${r.isActive ? "bg-success/10 text-success" : "bg-warning/10 text-warning"}`}
                        >
                          {r.isActive ? "Active" : "Draft"}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex justify-end gap-2">
                          <Button
                            size="xs"
                            variant="outline"
                            onClick={() => nav(`/menu/recipes/${r.id}`)}
                          >
                            <Eye className="h-3.5 w-3.5" />
                            Manage Ingredients
                          </Button>
                          {canManage && !r.isActive && (
                            <Button
                              size="xs"
                              onClick={() => setActivating(r.id)}
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Activate
                            </Button>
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
      )}
      <Modal
        isOpen={creating}
        onClose={() => setCreating(false)}
        title={`Create recipe draft${selectedItem ? ` for ${selectedItem.displayName}` : ""}`}
        size="lg"
      >
        <RecipeForm
          key={itemId}
          itemName={selectedItem?.displayName ?? ""}
          busy={create.isPending}
          onCancel={() => setCreating(false)}
          onSubmit={(v) => create.mutate(v)}
        />
      </Modal>
      <Modal
        isOpen={!!activating}
        onClose={() => setActivating(null)}
        title="Activate recipe"
        size="sm"
      >
        <Alert variant="warning" title="Use this recipe for future sales?">
          Activation replaces the currently active recipe for this menu item.
          The recipe must contain valid ingredients.
        </Alert>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="outline" onClick={() => setActivating(null)}>
            Cancel
          </Button>
          <Button
            isLoading={activate.isPending}
            onClick={() => activating && activate.mutate(activating)}
          >
            Activate Recipe
          </Button>
        </div>
      </Modal>
    </div>
  );
}
function RecipeForm({
  itemName,
  busy,
  onCancel,
  onSubmit,
}: {
  itemName: string;
  busy: boolean;
  onCancel: () => void;
  onSubmit: (v: RecipeInput) => void;
}) {
  const [code, setCode] = useState("");
  const [name, setName] = useState(itemName ? `${itemName} Recipe` : "");
  const [version, setVersion] = useState("1");
  const [output, setOutput] = useState("1");
  const [notes, setNotes] = useState("");
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (code.trim() && name.trim() && Number(output) > 0)
          onSubmit({
            code: code.trim(),
            name: name.trim(),
            version: Number(version),
            outputQuantity: Number(output),
            notes: notes.trim() || undefined,
          });
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <AutoNumberInput
          label="Recipe code"
          documentType="RECIPE"
          required
          value={code}
          onValueChange={(next) => setCode(next.toUpperCase())}
        />
        <Input
          label="Recipe name"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          label="Version"
          required
          type="number"
          min="1"
          step="1"
          value={version}
          onChange={(e) => setVersion(e.target.value)}
        />
        <Input
          label="Output quantity"
          required
          type="number"
          min="0.0001"
          step="0.0001"
          value={output}
          onChange={(e) => setOutput(e.target.value)}
        />
      </div>
      <Input
        label="Notes"
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
      />
      <div className="flex justify-end gap-2 border-t border-border pt-4">
        <Button variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" isLoading={busy}>
          Create Draft
        </Button>
      </div>
    </form>
  );
}
function Select({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: Array<{ value: string; label: string }>;
}) {
  return (
    <label className="space-y-1.5">
      <span className="text-sm font-medium">{label}</span>
      <select
        className="h-10 w-full rounded-md border border-border bg-surface px-3 text-sm"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="">Select...</option>
        {options.map((x) => (
          <option key={x.value} value={x.value}>
            {x.label}
          </option>
        ))}
      </select>
    </label>
  );
}
