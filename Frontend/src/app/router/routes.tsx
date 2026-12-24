// /app/router/routes.tsx
import { lazy as reactLazy, type ComponentType } from "react";
import type { RouteObject } from "react-router-dom";

type PageModule = Record<string, unknown> & { default?: ComponentType };

const ScaffoldPage = () => (
  <main className="p-6">
    <h1 className="text-2xl font-semibold">Page under development</h1>
  </main>
);

/**
 * Supports both default exports and the named exports used by the current
 * scaffold pages. Empty scaffold modules receive a safe placeholder.
 */
const lazy = (loader: () => Promise<PageModule>) =>
  reactLazy(async () => {
    const module = await loader();
    const namedComponent = Object.values(module).find(
      (value): value is ComponentType => typeof value === "function",
    );

    return { default: module.default ?? namedComponent ?? ScaffoldPage };
  });

// ============================================================================
// LAZY LOADING - Performance optimization
// ============================================================================

// Auth Pages
const LoginPage = lazy(() => import("@/features/auth/pages/LoginPage"));
const ForgotPasswordPage = lazy(
  () => import("@/features/auth/pages/ForgotPasswordPage"),
);
const ResetPasswordPage = lazy(
  () => import("@/features/auth/pages/ResetPasswordPage"),
);
const VerifyMfaPage = lazy(() => import("@/features/auth/pages/VerifyMfaPage"));
const ChangePasswordPage = lazy(
  () => import("@/features/auth/pages/ChangePasswordPage"),
);
const SessionsPage = lazy(() => import("@/features/auth/pages/SessionsPage"));

// Dashboard Pages
const DashboardEntryPage = lazy(
  () => import("@/features/dashboard/pages/DashboardEntryPage"),
);
const OwnerDashboardPage = lazy(
  () => import("@/features/dashboard/pages/OwnerDashboardPage"),
);
const BranchDashboardPage = lazy(
  () => import("@/features/dashboard/pages/BranchDashboardPage"),
);
const OperationalDashboardPage = lazy(
  () => import("@/features/dashboard/pages/OperationalDashboardPage"),
);

// POS & Sales Pages
const POSPage = lazy(() => import("@/features/sales/pages/POSPage"));
const OrderListPage = lazy(
  () => import("@/features/sales/pages/OrderListPage"),
);
const ReceiptPage = lazy(() => import("@/features/sales/pages/ReceiptPage"));
const TableManagementPage = lazy(
  () => import("@/features/sales/pages/TableManagementPage"),
);
const OpenTabsPage = lazy(() => import("@/features/sales/pages/OpenTabsPage"));

// Inventory Pages
const StockBalancePage = lazy(
  () => import("@/features/inventory/pages/StockBalancePage"),
);
// const MeatControlPage = lazy(
//   () => import("@/features/meat-control/pages/MeatControlPage"),
// );
const StockLedgerPage = lazy(
  () => import("@/features/inventory/pages/StockLedgerPage"),
);
const AdjustmentListPage = lazy(
  () => import("@/features/inventory/pages/AdjustmentListPage"),
);
const AdjustmentCreatePage = lazy(
  () => import("@/features/inventory/pages/AdjustmentCreatePage"),
);
const TransferListPage = lazy(
  () => import("@/features/inventory/pages/TransferListPage"),
);
const TransferCreatePage = lazy(
  () => import("@/features/inventory/pages/TransferCreatePage"),
);
const TransferDetailsPage = lazy(
  () => import("@/features/inventory/pages/TransferDetailsPage"),
);
const StockCountListPage = lazy(
  () => import("@/features/inventory/pages/StockCountListPage"),
);
const StockCountCreatePage = lazy(
  () => import("@/features/inventory/pages/StockCountCreatePage"),
);
const StockCountDetailsPage = lazy(
  () => import("@/features/inventory/pages/StockCountDetailsPage"),
);
const RequisitionListPage = lazy(
  () => import("@/features/inventory/pages/RequisitionListPage"),
);
const RequisitionCreatePage = lazy(
  () => import("@/features/inventory/pages/RequisitionCreatePage"),
);
const RequisitionDetailsPage = lazy(
  () => import("@/features/inventory/pages/RequisitionDetailsPage"),
);

// Purchasing Pages
const PurchaseOrderListPage = lazy(
  () => import("@/features/purchasing/pages/PurchaseOrderListPage"),
);
const PurchaseOrderCreatePage = lazy(
  () => import("@/features/purchasing/pages/PurchaseOrderCreatePage"),
);
const PurchaseOrderDetailsPage = lazy(
  () => import("@/features/purchasing/pages/PurchaseOrderDetailsPage"),
);
const PurchaseOrderEditPage = lazy(
  () => import("@/features/purchasing/pages/PurchaseOrderEditPage"),
);
const GoodsReceiptListPage = lazy(
  () => import("@/features/purchasing/pages/GoodsReceiptListPage"),
);
const GoodsReceiptCreatePage = lazy(
  () => import("@/features/purchasing/pages/GoodsReceiptCreatePage"),
);
const GoodsReceiptDetailsPage = lazy(
  () => import("@/features/purchasing/pages/GoodsReceiptDetailsPage"),
);
const SupplierInvoiceListPage = lazy(
  () => import("@/features/purchasing/pages/SupplierInvoiceListPage"),
);
const SupplierInvoiceDetailsPage = lazy(
  () => import("@/features/purchasing/pages/SupplierInvoiceDetailsPage"),
);
const PurchaseReturnListPage = lazy(
  () => import("@/features/purchasing/pages/PurchaseReturnListPage"),
);
const PurchaseReturnCreatePage = lazy(
  () => import("@/features/purchasing/pages/PurchaseReturnCreatePage"),
);

// Menu Pages
const MenuListPage = lazy(() => import("@/features/menus/pages/MenuListPage"));
const MenuCreatePage = lazy(
  () => import("@/features/menus/pages/MenuCreatePage"),
);
const MenuDetailsPage = lazy(
  () => import("@/features/menus/pages/MenuDetailsPage"),
);
const MenuEditPage = lazy(() => import("@/features/menus/pages/MenuEditPage"));
const MenuItemsPage = lazy(
  () => import("@/features/menus/pages/MenuItemsPage"),
);
const RecipeListPage = lazy(
  () => import("@/features/menus/pages/RecipeListPage"),
);
const RecipeDetailsPage = lazy(
  () => import("@/features/menus/pages/RecipeDetailsPage"),
);
const PreparationStationsPage = lazy(
  () => import("@/features/menus/pages/PreparationStationsPage"),
);

// Product Pages
const ProductListPage = lazy(
  () => import("@/features/products/pages/ProductListPage"),
);
const ProductCreatePage = lazy(
  () => import("@/features/products/pages/ProductCreatePage"),
);
const ProductDetailsPage = lazy(
  () => import("@/features/products/pages/ProductDetailsPage"),
);
const ProductEditPage = lazy(
  () => import("@/features/products/pages/ProductEditPage"),
);
const ProductPricesPage = lazy(
  () => import("@/features/products/pages/ProductPricesPage"),
);
const CategoryListPage = lazy(
  () => import("@/features/products/pages/CategoryListPage"),
);
const UnitListPage = lazy(
  () => import("@/features/products/pages/UnitListPage"),
);
const UnitConversionPage = lazy(
  () => import("@/features/products/pages/UnitConversionPage"),
);

// Supplier Pages
const SupplierListPage = lazy(
  () => import("@/features/suppliers/pages/SupplierListPage"),
);
const SupplierCreatePage = lazy(
  () => import("@/features/suppliers/pages/SupplierCreatePage"),
);
const SupplierDetailsPage = lazy(
  () => import("@/features/suppliers/pages/SupplierDetailsPage"),
);
const SupplierEditPage = lazy(
  () => import("@/features/suppliers/pages/SupplierEditPage"),
);
const SupplierProductsPage = lazy(
  () => import("@/features/suppliers/pages/SupplierProductsPage"),
);

// Customer Pages
const CustomerGroupListPage = lazy(
  () => import("@/features/customers/pages/CustomerGroupListPage"),
);
const CustomerGroupCreatePage = lazy(
  () => import("@/features/customers/pages/CustomerGroupCreatePage"),
);
const CustomerGroupDetailsPage = lazy(
  () => import("@/features/customers/pages/CustomerGroupDetailsPage"),
);
const CustomerGroupEditPage = lazy(
  () => import("@/features/customers/pages/CustomerGroupEditPage"),
);

// User & Permission Pages
const UserListPage = lazy(() => import("@/features/users/pages/UserListPage"));
const RoleListPage = lazy(() => import("@/features/users/pages/RoleListPage"));
const RoleDetailsPage = lazy(
  () => import("@/features/users/pages/RoleDetailsPage"),
);
const PermissionListPage = lazy(
  () => import("@/features/users/pages/PermissionListPage"),
);

// Branch Pages
const BranchListPage = lazy(
  () => import("@/features/branches/pages/BranchListPage"),
);
const BranchCreatePage = lazy(
  () => import("@/features/branches/pages/BranchCreatePage"),
);
const BranchDetailsPage = lazy(
  () => import("@/features/branches/pages/BranchDetailsPage"),
);
const BranchEditPage = lazy(
  () => import("@/features/branches/pages/BranchEditPage"),
);
const StockLocationListPage = lazy(
  () => import("@/features/branches/pages/StockLocationListPage"),
);
const StockLocationDetailsPage = lazy(
  () => import("@/features/branches/pages/StockLocationDetailsPage"),
);

// Business Pages
const BusinessProfilePage = lazy(
  () => import("@/features/businesses/pages/BusinessProfilePage"),
);
const SubscriptionPage = lazy(
  () => import("@/features/businesses/pages/SubscriptionPage"),
);
const PlansPage = lazy(() => import("@/features/businesses/pages/PlansPage"));

// Report Pages
const ReportsPage = lazy(() => import("@/features/reports/pages/ReportsPage"));
const SalesReportPage = lazy(
  () => import("@/features/reports/pages/SalesReportPage"),
);
const StockReportPage = lazy(
  () => import("@/features/reports/pages/StockReportPage"),
);
const ProfitAndLossPage = lazy(
  () => import("@/features/reports/pages/ProfitAndLossPage"),
);
const BalanceSheetPage = lazy(
  () => import("@/features/reports/pages/BalanceSheetPage"),
);
const TrialBalancePage = lazy(
  () => import("@/features/reports/pages/TrialBalancePage"),
);
const ExpenseReportPage = lazy(
  () => import("@/features/reports/pages/ExpenseReportPage"),
);
const PurchaseReportPage = lazy(
  () => import("@/features/reports/pages/PurchaseReportPage"),
);
const ShiftReportPage = lazy(
  () => import("@/features/reports/pages/ShiftReportPage"),
);
const GrossProfitReportPage = lazy(
  () => import("@/features/reports/pages/GrossProfitReportPage"),
);
const ProfitabilityReportPage = lazy(
  () => import("@/features/reports/pages/ProfitabilityReportPage"),
);
const BranchPerformanceReportPage = lazy(
  () => import("@/features/reports/pages/BranchPerformanceReportPage"),
);
const InventoryVarianceReportPage = lazy(
  () => import("@/features/reports/pages/InventoryVarianceReportPage"),
);
const RecipeCostReportPage = lazy(
  () => import("@/features/reports/pages/RecipeCostReportPage"),
);
const WastageReportPage = lazy(
  () => import("@/features/reports/pages/WastageReportPage"),
);

