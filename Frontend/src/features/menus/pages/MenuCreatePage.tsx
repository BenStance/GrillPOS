import { createId } from "@/lib/random-id";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { UtensilsCrossed } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { Card } from "@/components/ui/Card";
import { useToast } from "@/components/ui/Toast";
import { useAuth } from "@/hooks/useAuth";
import type { ApiError } from "@/types/api.types";
import { MenuForm } from "../components/MenuForm";
import { menusApi } from "../api/menus.api";
import { menuKeys } from "../api/menus.keys";
import type { MenuInput } from "../menus.types";
export default function MenuCreatePage() {
  const nav = useNavigate();
  const client = useQueryClient();
  const { showToast } = useToast();
  const { user } = useAuth();
  const [branchIds, setBranchIds] = useState<string[]>([]);
  const save = useMutation({
    mutationFn: async (input: MenuInput) => {
      const created = await menusApi.createMenu(input, {
        idempotencyKey: createId(),
      });
      let branchError = "";
      try {
        if (branchIds.length)
          await menusApi.branches(created.data.id, { branchIds });
      } catch (error) {
        branchError = (error as ApiError).message || "Branch assignment failed";
      }
      return { created, branchError };
    },
    onSuccess: async ({ created, branchError }) => {
      await client.invalidateQueries({ queryKey: menuKeys.all });
      showToast(
        branchError
          ? `Menu created, but branches were not assigned: ${branchError}. Retry from Menu Details.`
          : "Menu created",
        branchError ? "warning" : "success",
      );
      nav(`/menu/${created.data.id}`);
    },
    onError: (e: ApiError) =>
      showToast(e.message || "Menu creation failed", "error"),
  });
  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="Create Menu"
        subtitle="Set up the menu first, then add categories, items and recipes."
        icon={<UtensilsCrossed className="h-6 w-6" />}
        back
        backPath="/menu"
      />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <Card>
          <MenuForm
            busy={save.isPending}
            onCancel={() => nav("/menu")}
            onSubmit={(value) => save.mutate(value)}
          />
        </Card>
        <Card>
          <h2 className="font-semibold">Branch availability</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Choose the branches that may use this menu. You can change this
            later.
          </p>
          <div className="mt-4 space-y-2">
            {(user?.branches ?? []).map((b) => (
              <label
                key={b.id}
                className="flex items-center gap-3 rounded-lg border border-border p-3"
              >
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-primary"
                  checked={branchIds.includes(b.id)}
                  onChange={(e) =>
                    setBranchIds((ids) =>
                      e.target.checked
                        ? [...ids, b.id]
                        : ids.filter((id) => id !== b.id),
                    )
                  }
                />
                <span className="text-sm font-medium">{b.name}</span>
              </label>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
