import { api, pathSegment } from "@/lib/api/client";
import type { ApiRequestOptions } from "@/types/api.types";
import type {
  Account,
  AccountingPeriod,
  AccountPayload,
  BalanceSheet,
  FinancialTransaction,
  FiscalYear,
  IncomeStatement,
  JournalPayload,
  LedgerEntry,
  LedgerEntryPage,
  TrialBalanceLine,
} from "../accounting.types";

const queryOptions = (
  options: ApiRequestOptions | undefined,
  query: Record<string, string | undefined>,
): ApiRequestOptions => ({ ...options, query });

export const accountingApi = {
  listAccounts: (options?: ApiRequestOptions) =>
    api.get<Account[]>("/accounting/accounts", options),
  createAccount: (payload: AccountPayload, options?: ApiRequestOptions) =>
    api.post<Account>("/accounting/accounts", payload, options),
  getAccount: (id: string, options?: ApiRequestOptions) =>
    api.get<Account>(`/accounting/accounts/${pathSegment(id)}`, options),
  updateAccount: (
    id: string,
    payload: Pick<AccountPayload, "name" | "description" | "statementSection">,
    options?: ApiRequestOptions,
  ) =>
    api.put<Account>(
      `/accounting/accounts/${pathSegment(id)}`,
      payload,
      options,
    ),
  setAccountStatus: (
    id: string,
    isActive: boolean,
    options?: ApiRequestOptions,
  ) =>
    api.patch(
      `/accounting/accounts/${pathSegment(id)}/status`,
      { isActive },
      options,
    ),
  listFiscalYears: (options?: ApiRequestOptions) =>
    api.get<FiscalYear[]>("/accounting/fiscal-years", options),
  createFiscalYear: (
    payload: { name: string; startDate: string; endDate: string },
    options?: ApiRequestOptions,
  ) => api.post<FiscalYear>("/accounting/fiscal-years", payload, options),
  listPeriods: (options?: ApiRequestOptions) =>
    api.get<AccountingPeriod[]>("/accounting/periods", options),
  createPeriod: (
    payload: {
      fiscalYearId: string;
      name: string;
      startDate: string;
      endDate: string;
    },
    options?: ApiRequestOptions,
  ) => api.post<AccountingPeriod>("/accounting/periods", payload, options),
  setPeriodStatus: (
    id: string,
    payload: { status: AccountingPeriod["status"]; reason?: string },
    options?: ApiRequestOptions,
  ) =>
    api.post(`/accounting/periods/${pathSegment(id)}/status`, payload, options),
  listTransactions: (options?: ApiRequestOptions) =>
    api.get<FinancialTransaction[]>("/accounting/transactions", options),
  postTransaction: (payload: JournalPayload, options?: ApiRequestOptions) =>
    api.post<FinancialTransaction>("/accounting/transactions", payload, {
      ...options,
      idempotencyKey: options?.idempotencyKey ?? payload.idempotencyKey,
    }),
  getTransaction: (id: string, options?: ApiRequestOptions) =>
    api.get<FinancialTransaction>(
      `/accounting/transactions/${pathSegment(id)}`,
      options,
    ),
  reverseTransaction: (
    id: string,
    payload: { reason: string },
    options?: ApiRequestOptions,
  ) =>
    api.post(
      `/accounting/transactions/${pathSegment(id)}/reverse`,
      payload,
      options,
    ),
  getAccountLedger: (id: string, options?: ApiRequestOptions) =>
    api.get<LedgerEntry[]>(
      `/accounting/accounts/${pathSegment(id)}/ledger`,
      options,
    ),
  ledger: (
    id: string,
    filters: { dateFrom?: string; dateTo?: string } = {},
    options?: ApiRequestOptions,
  ) =>
    api.get<LedgerEntry[]>(
      `/accounting/accounts/${pathSegment(id)}/ledger`,
      queryOptions(options, filters),
    ),
  listLedgerEntries: (filters: { accountId?: string; dateFrom?: string; dateTo?: string; page?: number; limit?: number } = {}, options?: ApiRequestOptions) =>
    api.get<LedgerEntryPage>("/accounting/ledger-entries", { ...options, query: filters }),
  getTrialBalance: (
    filters: { dateFrom?: string; dateTo?: string } = {},
    options?: ApiRequestOptions,
  ) =>
    api.get<TrialBalanceLine[]>(
      "/accounting/trial-balance",
      queryOptions(options, filters),
    ),
  getIncomeStatement: (
    filters: { dateFrom?: string; dateTo?: string } = {},
    options?: ApiRequestOptions,
  ) =>
    api.get<IncomeStatement>(
      "/accounting/income-statement",
      queryOptions(options, filters),
    ),
  getBalanceSheet: (
    filters: { asOf?: string } = {},
    options?: ApiRequestOptions,
  ) =>
    api.get<BalanceSheet>(
      "/accounting/balance-sheet",
      queryOptions(options, filters),
    ),
};
