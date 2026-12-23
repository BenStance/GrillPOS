import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AccountActivationToken } from '../auth/entities/security-token.entities.js';
import { User } from '../auth/entities/user.entity.js';
import { Branch } from '../branches/entities/branch.entity.js';
import { StockLocationsModule } from '../stock-locations/stock-locations.module.js';
import {
  Subscription,
  SubscriptionPlan,
} from '../subscriptions/entities/subscription.entities.js';
import { BusinessesController } from './businesses.controller.js';
import { PlatformBusinessesController } from './platform-businesses.controller.js';
import { BusinessesService } from './businesses.service.js';
import { Business } from './entities/business.entity.js';
import { BusinessUser } from './entities/business-user.entity.js';
@Module({
  imports: [
    TypeOrmModule.forFeature([
      Business,
      BusinessUser,
      User,
      AccountActivationToken,
      Branch,
      Subscription,
      SubscriptionPlan,
    ]),
    StockLocationsModule,
  ],
  controllers: [BusinessesController, PlatformBusinessesController],
  providers: [BusinessesService],
  exports: [BusinessesService, TypeOrmModule],
})
export class BusinessesModule {}
