import { RequiresPlanFeature } from '../../common/decorators/requires-plan-feature.decorator.js';
import { PlanFeatureGuard } from '../../common/guards/plan-feature.guard.js';
import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  IsBoolean,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
} from 'class-validator';
import { CurrentBusiness } from '../../common/decorators/current-business.decorator.js';
import { Permissions } from '../../common/decorators/permissions.decorator.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { PermissionsGuard } from '../../common/guards/permissions.guard.js';
import { SubscriptionGuard } from '../../common/guards/subscription.guard.js';
import { TenantGuard } from '../../common/guards/tenant.guard.js';
import { CustomerGroupsService } from './customer-groups.service.js';
class GroupDto {
  @IsOptional() @IsString() code?: string;
  @IsString() name!: string;
  @IsOptional() @IsString() description?: string;
  @IsOptional() @IsUUID() priceListId?: string;
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 4 })
  @Min(0)
  @Max(100)
  defaultDiscountPercentage?: number;
  @IsOptional() @IsBoolean() allowCredit?: boolean;
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  defaultCreditLimit?: number;
}
class GroupStatusDto {
  @IsBoolean() isActive!: boolean;
}
@ApiTags('Customer Groups')
@ApiBearerAuth()
@RequiresPlanFeature('sales_pos')
@UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionsGuard, PlanFeatureGuard)
@Controller('customer-groups')
export class CustomerGroupsController {
  constructor(private s: CustomerGroupsService) {}
  @Get() @Permissions('customer_groups.view') list(
    @CurrentBusiness() b: string,
  ) {
    return this.s.list(b);
  }
  @Post() @Permissions('customer_groups.manage') create(
    @CurrentBusiness() b: string,
    @Body() d: GroupDto,
  ) {
    return this.s.create(b, d);
  }
  @Get(':id') @Permissions('customer_groups.view') get(
    @CurrentBusiness() b: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.s.get(b, id);
  }
  @Put(':id') @Permissions('customer_groups.manage') update(
    @CurrentBusiness() b: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() d: GroupDto,
  ) {
    return this.s.update(b, id, d);
  }
  @Patch(':id/status') @Permissions('customer_groups.manage') status(
    @CurrentBusiness() b: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() d: GroupStatusDto,
  ) {
    return this.s.status(b, id, d.isActive);
  }
  @Post(':id/set-default') @Permissions('customer_groups.manage') set(
    @CurrentBusiness() b: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.s.setDefault(b, id);
  }
}
