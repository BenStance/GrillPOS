import { api, pathSegment } from "@/lib/api/client";
import type { ApiRequestOptions } from "@/types/api.types";

export type PermissionScope = "PLATFORM" | "BUSINESS" | "BRANCH";
export type Permission = {
  id: string;
  code: string;
  name: string;
  module: string;
  description: string | null;
  scope: PermissionScope;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};
export type Role = {
  id: string;
  businessId: string | null;
  name: string;
  code: string;
  description: string | null;
  isSystemRole: boolean;
  isEditable: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};
export type RoleDetails = Role & { permissions: Permission[] };
export type CreateRoleInput = {
  name: string;
  code: string;
  description?: string;
  permissionIds: string[];
};
export type UpdateRoleInput = { name?: string; description?: string };

export const rolesApi = {
  list: (options?: ApiRequestOptions) => api.get<Role[]>("/roles", options),
  create: (payload: CreateRoleInput, options?: ApiRequestOptions) =>
    api.post<RoleDetails>("/roles", payload, options),
  get: (id: string, options?: ApiRequestOptions) =>
    api.get<RoleDetails>(`/roles/${pathSegment(id)}`, options),
  update: (id: string, payload: UpdateRoleInput, options?: ApiRequestOptions) =>
    api.patch<RoleDetails>(`/roles/${pathSegment(id)}`, payload, options),
  replace: (id: string, payload: CreateRoleInput, options?: ApiRequestOptions) =>
    api.put<RoleDetails>(`/roles/${pathSegment(id)}`, payload, options),
  status: (id: string, isActive: boolean, options?: ApiRequestOptions) =>
    api.patch<Role>(`/roles/${pathSegment(id)}/status`, { isActive }, options),
  getPermissions: (id: string, options?: ApiRequestOptions) =>
    api.get<Permission[]>(`/roles/${pathSegment(id)}/permissions`, options),
  setPermissions: (
    id: string,
    permissionIds: string[],
    options?: ApiRequestOptions,
  ) => api.put<RoleDetails>(
    `/roles/${pathSegment(id)}/permissions`,
    { permissionIds },
    options,
  ),
};
