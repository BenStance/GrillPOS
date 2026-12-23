export type AccountClass =
  "ASSET" | "LIABILITY" | "EQUITY" | "REVENUE" | "COST_OF_SALES" | "EXPENSE";
export type NormalBalance = "DEBIT" | "CREDIT";
export type Account = {
  id: string;
  business_id: string;
  account_number: string;
  name: string;
  description: string | null;
  account_class: AccountClass;
  account_type: string;
  parent_account_id: string | null;
  normal_balance: NormalBalance;
  allow_direct_posting: boolean;
  is_control_account: boolean;
  is_heading: boolean;
  statement_section: string | null;
  display_order: number;
  current_balance?: string | number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};
export type AccountPayload = {
  accountNumber: string;
  name: string;
  description?: string;
  accountClass: AccountClass;
  accountType: string;
  parentAccountId?: string;
  normalBalance: NormalBalance;
  isHeading?: boolean;
  isControlAccount?: boolean;
  statementSection?: string;
};
export type FiscalYear = {
  id: string;
  name: string;
  start_date: string;
  end_date: string;
  status: "OPEN" | "CLOSED";
};
export type AccountingPeriod = {
  id: string;
  fiscal_year_id: string;
  fiscal_year_name: string;
  name: string;
  start_date: string;
  end_date: string;
  status: "OPEN" | "SOFT_CLOSED" | "CLOSED";
};
export type FinancialTransaction = {
  id: string;
  transaction_number: string;
  source_module: string;
  source_document_type: string;
  source_document_number: string | null;
  posting_date: string;
  document_date: string;
  description: string;
  total_debit: string | number;
  total_credit: string | number;
  status: "POSTED" | "REVERSED";
  created_at: string;
  entries?: LedgerEntry[];
};
export type LedgerEntry = {
  id: string;
  account_id: string;
  account_number?: string;
  account_name?: string;
  account_class?: AccountClass;
  posting_date: string;
  document_date: string;
  document_number: string | null;
  description: string;
  debit_amount: string | number;
  credit_amount: string | number;
  source_module: string;
  transaction_number?: string;
  transaction_status?: string;
};
export type LedgerEntryPage = { items: LedgerEntry[]; pagination: { page: number; limit: number; total: number; totalPages: number } };
export type TrialBalanceLine = {
  id: string;
  account_number: string;
  name: string;
  account_class: AccountClass;
  normal_balance: NormalBalance;
  debit: string | number;
  credit: string | number;
};
export type FinancialStatementLine = {
  id: string;
  account_number: string;
  name: string;
  account_class: AccountClass;
  statement_section: string | null;
  normal_balance: NormalBalance;
  balance: string | number;
};
export type IncomeStatement = {
  dateFrom: string;
  dateTo: string;
  generatedAt: string;
  currency: "TZS";
  lines: FinancialStatementLine[];
  totals: {
    revenue: number;
    costOfSales: number;
    grossProfit: number;
    expenses: number;
    netProfit: number;
  };
};
export type BalanceSheet = {
  asOf: string;
  generatedAt: string;
  currency: "TZS";
  lines: FinancialStatementLine[];
  totals: {
    assets: number;
    liabilities: number;
    equity: number;
    currentResult: number;
    totalEquityAndLiabilities: number;
    difference: number;
    isBalanced: boolean;
  };
};
export type JournalPayload = {
  sourceModule: string;
  sourceDocumentType?: string;
  sourceDocumentId?: string;
  sourceDocumentNumber?: string;
  documentDate?: string;
  postingDate: string;
  description?: string;
  idempotencyKey?: string;
  lines: Array<{
    accountId: string;
    debit: number;
    credit: number;
    description?: string;
  }>;
};
