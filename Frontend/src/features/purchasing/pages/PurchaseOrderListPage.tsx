import { usePermissions } from "@/hooks/usePermissions";
import { PurchasingList } from "../components/PurchasingList";
export default function PurchaseOrderListPage() {
  const { hasPermission } = usePermissions();
  return (
    <PurchasingList
      kind="orders"
      canCreate={hasPermission("purchase_orders.manage")}
      canManage={hasPermission("purchase_orders.manage")}
    />
  );
}
