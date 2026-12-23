import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PermissionsGuard } from '../../common/guards/permissions.guard.js';
import { SubscriptionGuard } from '../../common/guards/subscription.guard.js';
import { TenantGuard } from '../../common/guards/tenant.guard.js';
import { BusinessUser } from '../businesses/entities/business-user.entity.js';
import { Product } from '../catalog/products/entities/product.entity.js';
import { Subscription } from '../subscriptions/entities/subscription.entities.js';
import { NumberSequencesModule } from '../number-sequences/number-sequences.module.js';
import { CatalogueController } from './catalogue.controller.js';
import { CatalogueService } from './catalogue.service.js';
import {
  PriceList,
  ProductCategory,
  ProductPrice,
  ProductUnitConversion,
  UnitOfMeasure,
} from './entities/catalogue.entities.js';
@Module({
  imports: [
    NumberSequencesModule,
    TypeOrmModule.forFeature([
      ProductCategory,
      UnitOfMeasure,
      Product,
      ProductUnitConversion,
      PriceList,
      ProductPrice,
      BusinessUser,
      Subscription,
    ]),
  ],
  controllers: [CatalogueController],
  providers: [
    CatalogueService,
    TenantGuard,
    SubscriptionGuard,
    PermissionsGuard,
  ],
})
export class CatalogueModule {}
