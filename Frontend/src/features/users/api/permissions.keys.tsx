// /features/users/api/permissions.keys.ts

/**
 * Centralized TanStack Query keys for Permissions endpoints.
 * Mirrors the `platformKeys` pattern used across the app.
 */
export const permissionsKeys = {
  all: () => ["permissions"] as const,

  /**
   * Flat list of all active BUSINESS/BRANCH permissions.
   * Matches: GET /permissions
   */
  list: () => [...permissionsKeys.all(), "list"] as const,

  /**
   * Permissions grouped by module (for permission matrix UI).
   * Matches: GET /permissions/grouped
   */
  grouped: () => [...permissionsKeys.all(), "grouped"] as const,
} as const;