// Shift Pages
const CurrentShiftPage = lazy(
  () => import("@/features/shifts/pages/CurrentShiftPage"),
);
const CloseShiftPage = lazy(
  () => import("@/features/shifts/pages/CloseShiftPage"),
);
const ShiftListPage = lazy(
  () => import("@/features/shifts/pages/ShiftListPage"),
);

// Expense Pages
const ExpenseListPage = lazy(
  () => import("@/features/expenses/pages/ExpenseListPage"),
);
const ExpenseCreatePage = lazy(
  () => import("@/features/expenses/pages/ExpenseCreatePage"),
);
const ExpenseDetailsPage = lazy(
  () => import("@/features/expenses/pages/ExpenseDetailsPage"),
);
const ExpenseCategoriesPage = lazy(
  () => import("@/features/expenses/pages/ExpenseCategoriesPage"),
);

// Accounting Pages
const ChartOfAccountsPage = lazy(
  () => import("@/features/accounting/pages/ChartOfAccountsPage"),
);
const JournalEntryListPage = lazy(
  () => import("@/features/accounting/pages/JournalEntryListPage"),
);
const JournalEntryCreatePage = lazy(
  () => import("@/features/accounting/pages/JournalEntryCreatePage"),
);
const JournalEntryDetailsPage = lazy(
  () => import("@/features/accounting/pages/JournalEntryDetailsPage"),
);
const GeneralLedgerPage = lazy(
  () => import("@/features/accounting/pages/GeneralLedgerPage"),
);
const AccountingPeriodsPage = lazy(
  () => import("@/features/accounting/pages/AccountingPeriodsPage"),
);
const PostingGroupsPage = lazy(
  () => import("@/features/accounting/pages/PostingGroupsPage"),
);
const AccountDetailsPage = lazy(
  () => import("@/features/accounting/pages/AccountDetailsPage"),
);

// Accounts Payable Pages
const SupplierInvoiceListPageAP = lazy(
  () => import("@/features/accounts-payable/pages/SupplierInvoiceListPage"),
);
const SupplierPaymentListPage = lazy(
  () => import("@/features/accounts-payable/pages/SupplierPaymentListPage"),
);
const SupplierPaymentCreatePage = lazy(
  () => import("@/features/accounts-payable/pages/SupplierPaymentCreatePage"),
);
const PayablesAgeingPage = lazy(
  () => import("@/features/accounts-payable/pages/PayablesAgeingPage"),
);
const PayablesDashboardPage = lazy(
  () => import("@/features/accounts-payable/pages/PayablesDashboardPage"),
);
const CreditNoteListPage = lazy(
  () => import("@/features/accounts-payable/pages/CreditNoteListPage"),
);
const SupplierStatementPage = lazy(
  () => import("@/features/accounts-payable/pages/SupplierStatementPage"),
);

// Approval Pages
const ApprovalInboxPage = lazy(
  () => import("@/features/approvals/pages/ApprovalInboxPage"),
);
const ApprovalRequestDetailsPage = lazy(
  () => import("@/features/approvals/pages/ApprovalRequestDetailsPage"),
);
const ApprovalHistoryPage = lazy(
  () => import("@/features/approvals/pages/ApprovalHistoryPage"),
);
const ApprovalRulesPage = lazy(
  () => import("@/features/approvals/pages/ApprovalRulesPage"),
);

// Beverage Control Pages
const BeverageDashboardPage = lazy(
  () => import("@/features/beverage-control/pages/BeverageDashboardPage"),
);
const BeverageConsumptionPage = lazy(
  () => import("@/features/beverage-control/pages/BeverageConsumptionPage"),
);
const BottleOpeningPage = lazy(
  () => import("@/features/beverage-control/pages/BottleOpeningPage"),
);
const OpenBottleListPage = lazy(
  () => import("@/features/beverage-control/pages/OpenBottleListPage"),
);
const PourSizePage = lazy(
  () => import("@/features/beverage-control/pages/PourSizePage"),
);

// Fulfilment Pages
const KitchenDisplayPage = lazy(
  () => import("@/features/fulfilment/pages/KitchenDisplayPage"),
);
const BarDisplayPage = lazy(
  () => import("@/features/fulfilment/pages/BarDisplayPage"),
);
const TicketHistoryPage = lazy(
  () => import("@/features/fulfilment/pages/TicketHistoryPage"),
);

// Inventory Variance Pages
const InventoryVarianceListPage = lazy(
  () => import("@/features/inventory-variance/pages/InventoryVarianceListPage"),
);
const InventoryVarianceDetailsPage = lazy(
  () =>
    import("@/features/inventory-variance/pages/InventoryVarianceDetailsPage"),
);
const VarianceInvestigationPage = lazy(
  () => import("@/features/inventory-variance/pages/VarianceInvestigationPage"),
);

// Loss Pages
const LossRecordListPage = lazy(
  () => import("@/features/losses/pages/LossRecordListPage"),
);

// Reconciliation Pages
const ReconciliationListPage = lazy(
  () => import("@/features/reconciliation/pages/ReconciliationListPage"),
);
const ReconciliationCreatePage = lazy(
  () => import("@/features/reconciliation/pages/ReconciliationCreatePage"),
);
const ReconciliationDetailsPage = lazy(
  () => import("@/features/reconciliation/pages/ReconciliationDetailsPage"),
);
const PaymentDifferencePage = lazy(
  () => import("@/features/reconciliation/pages/PaymentDifferencePage"),
);

// Multi-Branch Pages
const BranchOverviewPage = lazy(
  () => import("@/features/multi-branch/pages/BranchOverviewPage"),
);
const BranchComparisonPage = lazy(
  () => import("@/features/multi-branch/pages/BranchComparisonPage"),
);
const BranchPoliciesPage = lazy(
  () => import("@/features/multi-branch/pages/BranchPoliciesPage"),
);
const CentralMenusPage = lazy(
  () => import("@/features/multi-branch/pages/CentralMenusPage"),
);
const CentralPricingPage = lazy(
  () => import("@/features/multi-branch/pages/CentralPricingPage"),
);
const CentralProductsPage = lazy(
  () => import("@/features/multi-branch/pages/CentralProductsPage"),
);

// Notification Pages
const NotificationListPage = lazy(
  () => import("@/features/notifications/pages/NotificationListPage"),
);
const NotificationDetailsPage = lazy(
  () => import("@/features/notifications/pages/NotificationDetailsPage"),
);
const NotificationPreferencesPage = lazy(
  () => import("@/features/notifications/pages/NotificationPreferencesPage"),
);

// Audit Log Pages
const AuditLogListPage = lazy(
  () => import("@/features/audit-logs/pages/AuditLogListPage"),
);
const AuditLogDetailsPage = lazy(
  () => import("@/features/audit-logs/pages/AuditLogDetailsPage"),
);

// Settings Pages
const GeneralSettingsPage = lazy(
  () => import("@/features/settings/pages/GeneralSettingsPage"),
);
const BusinessSettingsPage = lazy(
  () => import("@/features/settings/pages/BusinessSettingsPage"),
);
const BranchSettingsPage = lazy(
  () => import("@/features/settings/pages/BranchSettingsPage"),
);
const TaxRatesPage = lazy(
  () => import("@/features/settings/pages/TaxRatesPage"),
);
const NumberSequencesPage = lazy(
  () => import("@/features/settings/pages/NumberSequencesPage"),
);

// Landing & Error Pages
const LandingPage = lazy(() => import("@/pages/LandingPage"));
const NotFoundPage = lazy(() => import("@/pages/NotFoundPage"));
const ForbiddenPage = lazy(() => import("@/pages/ForbiddenPage"));
const ServerErrorPage = lazy(() => import("@/pages/ServerErrorPage"));
const RegisterPage = lazy(() => import("@/pages/RegisterPage"));
const AwaitingApprovalPage = lazy(() => import("@/pages/AwaitingApprovalPage"));
const SubscriptionRequiredPage = lazy(
  () => import("@/pages/SubscriptionRequiredPage"),
);
const PaymentProofPage = lazy(() => import("@/pages/PaymentProofPage"));
const PlatformBusinessApprovalsPage = lazy(
  () => import("@/features/businesses/pages/PlatformBusinessApprovalsPage"),
);
const PlatformSubscriptionsPage = lazy(
  () => import("@/features/subscriptions/pages/PlatformSubscriptionsPage"),
);
const PlatformTrialsPage = lazy(
  () => import("@/features/subscriptions/pages/PlatformTrialsPage"),
);
const PlatformDashboardPage = lazy(
  () => import("@/features/platform/pages/PlatformDashboardPage"),
);
const PlatformUsersPage = lazy(
  () => import("@/features/platform/pages/PlatformUsersPage"),
);
const PlatformNotificationsPage = lazy(
  () => import("@/features/platform/pages/PlatformNotificationsPage"),
);
const PlatformBroadcastPage = lazy(
  () => import("@/features/platform/pages/PlatformBroadcastPage"),
);
const PlatformSettingsPage = lazy(
  () => import("@/features/platform/pages/PlatformSettingsPage"),
);
const PlatformRevenueAnalysisPage = lazy(
  () => import("@/features/platform/pages/PlatformRevenueAnalysisPage"),
);
const PlatformRolesPage = lazy(
  () => import("@/features/platform/pages/PlatformRolesPage"),
);
const PlatformPermissionsPage = lazy(
  () => import("@/features/platform/pages/PlatformPermissionsPage"),
);
const PlatformAuditLogsPage = lazy(
  () => import("@/features/platform/pages/PlatformAuditLogsPage"),
);

// ============================================================================
// ROUTE CONFIGURATION INTERFACE
// ============================================================================

export type BusinessDashboardRole =
  | "OWNER"
  | "MANAGER"
  | "CASHIER"
  | "WAITER"
  | "BARTENDER"
  | "STOREKEEPER"
  | "KITCHEN_STAFF"
  | "ACCOUNTANT";

