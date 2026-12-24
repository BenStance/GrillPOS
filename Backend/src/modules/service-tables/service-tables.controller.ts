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
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentBusiness } from '../../common/decorators/current-business.decorator.js';
import { Permissions } from '../../common/decorators/permissions.decorator.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { PermissionsGuard } from '../../common/guards/permissions.guard.js';
import { SubscriptionGuard } from '../../common/guards/subscription.guard.js';
import { TenantGuard } from '../../common/guards/tenant.guard.js';
import {
  TableDto,
  TableQueryDto,
  TableStatusDto,
} from './service-tables.dto.js';
import { ServiceTablesService } from './service-tables.service.js';
@ApiTags('Service Tables')
@ApiBearerAuth()
@RequiresPlanFeature('sales_pos')
@UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionsGuard, PlanFeatureGuard)
@Controller('service-tables')
export class ServiceTablesController {
  constructor(private s: ServiceTablesService) {}
  @Get() @Permissions('service_tables.view') list(
    @CurrentBusiness() b: string,
    @Query() q: TableQueryDto,
  ) {
    return this.s.list(b, q);
  }
  @Post() @Permissions('service_tables.manage') create(
    @CurrentBusiness() b: string,
    @Body() d: TableDto,
  ) {
    return this.s.create(b, d);
  }
  @Get(':id') @Permissions('service_tables.view') get(
    @CurrentBusiness() b: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.s.get(b, id);
  }
  @Put(':id') @Permissions('service_tables.manage') update(
    @CurrentBusiness() b: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() d: TableDto,
  ) {
    return this.s.update(b, id, d);
  }
  @Patch(':id/status') @Permissions('service_tables.manage') status(
    @CurrentBusiness() b: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() d: TableStatusDto,
  ) {
    return this.s.status(b, id, d.status);
  }
}
