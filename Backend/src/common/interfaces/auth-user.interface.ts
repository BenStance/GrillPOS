import type { PlatformRole } from '../../modules/auth/entities/user.entity.js';
export interface AuthUser {
  sub: string;
  email: string;
  platformRole: PlatformRole;
  businessId: string | null;
  branchId: string | null;
  membershipId: string | null;
  isBusinessOwner?: boolean;
  tokenType: 'access';
  permissions?: string[];
}
export interface TenantContext {
  userId: string;
  businessId: string;
  branchId: string | null;
  membershipId: string;
  isBusinessOwner: boolean;
}
