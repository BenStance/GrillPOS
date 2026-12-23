import { api, pathSegment } from "@/lib/api/client";
import type { ApiRequestOptions } from "@/types/api.types";

export const multiBranchApi = {
  listGroups: (options?: ApiRequestOptions) =>
    api.get("/multi-branch/groups", options),
  createGroup: (payload: unknown, options?: ApiRequestOptions) =>
    api.post("/multi-branch/groups", payload, options),
  addBranchToGroup: (
    id: string,
    branchId: string,
    options?: ApiRequestOptions,
  ) =>
    api.post(
      `/multi-branch/groups/${pathSegment(id)}/branches/${pathSegment(branchId)}`,
      undefined,
      options,
    ),
  getBranchPolicies: (branchId: string, options?: ApiRequestOptions) =>
    api.get(
      `/multi-branch/branches/${pathSegment(branchId)}/policies`,
      options,
    ),
  setBranchPolicies: (
    branchId: string,
    payload: unknown,
    options?: ApiRequestOptions,
  ) =>
    api.put(
      `/multi-branch/branches/${pathSegment(branchId)}/policies`,
      payload,
      options,
    ),
};
