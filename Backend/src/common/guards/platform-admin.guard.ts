import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { DataSource } from 'typeorm';
import { PlatformRole } from '../../modules/auth/entities/user.entity.js';
import { PERMISSIONS_KEY } from '../decorators/permissions.decorator.js';
@Injectable()
export class PlatformAdminGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly db: DataSource,
  ) {}

  async canActivate(c: ExecutionContext) {
    if (
      c.switchToHttp().getRequest().user?.platformRole !==
      PlatformRole.PLATFORM_ADMIN
    )
      throw new ForbiddenException('Platform administrator access required');

    const required =
      this.reflector.getAllAndOverride<string[]>(PERMISSIONS_KEY, [
        c.getHandler(),
        c.getClass(),
      ]) ?? [];
    if (!required.length) return true;
    const rows = await this.db.query(
      `SELECT DISTINCT p.code
       FROM roles r
       JOIN role_permissions rp ON rp.role_id=r.id
       JOIN permissions p ON p.id=rp.permission_id AND p.is_active=true
       WHERE r.business_id IS NULL AND r.code='PLATFORM_ADMIN' AND r.is_active=true`,
    );
    const granted = new Set(rows.map((row: { code: string }) => row.code));
    if (!required.every((permission) => granted.has(permission)))
      throw new ForbiddenException('Insufficient platform permissions');
    return true;
  }
}