export type AppRoute = RouteObject & {
  /** Layout to use for this route */
  layout?: "auth" | "dashboard" | "pos" | "print" | "none";
  /** Whether the route requires authentication */
  protected?: boolean;
  /** Restrict route to the global platform administrator. */
  platformOnly?: boolean;
  /** Authenticated utility route shared by platform and business users. */
  sharedAuthenticated?: boolean;
  /** Required permissions to access this route */
  permissions?: string[];
  /** Subscription feature flags required by this route. */
  planFeatures?: string[];
  /** Require a selected branch present in the profile's branch assignments. */
  requiresBranch?: boolean;
  /** Used only for role-specific dashboard isolation. */
  dashboardRole?: BusinessDashboardRole;
  /** Page title for document.title */
  title?: string;
  /** Whether to show in sidebar navigation */
  showInSidebar?: boolean;
  /** Sidebar icon name */
  icon?: string;
  /** Parent menu group */
  group?: string;
  /** Order in sidebar */
  order?: number;
  /** Whether to show breadcrumbs */
  showBreadcrumbs?: boolean;
};

// ============================================================================
// PERMISSION CONSTANTS - Centralized for security
// ============================================================================

export const Permissions = {
  // Platform administration (never grants tenant access)
  PLATFORM_DASHBOARD: "platform.dashboard.view",
  PLATFORM_BUSINESSES: "platform.businesses.manage",
  PLATFORM_USERS_VIEW: "platform.users.view",
  PLATFORM_USERS_MANAGE: "platform.users.manage",
  PLATFORM_SUBSCRIPTIONS: "platform.subscriptions.manage",
  PLATFORM_SETTINGS: "platform.settings.manage",
  PLATFORM_BROADCAST: "platform.notifications.broadcast",
  PLATFORM_ROLES: "platform.roles.view",
  PLATFORM_PERMISSIONS: "platform.permissions.view",
  PLATFORM_AUDIT: "platform.audit.view",

  // Dashboard
  VIEW_DASHBOARD: "dashboard.view",
  VIEW_OWNER_DASHBOARD: "dashboard.view",
  VIEW_BRANCH_DASHBOARD: "dashboard.view",

  // Sales / POS
  VIEW_POS: "sales.orders.create",
  PROCESS_PAYMENT: "sales.payments.create",
  VIEW_ORDERS: "sales.orders.view",
  MANAGE_ORDERS: "sales.orders.create",
  VIEW_TABLES: "service_tables.view",
  MANAGE_TABLES: "service_tables.manage",

  // Inventory
  VIEW_INVENTORY: "inventory.view",
  MANAGE_INVENTORY: "inventory.manage",
  VIEW_STOCK_BALANCE: "inventory.view",
  VIEW_STOCK_LEDGER: "inventory.view",
  CREATE_ADJUSTMENT: "stock_adjustments.manage",
  VIEW_ADJUSTMENTS: "stock_adjustments.view",
  CREATE_TRANSFER: "stock_transfers.manage",
  VIEW_TRANSFERS: "stock_transfers.view",
  CREATE_STOCK_COUNT: "stock_counts.manage",
  VIEW_STOCK_COUNTS: "stock_counts.view",
  VIEW_REQUISITIONS: "stock_requisitions.view",
  CREATE_REQUISITION: "stock_requisitions.manage",

  // Purchasing
  VIEW_PURCHASING: "purchase_orders.view",
  MANAGE_PURCHASING: "purchase_orders.manage",
  CREATE_PURCHASE_ORDER: "purchase_orders.manage",
  APPROVE_PURCHASE_ORDER: "purchase_orders.open",
  CREATE_GOODS_RECEIPT: "goods_receipts.manage",
  VIEW_GOODS_RECEIPTS: "goods_receipts.view",
  VIEW_SUPPLIER_INVOICES: "supplier_invoices.view",
  CREATE_SUPPLIER_INVOICE: "supplier_invoices.manage",
  CREATE_PURCHASE_RETURN: "purchase_returns.manage",
  VIEW_PURCHASE_RETURNS: "purchase_returns.view",

  // Menu
  VIEW_MENU: "menus.view",
  MANAGE_MENU: "menus.manage",
  VIEW_RECIPES: "recipes.view",
  MANAGE_RECIPES: "recipes.manage",
  VIEW_STATIONS: "preparation_stations.view",
  MANAGE_STATIONS: "preparation_stations.manage",

  // Products
  VIEW_PRODUCTS: "products.view",
  MANAGE_PRODUCTS: "products.manage",
  VIEW_CATEGORIES: "categories.view",
  MANAGE_CATEGORIES: "categories.manage",
  VIEW_UNITS: "units.view",
  MANAGE_UNITS: "units.manage",
  MANAGE_PRICES: "prices.manage",

  // Suppliers
  VIEW_SUPPLIERS: "suppliers.view",
  MANAGE_SUPPLIERS: "suppliers.manage",

  // Customers
  VIEW_CUSTOMER_GROUPS: "customer_groups.view",
  MANAGE_CUSTOMER_GROUPS: "customer_groups.manage",

  // Users & Roles
  VIEW_USERS: "users.view",
  MANAGE_USERS: "users.manage",
  VIEW_ROLES: "roles.view",
  MANAGE_ROLES: "roles.manage",
  VIEW_PERMISSIONS: "permissions.view",
  MANAGE_PERMISSIONS: "permissions.manage",

  // Branches
  VIEW_BRANCHES: "branches.view",
  MANAGE_BRANCHES: "branches.manage",
  VIEW_STOCK_LOCATIONS: "stock_locations.view",
  MANAGE_STOCK_LOCATIONS: "stock_locations.manage",

  // Business
  VIEW_BUSINESS: "settings.view",
  MANAGE_BUSINESS: "settings.manage",
  VIEW_SUBSCRIPTION: "settings.view",
  MANAGE_SUBSCRIPTION: "settings.manage",

  // Reports
  VIEW_REPORTS: "reports.sales.view",
  VIEW_SALES_REPORTS: "reports.sales.view",
  VIEW_STOCK_REPORTS: "reports.inventory.view",
  VIEW_ACCOUNTING_REPORTS: "accounting.view",
  VIEW_EXPENSE_REPORTS: "reports.expenses.view",
  VIEW_PURCHASE_REPORTS: "reports.purchases.view",
  VIEW_SHIFT_REPORTS: "reports.shifts.view",
  VIEW_BRANCH_REPORTS: "multi_branch.view",
  VIEW_PROFITABILITY_REPORTS: "reports.profitability.view",
  VIEW_ADVANCED_REPORTS: "reports.advanced.view",
  VIEW_RECIPE_COSTS: "recipe_costs.view",
  VIEW_LOSS_COSTS: "controlled_consumption.costs.view",
  EXPORT_REPORTS: "reports.advanced.view",

  // Shifts
  VIEW_SHIFTS: "shifts.view_own",
  MANAGE_SHIFTS: "shifts.view_all",
  OPEN_SHIFT: "shifts.open",
  CLOSE_SHIFT: "shifts.close_own",
  CLOSE_ANY_SHIFT: "shifts.close_any",
  RECORD_CASH_MOVEMENT: "shifts.cash_movements.create",

  // Expenses
  VIEW_EXPENSES: "expenses.view",
  MANAGE_EXPENSES: "expenses.create",
  VIEW_EXPENSE_CATEGORIES: "expense_categories.view",
  MANAGE_EXPENSE_CATEGORIES: "expense_categories.manage",

  // Accounting
  VIEW_ACCOUNTING: "accounting.view",
  MANAGE_ACCOUNTING: "accounting.setup",
  VIEW_CHART_OF_ACCOUNTS: "accounting.view",
  MANAGE_CHART_OF_ACCOUNTS: "accounting.setup",
  VIEW_JOURNAL_ENTRIES: "accounting.view",
  CREATE_JOURNAL_ENTRY: "accounting.post",
  VIEW_GENERAL_LEDGER: "accounting.view",
  VIEW_ACCOUNTING_PERIODS: "accounting.view",
  MANAGE_ACCOUNTING_PERIODS: "accounting.setup",

  // Accounts Payable
  VIEW_AP: "accounts_payable.view",
  MANAGE_AP: "accounts_payable.manage",
  VIEW_SUPPLIER_INVOICES_AP: "accounts_payable.view",
  CREATE_SUPPLIER_INVOICE_AP: "accounts_payable.create",
  VIEW_SUPPLIER_PAYMENTS: "accounts_payable.view",
  CREATE_SUPPLIER_PAYMENT: "accounts_payable.create",
  VIEW_PAYABLES_AGEING: "accounts_payable.view",
  VIEW_CREDIT_NOTES: "accounts_payable.view",
  CREATE_CREDIT_NOTES: "accounts_payable.create",

  // Approvals
  VIEW_APPROVALS: "approvals.view",
  MANAGE_APPROVALS: "approvals.manage",
  VIEW_APPROVAL_INBOX: "approvals.view",
  APPROVE_REQUESTS: "approvals.approve",
  VIEW_APPROVAL_RULES: "approval_workflows.view",
  MANAGE_APPROVAL_RULES: "approval_workflows.manage",

  // Beverage Control
  VIEW_BEVERAGE: "beverage_control.view",
  MANAGE_BEVERAGE: "beverage_control.manage",
  VIEW_BOTTLE_OPENING: "beverage_control.view",
  CREATE_BOTTLE_OPENING: "beverage_control.open",
  VIEW_POUR_SIZES: "beverage_control.view",
  MANAGE_POUR_SIZES: "beverage_control.manage",
  VIEW_CONSUMPTION: "beverage_control.view",

  // Fulfilment
  VIEW_KITCHEN_DISPLAY: "fulfilment.tickets.view",
  VIEW_BAR_DISPLAY: "fulfilment.tickets.view",
  VIEW_TICKET_HISTORY: "fulfilment.tickets.view",

  // Inventory Variance
  VIEW_VARIANCE: "inventory_variance.view",
  MANAGE_VARIANCE: "inventory_variance.calculate",
  INVESTIGATE_VARIANCE: "inventory_variance.investigate",

  // Losses
  VIEW_LOSSES: "controlled_consumption.view",
  MANAGE_LOSSES: "controlled_consumption.create",

  // Reconciliation
  VIEW_RECONCILIATION: "reconciliation.view",
  MANAGE_RECONCILIATION: "reconciliation.manage",

  // Multi-Branch
  VIEW_MULTI_BRANCH: "multi_branch.view",
  MANAGE_MULTI_BRANCH: "multi_branch.manage",

  // Notifications
  VIEW_NOTIFICATIONS: "notifications.view",
  MANAGE_NOTIFICATIONS: "notifications.manage",
  VIEW_PREFERENCES: "notifications.manage_preferences",
  MANAGE_PREFERENCES: "notifications.manage_preferences",

  // Audit Logs
  VIEW_AUDIT_LOGS: "audit_logs.view",
  VIEW_AUDIT_DETAILS: "audit_logs.view",
  EXPORT_AUDIT_LOGS: "audit_logs.export",

  // Settings
  VIEW_SETTINGS: "settings.view",
  MANAGE_SETTINGS: "settings.manage",
  VIEW_TAX_RATES: "taxes.view",
  MANAGE_TAX_RATES: "taxes.manage",
  VIEW_NUMBER_SEQUENCES: "number_sequences.view",
  MANAGE_NUMBER_SEQUENCES: "number_sequences.manage",
} as const;

