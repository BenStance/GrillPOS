import { api } from "@/lib/api/client";
import { tokenManager } from "@/lib/api/token-manager";
import type { ApiRequestOptions } from "@/types/api.types";

export type LoginInput = { email: string; password: string };
export type MfaVerifyInput = { challengeToken: string; otp: string };
export type SelectContextInput = { businessId: string; branchId?: string };
export type ChangePasswordInput = {
  currentPassword: string;
  newPassword: string;
};
export type ResetPasswordInput = { token: string; newPassword: string };
export type ActivateAccountInput = { token: string; password: string };
export type AuthMembership = {
  membershipId?: string;
  id?: string;
  businessId: string;
  businessName: string;
  isOwner: boolean;
  defaultBranchId?: string | null;
};
export type AuthUser = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  platformRole?: string | null;
};
export type AuthBranch = {
  id: string;
  code: string;
  name: string;
  isDefault: boolean;
};
export type AuthSubscription = {
  id: string;
  status: string;
  businessId: string;
  planId: string;
  expiresAt?: string | null;
  trialEndsAt?: string | null;
  plan?: {
    id: string;
    code: string;
    name: string;
    features: Record<string, unknown>;
    maximumBranches?: number | null;
  } | null;
};
export type AuthSession = {
  accessToken: string;
  refreshToken: string;
  accessTokenExpiresIn: number;
  user: AuthUser;
  memberships: AuthMembership[];
};
export type MfaChallenge = {
  requiresMfa: true;
  challengeToken: string;
  expiresIn: number;
  maskedDestination: string;
};
export type TokenPair = {
  accessToken: string;
  refreshToken?: string;
  accessTokenExpiresIn: number;
};
export type AuthProfile = {
  user: AuthUser;
  memberships: AuthMembership[];
  roles: Array<{ id: string; code: string; name: string }>;
  permissions: string[];
  branches: AuthBranch[];
  currentBranchId: string | null;
  subscription: AuthSubscription | null;
};

export const authApi = {
  login: (payload: LoginInput, options?: ApiRequestOptions) =>
    api.post<AuthSession>("/auth/login", payload, options),
  mfaVerify: (payload: MfaVerifyInput, options?: ApiRequestOptions) =>
    api.post<AuthSession>("/auth/mfa/verify", payload, options),
  mfaResend: (
    payload: { challengeToken: string },
    options?: ApiRequestOptions,
  ) => api.post<MfaChallenge>("/auth/mfa/resend", payload, options),
  refresh: (payload: { refreshToken: string }, options?: ApiRequestOptions) =>
    api.post<TokenPair>("/auth/refresh", payload, options),
  profile: (options?: ApiRequestOptions) =>
    api.get<AuthProfile>("/auth/profile", options),
  me: (options?: ApiRequestOptions) =>
    api.get<AuthProfile>("/auth/me", options),
  selectContext: (payload: SelectContextInput, options?: ApiRequestOptions) =>
    api.post<TokenPair>("/auth/select-context", payload, options),
  changePassword: (payload: ChangePasswordInput, options?: ApiRequestOptions) =>
    api.post("/auth/change-password", payload, options),
  forgotPassword: (payload: { email: string }, options?: ApiRequestOptions) =>
    api.post("/auth/forgot-password", payload, options),
  resetPassword: (payload: ResetPasswordInput, options?: ApiRequestOptions) =>
    api.post("/auth/reset-password", payload, options),
  activate: (payload: ActivateAccountInput, options?: ApiRequestOptions) =>
    api.post("/auth/activate-account", payload, options),
  logout: async (
    refreshToken = tokenManager.getRefreshToken() ?? "",
    options?: ApiRequestOptions,
  ) => {
    try {
      return await api.post("/auth/logout", { refreshToken }, options);
    } finally {
      tokenManager.clear();
    }
  },
  logoutAll: async (options?: ApiRequestOptions) => {
    try {
      return await api.post("/auth/logout-all", undefined, options);
    } finally {
      tokenManager.clear();
    }
  },
};
