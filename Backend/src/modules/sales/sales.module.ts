import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PermissionsGuard } from '../../common/guards/permissions.guard.js';
import { SubscriptionGuard } from '../../common/guards/subscription.guard.js';
import { TenantGuard } from '../../common/guards/tenant.guard.js';
import { BusinessUser } from '../businesses/entities/business-user.entity.js';
import { Subscription } from '../subscriptions/entities/subscription.entities.js';
import { ReceiptsController } from './receipts.controller.js';
import { SalesController } from './sales.controller.js';
import { SalesService } from './sales.service.js';
import { PosController } from './pos.controller.js';
import { PosService } from './pos.service.js';
import { AccountingModule } from '../accounting/accounting.module.js';
import { NumberSequencesModule } from '../number-sequences/number-sequences.module.js';
@Module({
  imports: [
    TypeOrmModule.forFeature([BusinessUser, Subscription]),
    AccountingModule,
    NumberSequencesModule,
  ],
  controllers: [SalesController, PosController, ReceiptsController],
  providers: [
    SalesService,
    PosService,
    TenantGuard,
    SubscriptionGuard,
    PermissionsGuard,
  ],
})
export class SalesModule {}
