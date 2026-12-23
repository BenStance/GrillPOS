import { api, pathSegment } from "@/lib/api/client";
import type { ApiQuery, ApiRequestOptions } from "@/types/api.types";

export type UserStatusFilter = "ACTIVE" | "INACTIVE";
export type UserRoleAssignment = {
  roleId: string;
  branchId?: string | null;
  code?: string;
  name?: string;
  id?: string;
};
export type UserBranchAssignment = {
  branchId: string;
  name?: string;
  code?: string;
  isDefault: boolean;
  isActive: boolean;
};
export type BusinessUser = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  membershipId: string;
  isOwner: boolean;
  isActive: boolean;
  emailVerifiedAt: string | null;
  lastLoginAt: string | null;
  createdAt?: string;
  joinedAt: string;
  defaultBranchId: string | null;
  roles: UserRoleAssignment[];
  branches?: UserBranchAssignment[];
};
export type BusinessUserList = {
  items: BusinessUser[];
  meta: { page: number; limit: number; total: number; totalPages: number };
};
export type UserListFilters = {
  page?: number;
  limit?: number;
  search?: string;
  status?: UserStatusFilter;
};
export type InviteUserInput = {
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
};
export type UpdateUserInput = {
  firstName: string;
  lastName: string;
  phone?: string | null;
};

const queryOptions = (
  query?: UserListFilters,
  options?: ApiRequestOptions,
): ApiRequestOptions => ({ ...options, query: query as ApiQuery });

export const usersApi = {
  list: (query?: UserListFilters, options?: ApiRequestOptions) =>
    api.get<BusinessUserList>("/users", queryOptions(query, options)),
  create: (payload: InviteUserInput, options?: ApiRequestOptions) =>
    api.post<BusinessUser>("/users", payload, options),
  get: (id: string, options?: ApiRequestOptions) =>
    api.get<BusinessUser>(`/users/${pathSegment(id)}`, options),
  update: (id: string, payload: UpdateUserInput, options?: ApiRequestOptions) =>
    api.put<BusinessUser>(`/users/${pathSegment(id)}`, payload, options),
  status: (id: string, isActive: boolean, options?: ApiRequestOptions) =>
    api.patch<BusinessUser>(
      `/users/${pathSegment(id)}/status`,
      { isActive },
      options,
    ),
  branches: (
    id: string,
    payload: { branchIds: string[]; defaultBranchId: string },
    options?: ApiRequestOptions,
  ) => api.put<BusinessUser>(`/users/${pathSegment(id)}/branches`, payload, options),
  getBranches: (id: string, options?: ApiRequestOptions) =>
    api.get<UserBranchAssignment[]>(
      `/users/${pathSegment(id)}/branches`,
      options,
    ),
  roles: (
    id: string,
    payload: { assignments: Array<{ roleId: string; branchId?: string | null }> },
    options?: ApiRequestOptions,
  ) => api.put<BusinessUser>(`/users/${pathSegment(id)}/roles`, payload, options),
  getRoles: (id: string, options?: ApiRequestOptions) =>
    api.get<UserRoleAssignment[]>(`/users/${pathSegment(id)}/roles`, options),
  resendActivation: (id: string, options?: ApiRequestOptions) =>
    api.post<{ success: boolean }>(
      `/users/${pathSegment(id)}/resend-activation`,
      undefined,
      options,
    ),
};
