// /features/subscriptions/api/subscriptions.api.ts
import { api, client, pathSegment } from "@/lib/api/client";
import type { ApiQuery, ApiRequestOptions } from "@/types/api.types";

// ============================================================================
// TYPES
// ============================================================================

export type BillingCycle = "MONTHLY" | "ANNUAL";

export type PublicPlan = {
  id: string;
  name: string;
  code?: string;
  description: string | null;
  monthlyPrice: string | null;
  annualPrice: string | null;
  currency: string;
  features: Record<string, unknown>;
  maximumBranches: number | null;
  maximumUsers: number | null;
  trialDays?: number;
};

export type PlatformPlan = PublicPlan & {
  code: string;
  billingPeriod: BillingCycle;
  price: string;
  trialDays: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export type SubscriptionPlanInput = {
  name: string;
  code: string;
  description?: string;
  billingPeriod: BillingCycle;
  price: string;
  monthlyPrice?: string;
  annualPrice?: string;
  maximumBranches?: number;
  maximumUsers?: number;
  trialDays?: number;
  features?: Record<string, boolean>;
};

export type BankAccount = {
  id: string;
  bankName: string;
  accountName: string;
  accountNumber: string;
  branchName: string | null;
  currency: string;
  instructions: string | null;
  displayOrder: number;
  isActive?: boolean;
};

export type BankAccountInput = {
  bankName: string;
  accountName: string;
  accountNumber: string;
  branchName?: string;
  currency?: string;
  instructions?: string;
  displayOrder?: number;
};

export type PaymentStatus = "PENDING_APPROVAL" | "APPROVED" | "REJECTED";

export type SubscriptionPayment = {
  id: string;
  paymentReference: string;
  businessId: string;
  businessName: string;
  planId: string;
  planName: string;
  planCode: string;
  billingCycle: BillingCycle;
  amount: string;
  currency: string;
  status: PaymentStatus;
  paymentMethod: string | null;
  transactionReference: string | null;
  submittedAt: string;
  reviewedAt: string | null;
  reviewedBy: string | null;
  reviewNotes: string | null;
  rejectionReason: string | null;
  proofAvailable: boolean;
  paymentDate?: string;
  proofOriginalName?: string;
  proofMimeType?: string;
};

export type SubscriptionPaymentList = {
  items: SubscriptionPayment[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
};

export type SubscriptionPaymentDetail = SubscriptionPayment & {
  business: {
    id: string;
    name: string;
    email: string;
    phone: string;
    status: string;
  };
  plan: {
    id: string;
    code: string;
    name: string;
    description: string;
    price: number;
    billingCycles: BillingCycle[];
  };
  submittedBy: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  } | null;
};

export type ApprovePaymentResponse = {
  payment: SubscriptionPayment;
  subscription: {
    id: string;
    businessId: string;
    planId: string;
    status: string;
    startsAt: string;
    endsAt: string;
  };
};

export type RejectPaymentResponse = {
  payment: SubscriptionPayment;
};

export type PlatformTrial = {
  id: string;
  businessId: string;
  businessName: string;
  businessCode: string;
  businessEmail: string | null;
  businessPhone: string | null;
  planId: string;
  planName: string;
  planCode: string;
  billingCycle: BillingCycle;
  trialStartedAt: string;
  trialEndsAt: string;
  gracePeriodEndsAt: string | null;
  daysRemaining: number;
  owner: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
    phone: string | null;
  } | null;
};

export type PlatformTrialList = {
  items: PlatformTrial[];
  meta: { page: number; limit: number; total: number; totalPages: number };
  summary: {
    activeTrials: number;
    expiringWithin3Days: number;
    expiringWithin7Days: number;
    averageDaysRemaining: number;
  };
};

export type GrantTrialPlanInput = {
  planId: string;
  billingCycle: BillingCycle;
  reason: string;
};

// ============================================================================
// API
// ============================================================================

const queryOpts = (
  query?: Record<string, unknown>,
  request?: ApiRequestOptions,
): ApiRequestOptions => ({ ...request, query: query as ApiQuery });

