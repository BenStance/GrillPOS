import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PermissionsGuard } from '../../../common/guards/permissions.guard.js';
import { TenantGuard } from '../../../common/guards/tenant.guard.js';
import { SubscriptionGuard } from '../../../common/guards/subscription.guard.js';
import { BusinessUser } from '../../businesses/entities/business-user.entity.js';
import { Subscription } from '../../subscriptions/entities/subscription.entities.js';
import { NumberSequencesModule } from '../../number-sequences/number-sequences.module.js';
import { Product } from './entities/product.entity.js';
import { ProductsController } from './products.controller.js';
import { ProductsRepository } from './products.repository.js';
import { ProductsService } from './products.service.js';
@Module({
  imports: [TypeOrmModule.forFeature([Product, BusinessUser, Subscription]), NumberSequencesModule],
  controllers: [ProductsController],
  providers: [
    ProductsService,
    ProductsRepository,
    PermissionsGuard,
    TenantGuard,
    SubscriptionGuard,
  ],
})
export class ProductsModule {}
