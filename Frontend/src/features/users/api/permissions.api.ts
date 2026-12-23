import { api } from "@/lib/api/client";
import type { ApiRequestOptions } from "@/types/api.types";
import type { Permission } from "./roles.api";

export type PermissionGroup = {
  module: string;
  permissions: Permission[];
};

export const permissionsApi = {
  list: (options?: ApiRequestOptions) =>
    api.get<Permission[]>("/permissions", options),
  grouped: (options?: ApiRequestOptions) =>
    api.get<PermissionGroup[]>("/permissions/grouped", options),
};
