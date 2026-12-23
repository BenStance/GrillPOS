import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useParams } from "react-router-dom";
import { Pencil } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { LoadingScreen } from "@/components/common/LoadingScreen";
import { Alert } from "@/components/ui/Alert";
import { Card } from "@/components/ui/Card";
import { useToast } from "@/components/ui/Toast";
import type { ApiError } from "@/types/api.types";
import { MenuForm } from "../components/MenuForm";
import { menusApi } from "../api/menus.api";
import { menuKeys } from "../api/menus.keys";
import type { MenuInput } from "../menus.types";
export default function MenuEditPage() {
  const { id = "" } = useParams();
  const nav = useNavigate();
  const client = useQueryClient();
  const { showToast } = useToast();
  const [dirty, setDirty] = useState(false);
  const query = useQuery({
    queryKey: menuKeys.detail(id),
    queryFn: ({ signal }) => menusApi.menu(id, { signal }),
    enabled: !!id,
  });
  useEffect(() => {
    const block = (e: BeforeUnloadEvent) => {
      if (dirty) e.preventDefault();
    };
    window.addEventListener("beforeunload", block);
    return () => window.removeEventListener("beforeunload", block);
  }, [dirty]);
  const save = useMutation({
    mutationFn: (input: MenuInput) => menusApi.updateMenu(id, input),
    onSuccess: async () => {
      setDirty(false);
      showToast("Menu updated", "success");
      await client.invalidateQueries({ queryKey: menuKeys.all });
      nav(`/menu/${id}`);
    },
    onError: (e: ApiError) =>
      showToast(e.message || "Menu update failed", "error"),
  });
  if (query.isLoading) return <LoadingScreen text="Loading menu..." />;
  if (!query.data?.data)
    return (
      <Alert variant="error">
        {(query.error as ApiError)?.message || "Menu not found"}
      </Alert>
    );
  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="Edit Menu"
        subtitle="Branch assignments, status and default selection are managed separately."
        icon={<Pencil className="h-6 w-6" />}
        back
        backPath={`/menu/${id}`}
      />
      <Card>
        <div onInput={() => setDirty(true)}>
          <MenuForm
            menu={query.data.data}
            busy={save.isPending}
            onCancel={() => {
              if (!dirty || window.confirm("Discard unsaved changes?"))
                nav(`/menu/${id}`);
            }}
            onSubmit={(value) => save.mutate(value)}
          />
        </div>
      </Card>
    </div>
  );
}