// ============================================================================
// ROUTE DEFINITIONS
// ============================================================================

const routeDefinitions: AppRoute[] = [
  // ==========================================================================
  // PUBLIC ROUTES - Auth Layout
  // ==========================================================================
  {
    path: "/",
    element: <LandingPage />,
    layout: "none",
    title: "GrillPOS - Bar & Grill Management System",
  },
  {
    path: "/login",
    element: <LoginPage />,
    layout: "auth",
    title: "Login - GrillPOS",
  },
  {
    path: "/register",
    element: <RegisterPage />,
    layout: "none",
    title: "Register your business - GrillQ",
  },
  {
    path: "/forgot-password",
    element: <ForgotPasswordPage />,
    layout: "auth",
    title: "Forgot Password - GrillPOS",
  },
  {
    // The backend email uses /reset-password?token=..., while the optional
    // segment keeps older path-based reset links compatible.
    path: "/reset-password/:token?",
    element: <ResetPasswordPage />,
    layout: "auth",
    title: "Reset Password - GrillPOS",
  },
  {
    path: "/verify-mfa",
    element: <VerifyMfaPage />,
    layout: "auth",
    title: "Verify MFA - GrillPOS",
  },
  {
    path: "/awaiting-approval",
    element: <AwaitingApprovalPage />,
    layout: "none",
    protected: true,
    title: "Registration review - GrillQ",
  },
  {
    path: "/subscription-required",
    element: <SubscriptionRequiredPage />,
    layout: "none",
    protected: true,
    title: "Choose a subscription - GrillQ",
  },
  {
    path: "/subscription/payment-proof",
    element: <PaymentProofPage />,
    layout: "none",
    protected: true,
    title: "Payment proof - GrillQ",
  },
  {
    path: "/platform",
    element: <PlatformDashboardPage />,
    layout: "dashboard",
    protected: true,
    platformOnly: true,
    permissions: [Permissions.PLATFORM_DASHBOARD],
    title: "Dashboard",
    showInSidebar: true,
    icon: "LayoutDashboard",
    group: "platformOverview",
    order: 1,
  },
  {
    path: "/platform/revenue-analysis",
    element: <PlatformRevenueAnalysisPage />,
    layout: "dashboard",
    protected: true,
    platformOnly: true,
    permissions: [Permissions.PLATFORM_SUBSCRIPTIONS],
    title: "Revenue analysis",
    showInSidebar: true,
    icon: "TrendingUp",
    group: "platformBilling",
    order: 2,
  },
  {
    path: "/platform/businesses",
    element: <PlatformBusinessApprovalsPage />,
    layout: "dashboard",
    protected: true,
    platformOnly: true,
    permissions: [Permissions.PLATFORM_BUSINESSES],
    title: "Approved business",
    showInSidebar: true,
    icon: "Building2",
    group: "platformBusinesses",
    order: 3,
  },
  {
    path: "/platform/trials",
    element: <PlatformTrialsPage />,
    layout: "dashboard",
    protected: true,
    platformOnly: true,
    permissions: [Permissions.PLATFORM_SUBSCRIPTIONS],
    title: "Trial business",
    showInSidebar: true,
    icon: "Clock",
    group: "platformBusinesses",
    order: 4,
  },
  {
    path: "/platform/subscription-payments",
    element: <PlatformSubscriptionsPage />,
    layout: "dashboard",
    protected: true,
    platformOnly: true,
    permissions: [Permissions.PLATFORM_SUBSCRIPTIONS],
    title: "Subscriptions",
    showInSidebar: true,
    icon: "CreditCard",
    group: "platformBilling",
    order: 5,
  },
  {
    path: "/platform/users",
    element: <PlatformUsersPage />,
    layout: "dashboard",
    protected: true,
    platformOnly: true,
    permissions: [Permissions.PLATFORM_USERS_VIEW],
    title: "Users",
    showInSidebar: true,
    icon: "Users",
    group: "platformAccess",
    order: 6,
  },
  {
    path: "/platform/roles",
    element: <PlatformRolesPage />,
    layout: "dashboard",
    protected: true,
    platformOnly: true,
    permissions: [Permissions.PLATFORM_ROLES],
    title: "Roles",
    showInSidebar: true,
    icon: "Shield",
    group: "platformAccess",
    order: 7,
  },
  {
    path: "/platform/permissions",
    element: <PlatformPermissionsPage />,
    layout: "dashboard",
    protected: true,
    platformOnly: true,
    permissions: [Permissions.PLATFORM_PERMISSIONS],
    title: "Permissions",
    showInSidebar: true,
    icon: "Key",
    group: "platformAccess",
    order: 8,
  },
  {
    path: "/platform/audit-logs",
    element: <PlatformAuditLogsPage />,
    layout: "dashboard",
    protected: true,
    platformOnly: true,
    permissions: [Permissions.PLATFORM_AUDIT],
    title: "Audit logs",
    showInSidebar: true,
    icon: "FileText",
    group: "platformGovernance",
    order: 9,
  },
  {
    path: "/platform/notifications",
    element: <PlatformNotificationsPage />,
    layout: "dashboard",
    protected: true,
    platformOnly: true,
    permissions: [Permissions.PLATFORM_DASHBOARD],
    title: "Notifications",
    showInSidebar: true,
    icon: "Bell",
    group: "platformGovernance",
    order: 10,
  },
  {
    path: "/platform/notifications/broadcast",
    element: <PlatformBroadcastPage />,
    layout: "dashboard",
    protected: true,
    platformOnly: true,
    permissions: [Permissions.PLATFORM_BROADCAST],
    title: "Broadcast notification",
    showInSidebar: true,
    icon: "Megaphone",
    group: "platformGovernance",
    order: 11,
  },
  {
    path: "/platform/settings",
    element: <PlatformSettingsPage />,
    layout: "dashboard",
    protected: true,
    platformOnly: true,
    permissions: [Permissions.PLATFORM_SETTINGS],
    title: "Settings",
    showInSidebar: true,
    icon: "Settings",
    group: "platformConfiguration",
    order: 12,
  },

  // ==========================================================================
  // DASHBOARD ROUTES - Dashboard Layout
  // ==========================================================================
  {
    path: "/dashboard",
    element: <DashboardEntryPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_DASHBOARD],
    title: "Dashboard - GrillPOS",
    showInSidebar: false,
    showBreadcrumbs: true,
  },
  {
    path: "/dashboard/owner",
    element: <OwnerDashboardPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_OWNER_DASHBOARD],
    planFeatures: ["dashboard"],
    dashboardRole: "OWNER",
    title: "Owner Dashboard - GrillPOS",
    showInSidebar: true,
    icon: "Building2",
    group: "main",
    order: 1,
    showBreadcrumbs: true,
  },
  ...(
    [
      ["/dashboard/manager", "MANAGER", "Manager Dashboard"],
      ["/dashboard/cashier", "CASHIER", "Cashier Dashboard"],
      ["/dashboard/waiter", "WAITER", "Waiter Dashboard"],
      ["/dashboard/bartender", "BARTENDER", "Bartender Dashboard"],
      ["/dashboard/storekeeper", "STOREKEEPER", "Storekeeper Dashboard"],
      ["/dashboard/kitchen", "KITCHEN_STAFF", "Kitchen Dashboard"],
      ["/dashboard/accountant", "ACCOUNTANT", "Accountant Dashboard"],
    ] as const
  ).map(([path, dashboardRole, title], index) => ({
    path,
    element: <OperationalDashboardPage />,
    layout: "dashboard" as const,
    protected: true,
    permissions: [Permissions.VIEW_DASHBOARD],
    dashboardRole,
    title: `${title} - GrillPOS`,
    showInSidebar: true,
    icon: "LayoutDashboard",
    group: "main",
    order: index + 2,
    showBreadcrumbs: true,
  })),
  {
    path: "/dashboard/branch/:id",
    element: <BranchDashboardPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_BRANCH_DASHBOARD],
    title: "Branch Dashboard - GrillPOS",
    showBreadcrumbs: true,
  },

  // ==========================================================================
  // POS ROUTES - Business dashboard workspace
  // ==========================================================================
  {
    path: "/pos",
    element: <POSPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_POS],
    planFeatures: ["sales_pos"],
    requiresBranch: false,
    title: "Point of Sale - GrillPOS",
    showInSidebar: true,
    icon: "ShoppingCart",
    group: "pos",
    order: 1,
  },
  {
    path: "/pos/orders",
    element: <OrderListPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_ORDERS],
    title: "Orders - GrillPOS",
    showInSidebar: true,
    icon: "ClipboardList",
    group: "pos",
    order: 2,
    showBreadcrumbs: true,
  },
  {
    path: "/pos/receipt/:orderId",
    element: <ReceiptPage />,
    layout: "dashboard",
    protected: true,
    permissions: ["sales.receipts.view"],
    title: "Receipt - GrillPOS",
  },
  {
    path: "/pos/tables",
    element: <TableManagementPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_TABLES],
    title: "Table Management - GrillPOS",
    showInSidebar: true,
    icon: "Table",
    group: "pos",
    order: 3,
    showBreadcrumbs: true,
  },
  {
    path: "/pos/open-tabs",
    element: <OpenTabsPage />,
    layout: "dashboard",
    protected: true,
    permissions: ["sales.tabs.view"],
    title: "Open Tabs - GrillPOS",
    showInSidebar: true,
    icon: "CreditCard",
    group: "pos",
    order: 4,
    showBreadcrumbs: true,
  },

  // ==========================================================================
  // INVENTORY ROUTES
  // ==========================================================================
  {
    path: "/inventory",
    element: <StockBalancePage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_INVENTORY],
    title: "Stock Balances - GrillPOS",
    showInSidebar: true,
    icon: "Package",
    group: "inventory",
    order: 1,
    showBreadcrumbs: true,
  },
  // {
  //   path: "/meat-control",
  //   element: <MeatControlPage />,
  //   layout: "dashboard",
  //   protected: true,
  //   permissions: [Permissions.VIEW_INVENTORY],
  //   title: "Meat Control - GrillPOS",
  //   showInSidebar: true,
  //   icon: "Beef",
  //   group: "inventory",
  //   order: 2,
  // },
  {
    path: "/inventory/stock-balance",
    element: <StockBalancePage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_STOCK_BALANCE],
    title: "Stock Balance - GrillPOS",
    showInSidebar: false,
    icon: "Package2",
    group: "inventory",
    order: 2,
    showBreadcrumbs: true,
  },
  {
    path: "/inventory/ledger",
    element: <StockLedgerPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_STOCK_LEDGER],
    title: "Stock Ledger - GrillPOS",
    showInSidebar: true,
    icon: "BookOpen",
    group: "inventory",
    order: 3,
    showBreadcrumbs: true,
  },
  {
    path: "/inventory/adjustments",
    element: <AdjustmentListPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_ADJUSTMENTS],
    title: "Adjustments - GrillPOS",
    showInSidebar: true,
    icon: "RefreshCw",
    group: "inventory",
    order: 4,
    showBreadcrumbs: true,
  },
  {
    path: "/inventory/adjustments/create",
    element: <AdjustmentCreatePage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.CREATE_ADJUSTMENT],
    title: "Create Adjustment - GrillPOS",
    showBreadcrumbs: true,
  },
  {
    path: "/inventory/transfers",
    element: <TransferListPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_TRANSFERS],
    title: "Transfers - GrillPOS",
    showInSidebar: true,
    icon: "ArrowLeftRight",
    group: "inventory",
    order: 5,
    showBreadcrumbs: true,
  },
  {
    path: "/inventory/transfers/create",
    element: <TransferCreatePage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.CREATE_TRANSFER],
    title: "Create Transfer - GrillPOS",
    showBreadcrumbs: true,
  },
  {
    path: "/inventory/transfers/:id",
    element: <TransferDetailsPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_TRANSFERS],
    title: "Transfer Details - GrillPOS",
    showBreadcrumbs: true,
  },
  {
    path: "/inventory/stock-counts",
    element: <StockCountListPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_STOCK_COUNTS],
    title: "Stock Counts - GrillPOS",
    showInSidebar: true,
    icon: "CheckSquare",
    group: "inventory",
    order: 6,
    showBreadcrumbs: true,
  },
  {
    path: "/inventory/stock-counts/create",
    element: <StockCountCreatePage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.CREATE_STOCK_COUNT],
    title: "Create Stock Count - GrillPOS",
    showBreadcrumbs: true,
  },
  {
    path: "/inventory/stock-counts/:id",
    element: <StockCountDetailsPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_STOCK_COUNTS],
    title: "Stock Count Details - GrillPOS",
    showBreadcrumbs: true,
  },
  {
    path: "/inventory/requisitions",
    element: <RequisitionListPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_REQUISITIONS],
    title: "Requisitions - GrillPOS",
    showInSidebar: true,
    icon: "ListChecks",
    group: "inventory",
    order: 7,
    showBreadcrumbs: true,
  },
  {
    path: "/inventory/requisitions/create",
    element: <RequisitionCreatePage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.CREATE_REQUISITION],
    title: "Create Requisition - GrillPOS",
    showBreadcrumbs: true,
  },
  {
    path: "/inventory/requisitions/:id",
    element: <RequisitionDetailsPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_REQUISITIONS],
    title: "Requisition Details - GrillPOS",
    showBreadcrumbs: true,
  },

  // ==========================================================================
  // PURCHASING ROUTES
  // ==========================================================================
  {
    path: "/purchasing",
    element: <PurchaseOrderListPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_PURCHASING],
    title: "Purchasing - GrillPOS",
    showInSidebar: false,
    icon: "Truck",
    group: "purchasing",
    order: 1,
    showBreadcrumbs: true,
  },
  {
    path: "/purchasing/orders",
    element: <PurchaseOrderListPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_PURCHASING],
    title: "Purchase Orders - GrillPOS",
    showInSidebar: true,
    icon: "FileText",
    group: "purchasing",
    order: 2,
    showBreadcrumbs: true,
  },
  {
    path: "/purchasing/orders/create",
    element: <PurchaseOrderCreatePage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.CREATE_PURCHASE_ORDER],
    title: "Create Purchase Order - GrillPOS",
    showBreadcrumbs: true,
  },
  {
    path: "/purchasing/orders/:id",
    element: <PurchaseOrderDetailsPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_PURCHASING],
    title: "Purchase Order Details - GrillPOS",
    showBreadcrumbs: true,
  },
  {
    path: "/purchasing/orders/:id/edit",
    element: <PurchaseOrderEditPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.MANAGE_PURCHASING],
    title: "Edit Purchase Order - GrillPOS",
    showBreadcrumbs: true,
  },
  {
    path: "/purchasing/goods-receipts",
    element: <GoodsReceiptListPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_GOODS_RECEIPTS],
    title: "Goods Receipts - GrillPOS",
    showInSidebar: true,
    icon: "PackageCheck",
    group: "purchasing",
    order: 3,
    showBreadcrumbs: true,
  },
  {
    path: "/purchasing/goods-receipts/create",
    element: <GoodsReceiptCreatePage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.CREATE_GOODS_RECEIPT],
    title: "Create Goods Receipt - GrillPOS",
    showBreadcrumbs: true,
  },
  {
    path: "/purchasing/goods-receipts/:id",
    element: <GoodsReceiptDetailsPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_GOODS_RECEIPTS],
    title: "Goods Receipt Details - GrillPOS",
    showBreadcrumbs: true,
  },
  {
    path: "/purchasing/supplier-invoices",
    element: <SupplierInvoiceListPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_SUPPLIER_INVOICES],
    title: "Supplier Invoices - GrillPOS",
    showInSidebar: false,
    icon: "Receipt",
    group: "purchasing",
    order: 4,
    showBreadcrumbs: true,
  },
  {
    path: "/purchasing/supplier-invoices/:id",
    element: <SupplierInvoiceDetailsPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_SUPPLIER_INVOICES],
    title: "Supplier Invoice Details - GrillPOS",
    showBreadcrumbs: true,
  },
  {
    path: "/purchasing/returns",
    element: <PurchaseReturnListPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_PURCHASE_RETURNS],
    title: "Purchase Returns - GrillPOS",
    showInSidebar: true,
    icon: "Undo2",
    group: "purchasing",
    order: 5,
    showBreadcrumbs: true,
  },
  {
    path: "/purchasing/returns/create",
    element: <PurchaseReturnCreatePage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.CREATE_PURCHASE_RETURN],
    title: "Create Purchase Return - GrillPOS",
    showBreadcrumbs: true,
  },

  // ==========================================================================
  // MENU ROUTES
  // ==========================================================================
  {
    path: "/menu",
    element: <MenuListPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_MENU],
    title: "Menu - GrillPOS",
    showInSidebar: true,
    icon: "UtensilsCrossed",
    group: "menu",
    order: 1,
    showBreadcrumbs: true,
  },
  {
    path: "/menu/create",
    element: <MenuCreatePage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.MANAGE_MENU],
    title: "Create Menu - GrillPOS",
    showBreadcrumbs: true,
  },
  {
    path: "/menu/:id",
    element: <MenuDetailsPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_MENU],
    title: "Menu Details - GrillPOS",
    showBreadcrumbs: true,
  },
  {
    path: "/menu/:id/edit",
    element: <MenuEditPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.MANAGE_MENU],
    title: "Edit Menu - GrillPOS",
    showBreadcrumbs: true,
  },
  {
    path: "/menu/items",
    element: <MenuItemsPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_MENU],
    title: "Menu Items - GrillPOS",
    showInSidebar: true,
    icon: "Grid2X2",
    group: "menu",
    order: 3,
    showBreadcrumbs: true,
  },
  {
    path: "/menu/recipes",
    element: <RecipeListPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_RECIPES],
    title: "Recipes - GrillPOS",
    showInSidebar: true,
    icon: "FileSpreadsheet",
    group: "menu",
    order: 4,
    showBreadcrumbs: true,
  },
  {
    path: "/menu/recipes/:id",
    element: <RecipeDetailsPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_RECIPES],
    title: "Recipe Details - GrillPOS",
    showBreadcrumbs: true,
  },
  {
    path: "/menu/stations",
    element: <PreparationStationsPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_STATIONS],
    title: "Preparation Stations - GrillPOS",
    showInSidebar: true,
    icon: "Workflow",
    group: "menu",
    order: 5,
    showBreadcrumbs: true,
  },

  // ==========================================================================
  // PRODUCT ROUTES
  // ==========================================================================
  {
    path: "/products",
    element: <ProductListPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_PRODUCTS],
    title: "Products - GrillPOS",
    showInSidebar: true,
    icon: "Box",
    group: "products",
    order: 1,
    showBreadcrumbs: true,
  },
  {
    path: "/products/create",
    element: <ProductCreatePage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.MANAGE_PRODUCTS],
    title: "Create Product - GrillPOS",
    showBreadcrumbs: true,
  },
  {
    path: "/products/:id",
    element: <ProductDetailsPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_PRODUCTS],
    title: "Product Details - GrillPOS",
    showBreadcrumbs: true,
  },
  {
    path: "/products/:id/edit",
    element: <ProductEditPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.MANAGE_PRODUCTS],
    title: "Edit Product - GrillPOS",
    showBreadcrumbs: true,
  },
  {
    path: "/products/prices",
    element: <ProductPricesPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.MANAGE_PRICES],
    title: "Product Prices - GrillPOS",
    showInSidebar: true,
    icon: "DollarSign",
    group: "products",
    order: 3,
    showBreadcrumbs: true,
  },
  {
    path: "/products/categories",
    element: <CategoryListPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_CATEGORIES],
    title: "Categories - GrillPOS",
    showInSidebar: true,
    icon: "Folder",
    group: "products",
    order: 4,
    showBreadcrumbs: true,
  },
  {
    path: "/products/units",
    element: <UnitListPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_UNITS],
    title: "Units - GrillPOS",
    showInSidebar: true,
    icon: "Ruler",
    group: "products",
    order: 5,
    showBreadcrumbs: true,
  },
  {
    path: "/products/unit-conversion",
    element: <UnitConversionPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.MANAGE_UNITS],
    title: "Unit Conversion - GrillPOS",
    showInSidebar: true,
    icon: "Scale",
    group: "products",
    order: 6,
    showBreadcrumbs: true,
  },

  // ==========================================================================
  // SUPPLIER ROUTES
  // ==========================================================================
  {
    path: "/suppliers",
    element: <SupplierListPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_SUPPLIERS],
    title: "Suppliers - GrillPOS",
    showInSidebar: true,
    icon: "Users",
    group: "suppliers",
    order: 1,
    showBreadcrumbs: true,
  },
  {
    path: "/suppliers/create",
    element: <SupplierCreatePage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.MANAGE_SUPPLIERS],
    title: "Create Supplier - GrillPOS",
    showBreadcrumbs: true,
  },
  {
    path: "/suppliers/:id",
    element: <SupplierDetailsPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_SUPPLIERS],
    title: "Supplier Details - GrillPOS",
    showBreadcrumbs: true,
  },
  {
    path: "/suppliers/:id/edit",
    element: <SupplierEditPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.MANAGE_SUPPLIERS],
    title: "Edit Supplier - GrillPOS",
    showBreadcrumbs: true,
  },
  {
    path: "/suppliers/:id/products",
    element: <SupplierProductsPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_SUPPLIERS],
    title: "Supplier Products - GrillPOS",
    showBreadcrumbs: true,
  },

  // ==========================================================================
  // CUSTOMER ROUTES
  // ==========================================================================
  {
    path: "/customers/groups",
    element: <CustomerGroupListPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_CUSTOMER_GROUPS],
    title: "Customer Groups - GrillPOS",
    showInSidebar: true,
    icon: "Users2",
    group: "customers",
    order: 1,
    showBreadcrumbs: true,
  },
  {
    path: "/customers/groups/create",
    element: <CustomerGroupCreatePage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.MANAGE_CUSTOMER_GROUPS],
    title: "Create Customer Group - GrillPOS",
    showBreadcrumbs: true,
  },
  {
    path: "/customers/groups/:id",
    element: <CustomerGroupDetailsPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_CUSTOMER_GROUPS],
    title: "Customer Group Details - GrillPOS",
    showBreadcrumbs: true,
  },
  {
    path: "/customers/groups/:id/edit",
    element: <CustomerGroupEditPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.MANAGE_CUSTOMER_GROUPS],
    title: "Edit Customer Group - GrillPOS",
    showBreadcrumbs: true,
  },

  // ==========================================================================
  // USER & PERMISSION ROUTES
  // ==========================================================================
  {
    path: "/users",
    element: <UserListPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_USERS],
    title: "Users - GrillPOS",
    showInSidebar: true,
    icon: "UserCog",
    group: "admin",
    order: 1,
    showBreadcrumbs: true,
  },
  {
    path: "/roles",
    element: <RoleListPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_ROLES],
    title: "Roles - GrillPOS",
    showInSidebar: false,
    icon: "Shield",
    group: "admin",
    order: 2,
    showBreadcrumbs: true,
  },
  {
    path: "/roles/:id",
    element: <RoleDetailsPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_ROLES],
    title: "Role Details - GrillPOS",
    showBreadcrumbs: true,
  },
  {
    path: "/permissions",
    element: <PermissionListPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_PERMISSIONS],
    title: "Permissions - GrillPOS",
    showInSidebar: false,
    icon: "Key",
    group: "admin",
    order: 3,
    showBreadcrumbs: true,
  },
  {
    path: "/profile/sessions",
    element: <SessionsPage />,
    layout: "dashboard",
    protected: true,
    sharedAuthenticated: true,
    title: "Active Sessions - GrillPOS",
    showBreadcrumbs: true,
  },
  {
    path: "/profile/change-password",
    element: <ChangePasswordPage />,
    layout: "dashboard",
    protected: true,
    sharedAuthenticated: true,
    title: "Change Password - GrillPOS",
    showBreadcrumbs: true,
  },
  {
    path: "/notifications",
    element: <NotificationListPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_NOTIFICATIONS],
    title: "Notifications - GrillPOS",
    showInSidebar: true,
    icon: "Bell",
    group: "communication",
    order: 1,
    showBreadcrumbs: true,
  },
  {
    path: "/notifications/preferences",
    element: <NotificationPreferencesPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_PREFERENCES],
    title: "Notification Preferences - GrillPOS",
    showInSidebar: true,
    icon: "Settings",
    group: "communication",
    order: 2,
    showBreadcrumbs: true,
  },
  {
    path: "/notifications/:id",
    element: <NotificationDetailsPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_NOTIFICATIONS],
    title: "Notification Details - GrillPOS",
    showBreadcrumbs: true,
  },
  {
    path: "/settings",
    element: <GeneralSettingsPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_SETTINGS],
    title: "Settings - GrillPOS",
    showInSidebar: true,
    icon: "Settings",
    group: "settings",
    order: 1,
    showBreadcrumbs: true,
  },
  {
    path: "/settings/business",
    element: <BusinessSettingsPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_SETTINGS],
    title: "Business Settings - GrillPOS",
    showInSidebar: true,
    icon: "Building",
    group: "settings",
    order: 2,
    showBreadcrumbs: true,
  },
  {
    path: "/settings/branch",
    element: <BranchSettingsPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_SETTINGS],
    title: "Branch Settings - GrillPOS",
    showInSidebar: true,
    icon: "Store",
    group: "settings",
    order: 3,
    showBreadcrumbs: true,
  },
  {
    path: "/settings/tax-rates",
    element: <TaxRatesPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_TAX_RATES],
    title: "Tax Rates - GrillPOS",
    showInSidebar: false,
    icon: "FileSpreadsheet",
    group: "settings",
    order: 4,
    showBreadcrumbs: true,
  },
  {
    path: "/settings/number-sequences",
    element: <NumberSequencesPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_NUMBER_SEQUENCES],
    title: "Number Sequences - GrillPOS",
    showInSidebar: true,
    icon: "List",
    group: "settings",
    order: 5,
    showBreadcrumbs: true,
  },

  // ==========================================================================
  // BRANCH ROUTES
  // ==========================================================================
  {
    path: "/branches",
    element: <BranchListPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_BRANCHES],
    title: "Branches - GrillPOS",
    showInSidebar: true,
    icon: "Store",
    group: "admin",
    order: 4,
    showBreadcrumbs: true,
  },
  {
    path: "/branches/create",
    element: <BranchCreatePage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.MANAGE_BRANCHES],
    title: "Create Branch - GrillPOS",
    showBreadcrumbs: true,
  },
  {
    path: "/branches/:id",
    element: <BranchDetailsPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_BRANCHES],
    title: "Branch Details - GrillPOS",
    showBreadcrumbs: true,
  },
  {
    path: "/branches/:id/edit",
    element: <BranchEditPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.MANAGE_BRANCHES],
    title: "Edit Branch - GrillPOS",
    showBreadcrumbs: true,
  },
  {
    path: "/stock-locations",
    element: <StockLocationListPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_STOCK_LOCATIONS],
    title: "Stock Locations - GrillPOS",
    showInSidebar: false,
    icon: "MapPin",
    group: "admin",
    order: 5,
    showBreadcrumbs: true,
  },
  {
    path: "/stock-locations/:id",
    element: <StockLocationDetailsPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_STOCK_LOCATIONS],
    title: "Stock Location Details - GrillPOS",
    showBreadcrumbs: true,
  },

  // ==========================================================================
  // BUSINESS ROUTES
  // ==========================================================================
  {
    path: "/business/profile",
    element: <BusinessProfilePage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_BUSINESS],
    title: "Business Profile - GrillPOS",
    showInSidebar: true,
    icon: "Building",
    group: "admin",
    order: 6,
    showBreadcrumbs: true,
  },
  {
    path: "/business/subscription",
    element: <SubscriptionPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_SUBSCRIPTION],
    title: "Subscription - GrillPOS",
    showInSidebar: true,
    icon: "CreditCard",
    group: "admin",
    order: 7,
    showBreadcrumbs: true,
  },
  {
    path: "/business/plans",
    element: <PlansPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_SUBSCRIPTION],
    title: "Plans - GrillPOS",
    showBreadcrumbs: true,
  },

  // ==========================================================================
  // REPORT ROUTES
  // ==========================================================================
  {
    path: "/reports",
    element: <ReportsPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_REPORTS],
    title: "Reports - GrillPOS",
    showInSidebar: true,
    icon: "BarChart3",
    group: "reports",
    order: 1,
    showBreadcrumbs: true,
  },
  {
    path: "/reports/sales",
    element: <SalesReportPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_SALES_REPORTS],
    title: "Sales Report - GrillPOS",
    showInSidebar: true,
    icon: "TrendingUp",
    group: "reports",
    order: 2,
    showBreadcrumbs: true,
  },
  {
    path: "/reports/stock",
    element: <StockReportPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_STOCK_REPORTS],
    title: "Stock Report - GrillPOS",
    showInSidebar: true,
    icon: "Package",
    group: "reports",
    order: 3,
    showBreadcrumbs: true,
  },
  {
    path: "/reports/profit-and-loss",
    element: <ProfitAndLossPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_ACCOUNTING_REPORTS],
    title: "Income Statement - GrillPOS",
    showInSidebar: true,
    icon: "Activity",
    group: "reports",
    order: 14,
    showBreadcrumbs: true,
  },
  {
    path: "/reports/balance-sheet",
    element: <BalanceSheetPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_ACCOUNTING_REPORTS],
    title: "Balance Sheet - GrillPOS",
    showInSidebar: true,
    icon: "Scale",
    group: "reports",
    order: 15,
    showBreadcrumbs: true,
  },
  {
    path: "/reports/trial-balance",
    element: <TrialBalancePage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_ACCOUNTING_REPORTS],
    title: "Trial Balance - GrillPOS",
    showInSidebar: true,
    icon: "List",
    group: "reports",
    order: 16,
    showBreadcrumbs: true,
  },
  {
    path: "/reports/expenses",
    element: <ExpenseReportPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_EXPENSE_REPORTS],
    title: "Expense Report - GrillPOS",
    showInSidebar: true,
    icon: "Wallet",
    group: "reports",
    order: 7,
    showBreadcrumbs: true,
  },
  {
    path: "/reports/purchases",
    element: <PurchaseReportPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_PURCHASE_REPORTS],
    title: "Purchase Report - GrillPOS",
    showInSidebar: false,
    icon: "ShoppingBag",
    group: "reports",
    order: 8,
    showBreadcrumbs: true,
  },
  {
    path: "/reports/shifts",
    element: <ShiftReportPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_SHIFT_REPORTS],
    title: "Shift Report - GrillPOS",
    showInSidebar: false,
    icon: "Clock",
    group: "reports",
    order: 9,
    showBreadcrumbs: true,
  },
  {
    path: "/reports/gross-profit",
    element: <GrossProfitReportPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_PROFITABILITY_REPORTS],
    title: "Gross Profit Report - GrillPOS",
    showInSidebar: false,
    icon: "DollarSign",
    group: "reports",
    order: 10,
    showBreadcrumbs: true,
  },
  {
    path: "/reports/profitability",
    element: <ProfitabilityReportPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_PROFITABILITY_REPORTS],
    title: "Profitability Report - GrillPOS",
    showInSidebar: false,
    icon: "BarChart3",
    group: "reports",
    order: 11,
    showBreadcrumbs: true,
  },
  {
    path: "/reports/branch-performance",
    element: <BranchPerformanceReportPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_BRANCH_REPORTS],
    title: "Branch Performance - GrillPOS",
    showInSidebar: false,
    icon: "ArrowLeftRight",
    group: "reports",
    order: 12,
    showBreadcrumbs: true,
  },
  {
    path: "/reports/inventory-variance",
    element: <InventoryVarianceReportPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_STOCK_REPORTS],
    title: "Inventory Variance Report - GrillPOS",
    showInSidebar: false,
    icon: "Box",
    group: "reports",
    order: 13,
    showBreadcrumbs: true,
  },
  {
    path: "/reports/recipe-cost",
    element: <RecipeCostReportPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_RECIPE_COSTS],
    title: "Recipe Cost Report - GrillPOS",
    showInSidebar: false,
    icon: "BookOpen",
    group: "reports",
    order: 18,
    showBreadcrumbs: true,
  },
  {
    path: "/reports/wastage",
    element: <WastageReportPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_LOSS_COSTS],
    title: "Wastage Report - GrillPOS",
    showInSidebar: false,
    icon: "AlertTriangle",
    group: "reports",
    order: 19,
    showBreadcrumbs: true,
  },

  // ==========================================================================
  // BUSINESS OPERATIONS — PHASE TWO
  // ==========================================================================
  {
    path: "/shifts",
    element: <ShiftListPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.MANAGE_SHIFTS],
    title: "Shifts - GrillPOS",
    showInSidebar: true,
    icon: "Clock",
    group: "shifts",
    order: 1,
  },
  {
    path: "/shifts/open",
    element: <CurrentShiftPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.OPEN_SHIFT],
    title: "Open Shift - GrillPOS",
    showInSidebar: false,
    icon: "PanelLeftOpen",
    group: "shifts",
    order: 2,
  },
  {
    path: "/shifts/current",
    element: <CurrentShiftPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_SHIFTS],
    title: "Current Shift - GrillPOS",
    showInSidebar: true,
    icon: "Activity",
    group: "shifts",
    order: 3,
  },
  {
    path: "/shifts/:id",
    element: <ShiftListPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_SHIFTS],
    title: "Shift Details - GrillPOS",
  },
  {
    path: "/shifts/:id/cash-movement",
    element: <CurrentShiftPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.RECORD_CASH_MOVEMENT],
    title: "Cash Movement - GrillPOS",
  },
  {
    path: "/shifts/:id/close",
    element: <CloseShiftPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.CLOSE_SHIFT],
    title: "Close Shift - GrillPOS",
  },

  {
    path: "/expenses",
    element: <ExpenseListPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_EXPENSES],
    title: "Expenses - GrillPOS",
    showInSidebar: false,
    icon: "Wallet",
    group: "finance",
    order: 10,
  },
  {
    path: "/expenses/create",
    element: <ExpenseCreatePage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.MANAGE_EXPENSES],
    title: "Record Expense - GrillPOS",
    showInSidebar: false,
    icon: "Receipt",
    group: "finance",
    order: 11,
  },
  {
    path: "/expenses/categories",
    element: <ExpenseCategoriesPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_EXPENSE_CATEGORIES],
    title: "Expense Categories - GrillPOS",
    showInSidebar: false,
    icon: "Folder",
    group: "finance",
    order: 12,
  },
  {
    path: "/expenses/:id",
    element: <ExpenseDetailsPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_EXPENSES],
    title: "Expense Details - GrillPOS",
  },

  {
    path: "/approvals",
    element: <ApprovalInboxPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_APPROVAL_INBOX],
    title: "Approval Inbox - GrillPOS",
    showInSidebar: true,
    icon: "CheckSquare",
    group: "approvals",
    order: 1,
  },
  {
    path: "/approvals/history",
    element: <ApprovalHistoryPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_APPROVALS],
    title: "Approval History - GrillPOS",
    showInSidebar: true,
    icon: "Clock",
    group: "approvals",
    order: 2,
  },
  {
    path: "/approvals/rules",
    element: <ApprovalRulesPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_APPROVAL_RULES],
    title: "Approval Rules - GrillPOS",
    showInSidebar: true,
    icon: "Workflow",
    group: "approvals",
    order: 3,
  },
  {
    path: "/approvals/:id",
    element: <ApprovalRequestDetailsPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_APPROVALS],
    title: "Approval Request - GrillPOS",
  },

  {
    path: "/fulfilment/kitchen",
    element: <KitchenDisplayPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_KITCHEN_DISPLAY],
    title: "Kitchen Display - GrillPOS",
    showInSidebar: true,
    icon: "UtensilsCrossed",
    group: "fulfilment",
    order: 1,
  },
  {
    path: "/fulfilment/bar",
    element: <BarDisplayPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_BAR_DISPLAY],
    title: "Bar Display - GrillPOS",
    showInSidebar: true,
    icon: "GlassWater",
    group: "fulfilment",
    order: 2,
  },
  {
    path: "/fulfilment/tickets",
    element: <TicketHistoryPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_TICKET_HISTORY],
    title: "Ticket History - GrillPOS",
    showInSidebar: true,
    icon: "ClipboardList",
    group: "fulfilment",
    order: 3,
  },

  {
    path: "/beverage-control",
    element: <BeverageDashboardPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_BEVERAGE],
    title: "Beverage Control - GrillPOS",
    showInSidebar: true,
    icon: "GlassWater",
    group: "beverage",
    order: 1,
  },
  {
    path: "/beverage-control/open-bottles",
    element: <OpenBottleListPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_BOTTLE_OPENING],
    title: "Open Bottles - GrillPOS",
    showInSidebar: false,
    icon: "PackageOpen",
    group: "beverage",
    order: 2,
  },
  {
    path: "/beverage-control/open",
    element: <BottleOpeningPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.CREATE_BOTTLE_OPENING],
    title: "Open Bottle - GrillPOS",
    showInSidebar: false,
    icon: "PackageCheck",
    group: "beverage",
    order: 3,
  },
  {
    path: "/beverage-control/pour-sizes",
    element: <PourSizePage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_POUR_SIZES],
    title: "Pour Sizes - GrillPOS",
    showInSidebar: false,
    icon: "Ruler",
    group: "beverage",
    order: 4,
  },
  {
    path: "/beverage-control/consumption",
    element: <BeverageConsumptionPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_CONSUMPTION],
    title: "Beverage Consumption - GrillPOS",
    showInSidebar: true,
    icon: "Activity",
    group: "beverage",
    order: 5,
  },

  {
    path: "/inventory-variance",
    element: <InventoryVarianceListPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_VARIANCE],
    title: "Inventory Variance - GrillPOS",
    showInSidebar: false,
    icon: "BarChart3",
    group: "variance",
    order: 1,
  },
  {
    path: "/inventory-variance/:id",
    element: <InventoryVarianceDetailsPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_VARIANCE],
    title: "Variance Details - GrillPOS",
  },
  {
    path: "/inventory-variance/:id/investigate",
    element: <VarianceInvestigationPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.INVESTIGATE_VARIANCE],
    title: "Variance Investigation - GrillPOS",
  },

  {
    path: "/losses",
    element: <LossRecordListPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_LOSSES],
    title: "Loss Control - GrillPOS",
    showInSidebar: true,
    icon: "AlertTriangle",
    group: "losses",
    order: 1,
  },
  {
    path: "/accounts-payable",
    element: <PayablesDashboardPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_AP],
    title: "Accounts Payable - GrillPOS",
    showInSidebar: false,
    icon: "Wallet",
    group: "finance",
    order: 20,
  },
  {
    path: "/accounts-payable/invoices",
    element: <SupplierInvoiceListPageAP />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_SUPPLIER_INVOICES_AP],
    title: "Payable Invoices - GrillPOS",
    showInSidebar: false,
    icon: "Receipt",
    group: "finance",
    order: 21,
  },
  {
    path: "/accounts-payable/payments",
    element: <SupplierPaymentListPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_SUPPLIER_PAYMENTS],
    title: "Supplier Payments - GrillPOS",
    showInSidebar: false,
    icon: "CreditCard",
    group: "finance",
    order: 22,
  },
  {
    path: "/accounts-payable/payments/create",
    element: <SupplierPaymentCreatePage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.CREATE_SUPPLIER_PAYMENT],
    title: "Create Supplier Payment - GrillPOS",
  },
  {
    path: "/accounts-payable/credit-notes",
    element: <CreditNoteListPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_CREDIT_NOTES],
    title: "Credit Notes - GrillPOS",
    showInSidebar: true,
    icon: "FileText",
    group: "finance",
    order: 23,
  },
  {
    path: "/accounts-payable/ageing",
    element: <PayablesAgeingPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_PAYABLES_AGEING],
    title: "Payables Ageing - GrillPOS",
    showInSidebar: false,
    icon: "Clock",
    group: "finance",
    order: 24,
  },
  {
    path: "/accounts-payable/statements",
    element: <SupplierStatementPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_AP],
    title: "Supplier Statements - GrillPOS",
    showInSidebar: false,
    icon: "FileSpreadsheet",
    group: "finance",
    order: 25,
  },

  {
    path: "/reconciliation",
    element: <ReconciliationListPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_RECONCILIATION],
    title: "Reconciliation - GrillPOS",
    showInSidebar: true,
    icon: "RefreshCw",
    group: "finance",
    order: 30,
  },
  {
    path: "/reconciliation/create",
    element: <ReconciliationCreatePage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.MANAGE_RECONCILIATION],
    title: "Create Reconciliation - GrillPOS",
    showInSidebar: false,
    icon: "CheckSquare",
    group: "finance",
    order: 31,
  },
  {
    path: "/reconciliation/differences",
    element: <PaymentDifferencePage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_RECONCILIATION],
    title: "Payment Differences - GrillPOS",
    showInSidebar: false,
    icon: "AlertTriangle",
    group: "finance",
    order: 32,
  },
  {
    path: "/reconciliation/:id",
    element: <ReconciliationDetailsPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_RECONCILIATION],
    title: "Reconciliation Details - GrillPOS",
  },

  {
    path: "/accounting",
    element: <ChartOfAccountsPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_ACCOUNTING],
    title: "Chart of Accounts - GrillPOS",
    showInSidebar: true,
    icon: "BookOpen",
    group: "finance",
    order: 1,
  },
  {
    path: "/accounting/accounts/:id",
    element: <AccountDetailsPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_CHART_OF_ACCOUNTS],
    title: "Account Details - GrillPOS",
  },
  {
    path: "/accounting/journals",
    element: <JournalEntryListPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_JOURNAL_ENTRIES],
    title: "Journal Entries - GrillPOS",
    showInSidebar: true,
    icon: "FileSpreadsheet",
    group: "finance",
    order: 2,
  },
  {
    path: "/accounting/journals/create",
    element: <JournalEntryCreatePage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.CREATE_JOURNAL_ENTRY],
    title: "Create Journal Entry - GrillPOS",
  },
  {
    path: "/accounting/journals/:id",
    element: <JournalEntryDetailsPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_JOURNAL_ENTRIES],
    title: "Journal Entry Details - GrillPOS",
  },
  {
    path: "/accounting/ledger",
    element: <GeneralLedgerPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_GENERAL_LEDGER],
    title: "General Ledger - GrillPOS",
    showInSidebar: true,
    icon: "BookOpen",
    group: "finance",
    order: 3,
  },
  {
    path: "/accounting/periods",
    element: <AccountingPeriodsPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_ACCOUNTING_PERIODS],
    title: "Accounting Periods - GrillPOS",
    showInSidebar: true,
    icon: "Clock",
    group: "finance",
    order: 4,
  },
  {
    path: "/accounting/posting-groups",
    element: <PostingGroupsPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.MANAGE_ACCOUNTING],
    title: "Posting Groups - GrillPOS",
    showInSidebar: false,
    icon: "Workflow",
    group: "finance",
    order: 5,
  },

  {
    path: "/multi-branch",
    element: <BranchOverviewPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_MULTI_BRANCH],
    title: "Branch Overview - GrillPOS",
    showInSidebar: true,
    icon: "Building2",
    group: "multiBranch",
    order: 1,
  },
  {
    path: "/multi-branch/comparison",
    element: <BranchComparisonPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_MULTI_BRANCH],
    title: "Branch Comparison - GrillPOS",
    showInSidebar: true,
    icon: "BarChart3",
    group: "multiBranch",
    order: 2,
  },
  {
    path: "/multi-branch/products",
    element: <CentralProductsPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.MANAGE_MULTI_BRANCH],
    title: "Central Products - GrillPOS",
    showInSidebar: true,
    icon: "Package",
    group: "multiBranch",
    order: 3,
  },
  {
    path: "/multi-branch/menus",
    element: <CentralMenusPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.MANAGE_MULTI_BRANCH],
    title: "Central Menus - GrillPOS",
    showInSidebar: true,
    icon: "UtensilsCrossed",
    group: "multiBranch",
    order: 4,
  },
  {
    path: "/multi-branch/pricing",
    element: <CentralPricingPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.MANAGE_MULTI_BRANCH],
    title: "Central Pricing - GrillPOS",
    showInSidebar: true,
    icon: "DollarSign",
    group: "multiBranch",
    order: 5,
  },
  {
    path: "/multi-branch/policies",
    element: <BranchPoliciesPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.MANAGE_MULTI_BRANCH],
    title: "Branch Policies - GrillPOS",
    showInSidebar: true,
    icon: "Settings",
    group: "multiBranch",
    order: 6,
  },

  {
    path: "/audit-logs",
    element: <AuditLogListPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_AUDIT_LOGS],
    title: "Audit Logs - GrillPOS",
    showInSidebar: true,
    icon: "Shield",
    group: "governance",
    order: 1,
  },
  {
    path: "/audit-logs/:id",
    element: <AuditLogDetailsPage />,
    layout: "dashboard",
    protected: true,
    permissions: [Permissions.VIEW_AUDIT_DETAILS],
    title: "Audit Log Details - GrillPOS",
  },

  // ==========================================================================
  // ERROR ROUTES - No Layout
  // ==========================================================================
  {
    path: "/404",
    element: <NotFoundPage />,
    layout: "none",
    title: "Page Not Found - GrillPOS",
  },
  {
    path: "/403",
    element: <ForbiddenPage />,
    layout: "none",
    title: "Access Denied - GrillPOS",
  },
  {
    path: "/500",
    element: <ServerErrorPage />,
    layout: "none",
    title: "Server Error - GrillPOS",
  },

  // ==========================================================================
  // CATCH-ALL ROUTE
  // ==========================================================================
  {
    path: "*",
    element: <NotFoundPage />,
    layout: "none",
    title: "Page Not Found - GrillPOS",
  },
];

