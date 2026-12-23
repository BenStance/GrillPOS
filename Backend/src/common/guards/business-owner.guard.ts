import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import type { AuthUser } from '../interfaces/auth-user.interface.js';

@Injectable()
export class BusinessOwnerGuard implements CanActivate {
  constructor(private readonly db: DataSource) {}

  async canActivate(context: ExecutionContext) {
    const user = context
      .switchToHttp()
      .getRequest<{ user: AuthUser }>().user;

    if (!user.businessId || !user.membershipId) {
      throw new ForbiddenException('Business owner context is required');
    }

    // Context claims are a fast path, but older access tokens may predate the
    // isBusinessOwner claim. Confirm ownership against the active membership
    // instead of incorrectly rejecting a legitimate owner until they log in again.
    if (user.isBusinessOwner !== true) {
      const [membership] = await this.db.query(
        `SELECT is_owner
         FROM business_users
         WHERE id=$1 AND user_id=$2 AND business_id=$3 AND is_active=true
         LIMIT 1`,
        [user.membershipId, user.sub, user.businessId],
      );
      if (membership?.is_owner === true) user.isBusinessOwner = true;
    }

    if (user.isBusinessOwner !== true)
      throw new ForbiddenException('The Owner Dashboard is restricted to the business owner');
    return true;
  }
}
