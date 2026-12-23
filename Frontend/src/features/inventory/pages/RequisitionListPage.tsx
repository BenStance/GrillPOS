import { usePermissions } from "@/hooks/usePermissions";
import { InventoryDocumentList } from "../components/InventoryDocumentList";
export default function RequisitionListPage() {
  const { hasPermission } = usePermissions();
  return (
    <InventoryDocumentList
      kind="requisitions"
      createPath="/inventory/requisitions/create"
      detailsBase="/inventory/requisitions"
      canCreate={hasPermission("stock_requisitions.manage")}
    />
  );
}
