import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { LoadingScreen } from "@/components/common/LoadingScreen";
import { Modal } from "@/components/ui/Modal";
import { usePermissions } from "@/hooks/usePermissions";
import { purchasingApi } from "../api/purchasing.api";
import { purchasingKeys } from "../api/purchasing.keys";
import { PurchasingDetails } from "../components/PurchasingDetails";
import { PurchasingList } from "../components/PurchasingList";
export default function PurchaseReturnListPage() {
  const { hasPermission } = usePermissions();
  const [params, setParams] = useSearchParams();
  const id = params.get("view") ?? "";
  const detail = useQuery({
    queryKey: purchasingKeys.return(id),
    queryFn: ({ signal }) => purchasingApi.getReturn(id, { signal }),
    enabled: !!id,
  });
  return (
    <>
      <PurchasingList
        kind="returns"
        canCreate={hasPermission("purchase_returns.manage")}
        canPost={hasPermission("purchase_returns.post")}
        canManage={hasPermission("purchase_returns.manage")}
      />
      <Modal
        isOpen={!!id}
        onClose={() =>
          setParams(
            (current) => {
              current.delete("view");
              return current;
            },
            { replace: true },
          )
        }
        title={detail.data?.data.document_number ?? "Purchase return details"}
        size="full"
      >
        {detail.isLoading ? (
          <LoadingScreen text="Loading purchase return..." />
        ) : detail.data?.data ? (
          <PurchasingDetails doc={detail.data.data} />
        ) : (
          <p className="text-sm text-muted-foreground">
            Purchase return not found.
          </p>
        )}
      </Modal>
    </>
  );
}