export const NAVIGATION_GROUPS: Record<
  string,
  { label: string; order: number }
> = {
  main: { label: "Overview", order: 1 },
  pos: { label: "Sales & POS", order: 2 },
  fulfilment: { label: "Kitchen & Bar", order: 3 },
  shifts: { label: "Shifts & Cash", order: 4 },
  products: { label: "Product Catalogue", order: 5 },
  menu: { label: "Menus & Recipes", order: 6 },
  inventory: { label: "Inventory", order: 7 },
  purchasing: { label: "Purchasing", order: 8 },
  suppliers: { label: "Suppliers", order: 9 },
  beverage: { label: "Beverage Control", order: 12 },
  variance: { label: "Inventory Variance", order: 13 },
  losses: { label: "Loss Control", order: 14 },
  customers: { label: "Customers", order: 15 },
  finance: { label: "Finance", order: 16 },
  approvals: { label: "Approvals", order: 17 },
  reports: { label: "Reports", order: 18 },
  multiBranch: { label: "Multi-Branch", order: 22 },
  communication: { label: "Notifications", order: 23 },
  governance: { label: "Governance", order: 24 },
  admin: { label: "Business Administration", order: 25 },
  settings: { label: "Settings", order: 26 },
  platformOverview: { label: "Overview", order: 1 },
  platformBusinesses: { label: "Business Management", order: 2 },
  platformBilling: { label: "Subscriptions & Revenue", order: 3 },
  platformAccess: { label: "Access Control", order: 4 },
  platformGovernance: { label: "Governance & Communication", order: 5 },
  platformConfiguration: { label: "Configuration", order: 6 },
};

