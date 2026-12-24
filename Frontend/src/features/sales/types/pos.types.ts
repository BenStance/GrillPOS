// /features/sales/types/pos.types.ts

// ============================================================================
// SCOPE & PAGINATION
// ============================================================================

export type PosScope = {
  branchId: string;
  stockLocationId?: string;
};

export type PosPagination = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

// ============================================================================
// INITIALIZATION
// ============================================================================

export type PosShiftStatus = "OPEN" | "CLOSED";

export type PosShift = {
  id: string;
  status: PosShiftStatus;
  shiftNumber: string;
  openedAt: string;
  closedAt?: string | null;
  openingFloat: number;
  closingFloat?: number | null;
  cashDifference?: number | null;
};

export type PosSettings = {
  pricesIncludeTax: boolean;
  allowNegativeStock: boolean;
  allowOpenTabs: boolean;
  requireTableForDineIn: boolean;
  receiptFooter: string;
};

export type PosPaymentMethod = {
  code: string;
  name: string;
  isActive: boolean;
  isCash: boolean;
  requiresReference: boolean;
};

export type PosPermissions = {
  canCreateOrder: boolean;
    requiresOrderShift?: boolean;
  canApplyDiscount: boolean;
  canVoidOrder: boolean;
  canProcessPayment: boolean;
  canOpenTab: boolean;
};

export type PosInitialization = {
  branch: {
    id: string;
    name: string;
    currency: string;
    timezone: string;
  };
  stockLocation: {
    id: string;
    name: string;
  };
  shift: PosShift | null;
  settings: PosSettings;
  paymentMethods: PosPaymentMethod[];
  permissions: PosPermissions;
};

// ============================================================================
// MENU
// ============================================================================

export type PosStation = "BAR" | "KITCHEN" | "GRILL";

export type PosCategory = {
  id: string;
  name: string;
  displayOrder: number;
};

export type PosMenuItem = {
  menuItemId: string;
  productId: string;
  name: string;
  description: string | null;
  categoryId: string;
  sellingPrice: number;
  taxRate: number;
  imageUrl: string | null;
  station: PosStation | null;
  available: boolean;
  availableQuantity: number;
  trackStock: boolean;
};

export type PosMenu = {
  categories: PosCategory[];
  items: PosMenuItem[];
  pagination: PosPagination;
};

// ============================================================================
// TABLES
// ============================================================================

export type PosTableStatus =
  | "AVAILABLE"
  | "OCCUPIED"
  | "RESERVED"
  | "CLEANING"
  | "INACTIVE";

export type PosTable = {
  id: string;
  number: string;
  name: string;
  capacity: number | null;
  status: PosTableStatus;
  activeOrderId: string | null;
  waiterId: string | null;
  waiterName: string | null;
};

export type PosTables = {
  items: PosTable[];
};

export type ServiceTableOperationalStatus = "ACTIVE" | "OUT_OF_SERVICE" | "INACTIVE";
export type ServiceTableOccupancyStatus = "AVAILABLE" | "OCCUPIED" | ServiceTableOperationalStatus;
export type ServiceTable = {
  id: string;
  branch_id: string;
  code: string;
  name: string;
  section: string | null;
  capacity: number | null;
  display_order: number;
  operational_status: ServiceTableOperationalStatus;
  occupancy_status: ServiceTableOccupancyStatus;
  active_tab_id: string | null;
  tab_number: string | null;
};

export type ServiceTableInput = {
  branchId: string;
  code: string;
  name: string;
  section?: string;
  capacity?: number;
  displayOrder?: number;
};

// ============================================================================
// ORDERS
// ============================================================================

export type PosOrderType =
  | "DINE_IN"
  | "TAKEAWAY"
  | "DELIVERY"
  | "BAR_COUNTER";

export type PosOrderStatus =
  | "DRAFT"
  | "OPEN"
  | "SENT"
  | "IN_PREPARATION"
  | "READY"
  | "SERVED"
  | "PARTIALLY_PAID"
  | "PAID"
  | "CLOSED"
  | "VOIDED"
  | "CANCELLED";

export type PosOrderLineStatus = "ACTIVE" | "VOIDED" | "CANCELLED";

export type PosOrderLine = {
  id: string;
  orderId: string;
  menuItemId: string;
  productId: string;
  name: string;
  quantity: number;
  unitPrice: number;
  taxRate: number;
  taxAmount: number;
  discountAmount: number;
  lineTotal: number;
  notes: string | null;
  station: PosStation | null;
  sent: boolean;
  sentAt: string | null;
  status: PosOrderLineStatus;
  voidReason: string | null;
};

export type PosOrderUser = {
  id: string;
  firstName: string;
  lastName: string;
};

