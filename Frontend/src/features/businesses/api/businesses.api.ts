import { api, pathSegment } from "@/lib/api/client";
import type { ApiRequestOptions } from "@/types/api.types";

export type BusinessStatus = 'PENDING_APPROVAL' | 'APPROVED' | 'REJECTED' | 'SUSPENDED';
export type PlatformBusiness = {
  id: string;
  name: string;
  code: string;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  country?: string | null;
  region?: string | null;
  registrationNumber?: string | null;
  tin?: string | null;
  tinNumber?: string | null;
  status: BusinessStatus;
  createdAt: string;
  owner?: { firstName: string; lastName: string; email: string; phone?: string | null } | null;
  subscription?: { id?: string | null; planId?: string | null; planName?: string | null; planCode?: string | null; status?: string | null; billingCycle?: 'MONTHLY' | 'ANNUAL' | null; isTrial?: boolean; startsAt?: string | null; expiresAt?: string | null; trialStartedAt?: string | null; trialEndsAt?: string | null; monthlyPrice?: string | number | null; annualPrice?: string | number | null; trialDays?: number | null } | null;
  subscription_id?: string | null; subscription_status?: string | null; billing_cycle?: 'MONTHLY' | 'ANNUAL' | null; is_trial?: boolean; starts_at?: string | null; expires_at?: string | null; trial_started_at?: string | null; trial_ends_at?: string | null; plan_id?: string | null; plan_name?: string | null; plan_code?: string | null; monthly_price?: string | number | null; annual_price?: string | number | null; trial_days?: number | null;
};
export type PlatformBusinessList = { items: PlatformBusiness[]; meta: { page: number; limit: number; total: number; totalPages: number } };
export type PlatformBusinessFilters = { page?: number; limit?: number; status?: BusinessStatus; search?: string };
export type PlatformBusinessUpdate = {
  name?: string;
  legalName?: string | null;
  registrationNumber?: string | null;
  tin?: string | null;
  vrn?: string | null;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  city?: string | null;
  region?: string | null;
  currencyCode?: string;
  timezone?: string;
};

export type BusinessRegistration = {
  business: {
    name: string;
    code: string;
    currencyCode?: string;
    timezone?: string;
  };
  owner: { firstName: string; lastName: string; email: string; phone?: string };
  branch: { code: string; name: string; address?: string };
  subscription: { planId: string; startTrial: boolean };
  createDefaultLocations?: boolean;
};

export type PublicBusinessRegistration = {
  business: { name: string; registrationNumber?: string; tinNumber?: string; phone: string; email: string; address: string; country: string };
  owner: { firstName: string; lastName: string; email: string; phone: string; password: string };
  subscription: { planId: string; billingCycle: 'MONTHLY' | 'ANNUAL' };
};
export type BusinessAccessStatus = {
  businessStatus: 'PENDING_APPROVAL' | 'APPROVED' | 'REJECTED' | 'SUSPENDED';
  subscriptionStatus: string | null;
  accessAllowed: boolean;
  trialEndsAt: string | null;
  daysRemaining: number | null;
  requiredAction: 'AWAIT_BUSINESS_APPROVAL' | 'BUSINESS_REJECTED' | 'SELECT_SUBSCRIPTION' | 'AWAIT_PAYMENT_APPROVAL' | 'PAYMENT_REJECTED' | 'CONTACT_PLATFORM_ADMIN' | null;
  rejectionReason: string | null;
  plan: { id: string; name: string; billingCycle: 'MONTHLY' | 'ANNUAL' } | null;
  createdAt: string;
};