const BUSINESS_MODULE_ACCESS: Array<{
  prefix: string;
  group: string;
  feature: string;
}> = [
  { prefix: "/dashboard", group: "main", feature: "dashboard" },
  { prefix: "/pos", group: "pos", feature: "sales_pos" },
  {
    prefix: "/fulfilment",
    group: "fulfilment",
    feature: "kitchen_bar_fulfilment",
  },
  { prefix: "/shifts", group: "shifts", feature: "shifts" },
  { prefix: "/products", group: "products", feature: "products" },
  { prefix: "/menu", group: "menu", feature: "menus_recipes" },
  {
    prefix: "/inventory-variance",
    group: "variance",
    feature: "inventory_variance",
  },
  { prefix: "/inventory", group: "inventory", feature: "inventory" },
  { prefix: "/purchasing", group: "purchasing", feature: "purchasing" },
  { prefix: "/suppliers", group: "suppliers", feature: "suppliers" },
  {
    prefix: "/beverage-control",
    group: "beverage",
    feature: "beverage_control",
  },
  { prefix: "/losses", group: "losses", feature: "loss_control" },
  { prefix: "/customers", group: "customers", feature: "sales_pos" },
  { prefix: "/expenses", group: "finance", feature: "expenses" },
  { prefix: "/approvals", group: "approvals", feature: "approvals" },
  {
    prefix: "/accounts-payable",
    group: "finance",
    feature: "accounts_payable",
  },
  {
    prefix: "/reconciliation",
    group: "finance",
    feature: "cash_reconciliation",
  },
  { prefix: "/accounting", group: "finance", feature: "accounting" },
  { prefix: "/reports", group: "reports", feature: "basic_reporting" },
  { prefix: "/multi-branch", group: "multiBranch", feature: "multi_branch" },
  {
    prefix: "/notifications",
    group: "communication",
    feature: "notifications",
  },
  { prefix: "/audit-logs", group: "governance", feature: "audit_logs" },
  { prefix: "/users", group: "admin", feature: "dashboard" },
  { prefix: "/roles", group: "admin", feature: "dashboard" },
  { prefix: "/permissions", group: "admin", feature: "dashboard" },
  { prefix: "/branches", group: "admin", feature: "dashboard" },
  { prefix: "/stock-locations", group: "admin", feature: "inventory" },
  { prefix: "/business", group: "admin", feature: "dashboard" },
  { prefix: "/settings", group: "settings", feature: "dashboard" },
];

