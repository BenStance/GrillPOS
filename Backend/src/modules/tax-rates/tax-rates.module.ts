import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PermissionsGuard } from '../../common/guards/permissions.guard.js';
import { SubscriptionGuard } from '../../common/guards/subscription.guard.js';
import { TenantGuard } from '../../common/guards/tenant.guard.js';
import { BusinessUser } from '../businesses/entities/business-user.entity.js';
import { Subscription } from '../subscriptions/entities/subscription.entities.js';
import { NumberSequencesModule } from '../number-sequences/number-sequences.module.js';
import { TaxRate } from './entities/tax-rate.entity.js';
import { TaxRatesController } from './tax-rates.controller.js';
import { TaxRatesService } from './tax-rates.service.js';
@Module({
  imports: [TypeOrmModule.forFeature([TaxRate, BusinessUser, Subscription]), NumberSequencesModule],
  controllers: [TaxRatesController],
  providers: [
    TaxRatesService,
    TenantGuard,
    SubscriptionGuard,
    PermissionsGuard,
  ],
  exports: [TaxRatesService, TypeOrmModule],
})
export class TaxRatesModule {}