export const subscriptionsApi = {
  publicPlans: (request?: ApiRequestOptions) =>
    api.get<PublicPlan[]>("/subscription-plans/public", request),
  plans: (request?: ApiRequestOptions) =>
    api.get<PublicPlan[]>("/subscription-plans", request),
  platformPlans: (request?: ApiRequestOptions) =>
    api.get<PlatformPlan[]>("/subscription-plans/platform", request),
  createPlan: (payload: SubscriptionPlanInput, request?: ApiRequestOptions) =>
    api.post<PlatformPlan>("/subscription-plans", payload, request),
  updatePlan: (
    id: string,
    payload: SubscriptionPlanInput,
    request?: ApiRequestOptions,
  ) =>
    api.put<PlatformPlan>(
      `/subscription-plans/${pathSegment(id)}`,
      payload,
      request,
    ),
  setPlanStatus: (id: string, isActive: boolean, request?: ApiRequestOptions) =>
    api.patch<PlatformPlan>(
      `/subscription-plans/${pathSegment(id)}/status`,
      { isActive },
      request,
    ),
  current: (request?: ApiRequestOptions) =>
    api.get("/subscriptions/me", request),
  bankAccounts: (request?: ApiRequestOptions) =>
    api.get<BankAccount[]>("/subscriptions/bank-accounts", request),
  latestPayment: (request?: ApiRequestOptions) =>
    api.get("/subscriptions/payment-submissions/me/latest", request),
  submitPaymentProof: (
    data: {
      planId: string;
      billingCycle: BillingCycle;
      paymentReference: string;
      paymentDate: string;
      proof: File;
    },
    request?: ApiRequestOptions,
  ) => {
    const form = new FormData();
    form.append("planId", data.planId);
    form.append("billingCycle", data.billingCycle);
    form.append("paymentReference", data.paymentReference);
    form.append("paymentDate", data.paymentDate);
    form.append("proof", data.proof);
    return api.postForm("/subscriptions/payment-submissions", form, request);
  },
  submitPayment: (
    data: {
      planId: string;
      billingCycle: BillingCycle;
      paymentReference: string;
      paymentDate: string;
      proof: File;
    },
    request?: ApiRequestOptions,
  ) => subscriptionsApi.submitPaymentProof(data, request),
  /**
   * List all subscription payment submissions with filters
   */
  platformPayments: (
    params?: {
      status?: PaymentStatus;
      businessId?: string;
      from?: string;
      to?: string;
      page?: number;
      limit?: number;
      search?: string;
    },
    request?: ApiRequestOptions,
  ) =>
    api.get<SubscriptionPaymentList>(
      "/platform/subscription-payments",
      queryOpts(params, request),
    ),

  /**
   * Get a single payment submission detail
   */
  platformPayment: (id: string, request?: ApiRequestOptions) =>
    api.get<SubscriptionPaymentDetail>(
      `/platform/subscription-payments/${pathSegment(id)}`,
      request,
    ),

  /**
   * Download the payment proof as a blob
   */
  paymentProof: (id: string, request?: ApiRequestOptions) =>
    client.get<Blob>(
      `/platform/subscription-payments/${pathSegment(id)}/proof`,
      { signal: request?.signal, responseType: "blob" },
    ),

  /**
   * Approve a payment submission → activates subscription
   */
  approvePayment: (id: string, request?: ApiRequestOptions) =>
    api.post<ApprovePaymentResponse>(
      `/platform/subscription-payments/${pathSegment(id)}/approve`,
      undefined,
      request,
    ),

  /**
   * Reject a payment submission with a required reason
   */
  rejectPayment: (id: string, reason: string, request?: ApiRequestOptions) =>
    api.post<RejectPaymentResponse>(
      `/platform/subscription-payments/${pathSegment(id)}/reject`,
      { reason },
      request,
    ),

  platformTrials: (
    params?: {
      page?: number;
      limit?: number;
      search?: string;
      planId?: string;
      expiringWithinDays?: number;
    },
    request?: ApiRequestOptions,
  ) =>
    api.get<PlatformTrialList>("/platform/trials", queryOpts(params, request)),
  grantTrialPlan: (
    subscriptionId: string,
    payload: GrantTrialPlanInput,
    request?: ApiRequestOptions,
  ) =>
    api.post(
      `/platform/trials/${pathSegment(subscriptionId)}/grant-plan`,
      payload,
      request,
    ),
  endTrial: (
    subscriptionId: string,
    reason: string,
    request?: ApiRequestOptions,
  ) =>
    api.post(
      `/platform/trials/${pathSegment(subscriptionId)}/end`,
      { reason },
      request,
    ),

  platformBankAccounts: (request?: ApiRequestOptions) =>
    api.get<BankAccount[]>("/platform/bank-accounts", request),
  createBankAccount: (payload: BankAccountInput, request?: ApiRequestOptions) =>
    api.post<BankAccount>("/platform/bank-accounts", payload, request),
  updateBankAccount: (
    id: string,
    payload: BankAccountInput,
    request?: ApiRequestOptions,
  ) =>
    api.put<BankAccount>(
      `/platform/bank-accounts/${pathSegment(id)}`,
      payload,
      request,
    ),
  setBankAccountStatus: (
    id: string,
    isActive: boolean,
    request?: ApiRequestOptions,
  ) =>
    api.patch<BankAccount>(
      `/platform/bank-accounts/${pathSegment(id)}/status`,
      { isActive },
      request,
    ),
};

// ============================================================================
// QUERY KEYS
// ============================================================================

export const subscriptionKeys = {
  all: ["subscriptions"] as const,
  platformPayments: (filters?: Record<string, unknown>) =>
    [...subscriptionKeys.all, "platform-payments", filters] as const,
  platformPayment: (id: string) =>
    [...subscriptionKeys.all, "platform-payment", id] as const,
  paymentProof: (id: string) =>
    [...subscriptionKeys.all, "payment-proof", id] as const,
  platformTrials: (filters?: Record<string, unknown>) =>
    [...subscriptionKeys.all, "platform-trials", filters] as const,
  platformPlans: () => [...subscriptionKeys.all, "platform-plans"] as const,
  platformBankAccounts: () =>
    [...subscriptionKeys.all, "platform-bank-accounts"] as const,
};