function enrichBusinessRoute(route: AppRoute): AppRoute {
  if (
    !route.protected ||
    route.platformOnly ||
    route.sharedAuthenticated ||
    !route.path ||
    !["dashboard", "pos", "print"].includes(route.layout ?? "")
  )
    return route;

  const routePath = route.path;
  const module = BUSINESS_MODULE_ACCESS.find(
    ({ prefix }) => routePath === prefix || routePath.startsWith(`${prefix}/`),
  );
  if (!module) return route;

  let feature = module.feature;
  if (
    routePath.startsWith("/reports/") &&
    [
      "/reports/profit-and-loss",
      "/reports/balance-sheet",
      "/reports/trial-balance",
    ].includes(routePath)
  )
    feature = "financial_statements";
  else if (
    routePath.startsWith("/reports/") &&
    ![
      "/reports/sales",
      "/reports/stock",
      "/reports/expenses",
      "/reports/purchases",
      "/reports/shifts",
    ].includes(routePath)
  )
    feature = "advanced_reporting";

  return {
    ...route,
    group: route.group ?? module.group,
    planFeatures: route.planFeatures ?? [feature, ...(routePath === "/reports/purchases" ? ["purchasing"] : routePath === "/reports/branch-performance" ? ["multi_branch"] : [])],
    requiresBranch: route.requiresBranch ?? true,
  };
}

