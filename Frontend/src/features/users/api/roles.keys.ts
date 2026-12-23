// /features/users/api/roles.keys.ts

/**
 * Centralized TanStack Query keys for Roles endpoints.
 * Mirrors the `platformKeys` pattern used across the app.
 */
export const rolesKeys = {
  all: () => ["roles"] as const,

  /**
   * List all roles for the current business.
   * Matches: GET /roles
   */
  list: () => [...rolesKeys.all(), "list"] as const,

  /**
   * Single role detail (includes permissions).
   * Matches: GET /roles/:roleId
   */
  detail: (id: string) => [...rolesKeys.all(), "detail", id] as const,

  /**
   * Permissions attached to a role.
   * Matches: GET /roles/:roleId/permissions
   */
  permissions: (id: string) =>
    [...rolesKeys.detail(id), "permissions"] as const,
} as const;