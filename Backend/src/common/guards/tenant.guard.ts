import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BusinessStatus } from '../../modules/businesses/entities/business.entity.js';
import { BusinessUser } from '../../modules/businesses/entities/business-user.entity.js';
import type { AuthUser } from '../interfaces/auth-user.interface.js';
import { PlatformRole } from '../../modules/auth/entities/user.entity.js';
@Injectable()
export class TenantGuard implements CanActivate {
  constructor(
    @InjectRepository(BusinessUser)
    private memberships: Repository<BusinessUser>,
  ) {}
  async canActivate(c: ExecutionContext) {
    const u = c.switchToHttp().getRequest<{ user: AuthUser }>().user;
    if (u.platformRole === PlatformRole.PLATFORM_ADMIN)
      throw new ForbiddenException(
        'Platform administrators cannot enter a business workspace',
      );
    if (!u.businessId || !u.membershipId)
      throw new ForbiddenException('Select a Business context');
    const member = await this.memberships.findOne({
      where: {
        id: u.membershipId,
        userId: u.sub,
        businessId: u.businessId,
        isActive: true,
      },
      relations: { business: true },
    });
    if (!member || member.business.status !== BusinessStatus.APPROVED)
      throw new ForbiddenException('Business access is unavailable');
    return true;
  }
}