export const routes: AppRoute[] = routeDefinitions.map(enrichBusinessRoute);

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

/**
 * Get routes by group for sidebar navigation
 */
export const getRoutesByGroup = (): Record<string, AppRoute[]> => {
  const groups: Record<string, AppRoute[]> = {};

  routes.forEach((route) => {
    if (route.showInSidebar && route.group) {
      if (!groups[route.group]) {
        groups[route.group] = [];
      }
      groups[route.group].push(route);
    }
  });

  // Sort each group by order
  Object.keys(groups).forEach((group) => {
    groups[group].sort((a, b) => (a.order || 0) - (b.order || 0));
  });

  return groups;
};

/**
 * Get route by path
 */
export const getRouteByPath = (path: string): AppRoute | undefined => {
  return routes.find((route) => route.path === path);
};

/**
 * Check if route exists
 */
export const routeExists = (path: string): boolean => {
  return routes.some((route) => route.path === path);
};

/**
 * Get parent routes for breadcrumbs
 */
export const getParentRoutes = (path: string): AppRoute[] => {
  const parts = path.split("/").filter(Boolean);
  const parentRoutes: AppRoute[] = [];

  let currentPath = "";
  for (const part of parts) {
    currentPath += `/${part}`;
    const route = getRouteByPath(currentPath);
    if (route && route.showBreadcrumbs !== false) {
      parentRoutes.push(route);
    }
  }

  return parentRoutes;
};
