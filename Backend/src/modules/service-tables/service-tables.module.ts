import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PermissionsGuard } from '../../common/guards/permissions.guard.js';
import { SubscriptionGuard } from '../../common/guards/subscription.guard.js';
import { TenantGuard } from '../../common/guards/tenant.guard.js';
import { BusinessUser } from '../businesses/entities/business-user.entity.js';
import { Subscription } from '../subscriptions/entities/subscription.entities.js';
import { NumberSequencesModule } from '../number-sequences/number-sequences.module.js';
import { ServiceTablesController } from './service-tables.controller.js';
import { ServiceTablesService } from './service-tables.service.js';
@Module({
  imports: [TypeOrmModule.forFeature([BusinessUser, Subscription]), NumberSequencesModule],
  controllers: [ServiceTablesController],
  providers: [
    ServiceTablesService,
    TenantGuard,
    SubscriptionGuard,
    PermissionsGuard,
  ],
})
export class ServiceTablesModule {}
