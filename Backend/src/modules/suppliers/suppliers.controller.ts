import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentBusiness } from '../../common/decorators/current-business.decorator.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Permissions } from '../../common/decorators/permissions.decorator.js';
import { RequiresPlanFeature } from '../../common/decorators/requires-plan-feature.decorator.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { TenantGuard } from '../../common/guards/tenant.guard.js';
import { SubscriptionGuard } from '../../common/guards/subscription.guard.js';
import { PermissionsGuard } from '../../common/guards/permissions.guard.js';
import { PlanFeatureGuard } from '../../common/guards/plan-feature.guard.js';
import type { AuthUser } from '../../common/interfaces/auth-user.interface.js';
import {
  CreateSupplierDto,
  StatusDto,
  SupplierProductDto,
  SupplierQueryDto,
  UpdateSupplierDto,
} from './dto/supplier.dto.js';
import { SuppliersService } from './suppliers.service.js';
@ApiTags('Suppliers')
@ApiBearerAuth()
@RequiresPlanFeature('suppliers')
@UseGuards(
  JwtAuthGuard,
  TenantGuard,
  SubscriptionGuard,
  PlanFeatureGuard,
  PermissionsGuard,
)
@Controller('suppliers')
export class SuppliersController {
  constructor(private s: SuppliersService) {}
  @Get() @Permissions('suppliers.view') list(
    @CurrentBusiness() b: string,
    @Query() q: SupplierQueryDto,
  ) {
    return this.s.list(b, q);
  }
  @Post() @Permissions('suppliers.manage') create(
    @CurrentBusiness() b: string,
    @CurrentUser() u: AuthUser,
    @Body() d: CreateSupplierDto,
  ) {
    return this.s.create(b, u.sub, d);
  }
  @Get(':id') @Permissions('suppliers.view') get(
    @CurrentBusiness() b: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.s.get(b, id);
  }
  @Put(':id') @Permissions('suppliers.manage') update(
    @CurrentBusiness() b: string,
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() d: UpdateSupplierDto,
  ) {
    return this.s.update(b, u.sub, id, d);
  }
  @Patch(':id/status') @Permissions('suppliers.manage') status(
    @CurrentBusiness() b: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() d: StatusDto,
  ) {
    return this.s.status(b, id, d.isActive);
  }
  @Delete(':id') @Permissions('suppliers.manage') remove(
    @CurrentBusiness() b: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.s.remove(b, id);
  }
  @Get(':id/products') @Permissions('suppliers.view') products(
    @CurrentBusiness() b: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.s.products(b, id);
  }
  @Post(':id/products') @Permissions('suppliers.manage') product(
    @CurrentBusiness() b: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() d: SupplierProductDto,
  ) {
    return this.s.addProduct(b, id, d);
  }
  @Post(':id/products/:rid/set-preferred')
  @Permissions('suppliers.manage')
  preferred(
    @CurrentBusiness() b: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('rid', ParseUUIDPipe) rid: string,
  ) {
    return this.s.setPreferred(b, id, rid);
  }
}
