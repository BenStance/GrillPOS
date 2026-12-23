import { usePermissions } from "@/hooks/usePermissions";
import { InventoryDocumentList } from "../components/InventoryDocumentList";
export default function AdjustmentListPage() {
  const { hasPermission } = usePermissions();
  return (
    <InventoryDocumentList
      kind="adjustments"
      createPath="/inventory/adjustments/create"
      canCreate={hasPermission("stock_adjustments.manage")}
      popupDetails
    />
  );
}
