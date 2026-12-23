import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PermissionsGuard } from '../../common/guards/permissions.guard.js';
import { SubscriptionGuard } from '../../common/guards/subscription.guard.js';
import { TenantGuard } from '../../common/guards/tenant.guard.js';
import { Branch } from '../branches/entities/branch.entity.js';
import { BusinessUser } from '../businesses/entities/business-user.entity.js';
import { Subscription } from '../subscriptions/entities/subscription.entities.js';
import { NumberSequence } from './entities/number-sequence.entity.js';
import { NumberSequencesController } from './number-sequences.controller.js';
import { NumberSequencesService } from './number-sequences.service.js';
@Module({
  imports: [
    TypeOrmModule.forFeature([
      NumberSequence,
      Branch,
      BusinessUser,
      Subscription,
    ]),
  ],
  controllers: [NumberSequencesController],
  providers: [
    NumberSequencesService,
    TenantGuard,
    SubscriptionGuard,
    PermissionsGuard,
  ],
  exports: [NumberSequencesService, TypeOrmModule],
})
export class NumberSequencesModule {}
