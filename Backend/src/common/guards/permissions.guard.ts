import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  Optional,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { DataSource } from 'typeorm';
import { PERMISSIONS_KEY } from '../decorators/permissions.decorator.js';
import type { AuthUser } from '../interfaces/auth-user.interface.js';
@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    @Optional() private db?: DataSource,
  ) {}
  async canActivate(ctx: ExecutionContext) {
    const required =
      this.reflector.getAllAndOverride<string[]>(PERMISSIONS_KEY, [
        ctx.getHandler(),
        ctx.getClass(),
      ]) ?? [];
    if (!required.length) return true;
    const req = ctx.switchToHttp().getRequest<{ user?: AuthUser }>();
    const user = req.user;
    if (!user) throw new ForbiddenException('Insufficient permissions');
    if (!user.businessId || !user.membershipId)
      throw new ForbiddenException('Business context required');
    if (!user.permissions) {
      if (!this.db)
        throw new ForbiddenException('Permission resolution unavailable');
      const rows = await this.db.query(
        `SELECT DISTINCT p.code FROM user_roles ur JOIN roles r ON r.id=ur.role_id AND r.business_id=$2 AND r.is_active=true JOIN role_permissions rp ON rp.role_id=r.id JOIN permissions p ON p.id=rp.permission_id AND p.is_active=true WHERE ur.business_user_id=$1 AND ur.is_active=true AND ur.revoked_at IS NULL AND (ur.branch_id IS NULL OR ur.branch_id=$3)`,
        [user.membershipId, user.businessId, user.branchId],
      );
      user.permissions = rows.map((r: { code: string }) => r.code);
    }
    if (!required.every((p) => user.permissions!.includes(p)))
      throw new ForbiddenException('Insufficient permissions');
    return true;
  }
}