export type PosOrder = {
  id: string;
  version: number;
  orderNumber: string;
  status: PosOrderStatus;
  orderType: PosOrderType;
  branchId: string;
  stockLocationId: string;
  shiftId: string;
  tableId: string | null;
  table?: {
    id: string;
    number: string;
    name: string;
  } | null;
  customerGroupId: string | null;
  lines: PosOrderLine[];
  subtotal: number;
  discountTotal: number;
  taxTotal: number;
  total: number;
  amountPaid: number;
  amountDue: number;
  notes: string | null;
  createdBy: PosOrderUser;
  createdAt: string;
  updatedAt: string;
  sentAt: string | null;
  paidAt: string | null;
  closedAt: string | null;
  voidedAt: string | null;
  voidReason: string | null;
};

export type PosOrderSummary = Omit<PosOrder, "lines"> & {
  lines?: PosOrderLine[];
  itemCount: number;
};

export type PosOrderList = {
  items: PosOrderSummary[];
  pagination: PosPagination;
};

export type PosOrderTicket = {
  id: string;
  sales_order_id: string;
  preparation_station_id: string;
  ticket_number: string;
  status: string;
};

// ============================================================================
// INPUTS
// ============================================================================

export type PosCreateOrderInput = PosScope & {
  stockLocationId: string;
    shiftId?: string;
  orderType: PosOrderType;
  tableId?: string;
  customerGroupId?: string;
  notes?: string;
};

export type PosAddLineInput = {
  menuItemId: string;
  quantity: number;
  notes?: string;
};

export type PosUpdateLineInput = {
  quantity: number;
  notes?: string;
};

export type PosUpdateOrderInput = {
  version: number;
  notes?: string;
};

export type PosDiscountType = "PERCENTAGE" | "FIXED_AMOUNT";

export type PosDiscountInput = {
  version?: number;
  discountType: PosDiscountType;
  discountValue: number;
  reason: string;
  authorizedBy?: string;
};

// ============================================================================
// TABS
// ============================================================================

export type PosTabStatus = "OPEN" | "PARTIALLY_PAID" | "PAID" | "CLOSED" | "CANCELLED";

export type PosTab = {
  id: string;
  version: number;
  tabNumber: string;
  tabName: string | null;
  tabType: PosOrderType;
  orderId: string | null;
  orderNumber?: string | null;
  orderStatus?: PosOrderStatus | null;
  itemCount?: number;
  tableId: string | null;
  table?: {
    id: string;
    number: string;
    name: string;
  } | null;
  customerGroupId: string | null;
  status: PosTabStatus;
  openedBy: PosOrderUser;
  waiter?: PosOrderUser | null;
  openedAt: string;
  closedAt: string | null;
  closedBy?: PosOrderUser | null;
  order?: PosOrder;
  orderTotal?: number;
  subtotal: number;
  discountTotal: number;
  taxTotal: number;
  total: number;
  amountPaid: number;
  amountDue: number;
  notes: string | null;
};

export type PosTabs = {
  items: PosTab[];
  pagination: PosPagination;
};

// ============================================================================
// PAYMENTS
// ============================================================================

export type PosPaymentStatus = "COMPLETED" | "VOIDED";

export type PosPaymentMethodCode =
  | "CASH"
  | "MOBILE_MONEY"
  | "CARD"
  | string;

export type PosPaymentTender = {
  method: PosPaymentMethodCode;
  amount: number;
  reference?: string;
};

export type PosPaymentInput = {
  version?: number;
  shiftId: string;
  payments: PosPaymentTender[];
  amountTendered?: number;
};

export type PosPayment = {
  id: string;
  orderId: string;
  method: PosPaymentMethodCode;
  amount: number;
  reference: string | null;
  status: PosPaymentStatus;
  processedBy: PosOrderUser;
  processedAt: string;
  voidedAt: string | null;
  voidReason: string | null;
  voidedBy?: PosOrderUser | null;
};

export type PosPaymentResult = {
  order: PosOrder;
  payments: PosPayment[];
  amountPaid: number;
  amountDue: number;
  change: number;
};

// ============================================================================
// RECEIPT
// ============================================================================

export type PosReceiptBusiness = {
  name: string;
  tin?: string | null;
  address?: string | null;
  phone?: string | null;
  email?: string | null;
};

export type PosReceiptBranch = {
  name: string;
  address?: string | null;
  phone?: string | null;
};

export type PosReceipt = {
  receiptNumber: string;
  business: PosReceiptBusiness;
  branch: PosReceiptBranch;
  order: PosOrder;
  lines: PosOrderLine[];
  payments: PosPayment[];
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
  amountPaid: number;
  change: number;
  cashier: PosOrderUser;
  printedAt: string;
};

// Compatibility aliases used by the POS hooks/components.
export type PosCartLine = PosMenuItem & { quantity: number };
export type PosCreateOrder = PosCreateOrderInput;
export type PosOrderLineInput = PosAddLineInput;
