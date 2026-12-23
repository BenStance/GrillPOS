import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import type { AuthUser } from '../interfaces/auth-user.interface.js';
@Injectable()
export class BranchAccessGuard implements CanActivate {
  constructor(private db: DataSource) {}
  async canActivate(c: ExecutionContext) {
    const req = c
      .switchToHttp()
      .getRequest<{ user: AuthUser; params: Record<string, string> }>();
    const branchId = req.params.branchId ?? req.user.branchId;
    if (!branchId || !req.user.businessId)
      throw new ForbiddenException('Branch context required');
    const access = await this.db.query(
      `SELECT 1 FROM branches br
       JOIN business_users bu ON bu.id=$3 AND bu.business_id=br.business_id
         AND bu.user_id=$4 AND bu.is_active=true
       WHERE br.id=$1 AND br.business_id=$2 AND br.status='ACTIVE' AND br.deleted_at IS NULL
         AND (
           bu.is_owner=true
           OR EXISTS(
             SELECT 1 FROM user_roles ur JOIN roles r ON r.id=ur.role_id
             WHERE ur.business_user_id=bu.id AND ur.is_active=true AND ur.revoked_at IS NULL
               AND r.business_id=bu.business_id AND r.code='OWNER' AND r.is_active=true
           )
           OR EXISTS(
             SELECT 1 FROM business_user_branches bub
             WHERE bub.business_user_id=bu.id AND bub.branch_id=br.id AND bub.is_active=true
           )
         ) LIMIT 1`,
      [branchId, req.user.businessId, req.user.membershipId, req.user.sub],
    );
    if (!access.length)
      throw new ForbiddenException('Branch access denied');
    return true;
  }
}