export const businessesApi = {
  register: (payload: BusinessRegistration, options?: ApiRequestOptions) =>
    api.post("/businesses/register", payload, options),
  publicRegister: (payload: PublicBusinessRegistration, options?: ApiRequestOptions) =>
    api.post<{ businessId: string; businessStatus: string; subscriptionStatus: string; message: string }>("/businesses/register", payload, options),
  accessStatus: (options?: ApiRequestOptions) =>
    api.get<BusinessAccessStatus>("/businesses/me/access-status", options),
  platformBusinesses: (filters?: PlatformBusinessFilters, options?: ApiRequestOptions) =>
    api.get<PlatformBusinessList>("/platform/businesses", { ...options, query: { ...filters } }),
  platformBusiness: (id: string, options?: ApiRequestOptions) => api.get<PlatformBusiness>(`/platform/businesses/${pathSegment(id)}`, options),
  updatePlatformBusiness: (id: string, payload: PlatformBusinessUpdate, options?: ApiRequestOptions) => api.put<PlatformBusiness>(`/platform/businesses/${pathSegment(id)}`, payload, options),
  removePlatformBusiness: (id: string, options?: ApiRequestOptions) => api.delete<{ id: string; removed: boolean }>(`/platform/businesses/${pathSegment(id)}`, options),
  approveBusiness: (id: string, options?: ApiRequestOptions) => api.post(`/platform/businesses/${pathSegment(id)}/approve`, undefined, options),
  rejectBusiness: (id: string, reason: string, options?: ApiRequestOptions) => api.post(`/platform/businesses/${pathSegment(id)}/reject`, { reason }, options),
  onboard: (payload: BusinessRegistration, options?: ApiRequestOptions) =>
    api.post("/businesses/onboard", payload, options),
  list: (options?: ApiRequestOptions) => api.get("/businesses", options),
  current: (options?: ApiRequestOptions) =>
    api.get("/businesses/current", options),
  getById: (id: string, options?: ApiRequestOptions) =>
    api.get(`/businesses/${pathSegment(id)}`, options),
  update: (id: string, payload: unknown, options?: ApiRequestOptions) =>
    api.put(`/businesses/${pathSegment(id)}`, payload, options),
  setStatus: (id: string, payload: unknown, options?: ApiRequestOptions) =>
    api.patch(`/businesses/${pathSegment(id)}/status`, payload, options),
  approve: (
    id: string,
    status: "APPROVED" | "SUSPENDED",
    options?: ApiRequestOptions,
  ) => api.patch(`/businesses/${pathSegment(id)}/status`, { status }, options),
  listMembers: (id: string, options?: ApiRequestOptions) =>
    api.get(`/businesses/${pathSegment(id)}/users`, options),
  inviteMember: (id: string, payload: unknown, options?: ApiRequestOptions) =>
    api.post(`/businesses/${pathSegment(id)}/users`, payload, options),
  setMemberStatus: (
    id: string,
    userId: string,
    payload: unknown,
    options?: ApiRequestOptions,
  ) =>
    api.patch(
      `/businesses/${pathSegment(id)}/users/${pathSegment(userId)}/status`,
      payload,
      options,
    ),
  resendActivation: (id: string, userId: string, options?: ApiRequestOptions) =>
    api.post(
      `/businesses/${pathSegment(id)}/users/${pathSegment(userId)}/resend-activation`,
      undefined,
      options,
    ),
  createPlan: (payload: unknown, options?: ApiRequestOptions) =>
    api.post("/subscription-plans", payload, options),
  listPlans: (options?: ApiRequestOptions) =>
    api.get("/subscription-plans", options),
  getPlan: (id: string, options?: ApiRequestOptions) =>
    api.get(`/subscription-plans/${pathSegment(id)}`, options),
  updatePlan: (id: string, payload: unknown, options?: ApiRequestOptions) =>
    api.put(`/subscription-plans/${pathSegment(id)}`, payload, options),
  setPlanStatus: (id: string, payload: unknown, options?: ApiRequestOptions) =>
    api.patch(
      `/subscription-plans/${pathSegment(id)}/status`,
      payload,
      options,
    ),
  currentSubscription: (options?: ApiRequestOptions) =>
    api.get("/subscriptions/current", options),
  subscriptionHistory: (businessId: string, options?: ApiRequestOptions) =>
    api.get(`/businesses/${pathSegment(businessId)}/subscriptions`, options),
  createSubscription: (
    businessId: string,
    payload: unknown,
    options?: ApiRequestOptions,
  ) =>
    api.post(
      `/businesses/${pathSegment(businessId)}/subscriptions`,
      payload,
      options,
    ),
  updateSubscription: (
    id: string,
    payload: unknown,
    options?: ApiRequestOptions,
  ) => api.put(`/subscriptions/${pathSegment(id)}`, payload, options),
  renewSubscription: (
    id: string,
    payload: unknown,
    options?: ApiRequestOptions,
  ) => api.post(`/subscriptions/${pathSegment(id)}/renew`, payload, options),
  cancelSubscription: (
    id: string,
    payload: unknown,
    options?: ApiRequestOptions,
  ) => api.post(`/subscriptions/${pathSegment(id)}/cancel`, payload, options),
  recordSubscriptionPayment: (
    id: string,
    payload: unknown,
    options?: ApiRequestOptions,
  ) => api.post(`/subscriptions/${pathSegment(id)}/payments`, payload, options),
  listSubscriptionPayments: (id: string, options?: ApiRequestOptions) =>
    api.get(`/subscriptions/${pathSegment(id)}/payments`, options),
};
