import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Permissions } from '../../common/decorators/permissions.decorator.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { PlatformAdminGuard } from '../../common/guards/platform-admin.guard.js';
import type { AuthUser } from '../../common/interfaces/auth-user.interface.js';
import { BusinessQueryDto, PlatformBusinessUpdateDto, RejectionDto } from './dto/business.dto.js';
import { BusinessesService } from './businesses.service.js';

@ApiTags('Platform Business Approvals')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PlatformAdminGuard)
@Controller('platform/businesses')
export class PlatformBusinessesController {
  constructor(private readonly businesses: BusinessesService) {}
  @Get() list(@CurrentUser() user: AuthUser, @Query() query: BusinessQueryDto) {
    return this.businesses.list(user, query);
  }
  @Get(':businessId') detail(@Param('businessId', ParseUUIDPipe) id: string) {
    return this.businesses.platformDetail(id);
  }
  @Permissions('platform.businesses.manage')
  @Put(':businessId') update(
    @CurrentUser() user: AuthUser,
    @Param('businessId', ParseUUIDPipe) id: string,
    @Body() dto: PlatformBusinessUpdateDto,
  ) {
    return this.businesses.updatePlatform(id, dto, user.sub);
  }
  @Permissions('platform.businesses.manage')
  @Delete(':businessId') remove(
    @CurrentUser() user: AuthUser,
    @Param('businessId', ParseUUIDPipe) id: string,
  ) {
    return this.businesses.removePlatform(id, user.sub);
  }
  @Post(':businessId/approve') approve(
    @CurrentUser() user: AuthUser,
    @Param('businessId', ParseUUIDPipe) id: string,
  ) {
    return this.businesses.approveBusiness(id, user.sub);
  }
  @Post(':businessId/reject') reject(
    @CurrentUser() user: AuthUser,
    @Param('businessId', ParseUUIDPipe) id: string,
    @Body() dto: RejectionDto,
  ) {
    return this.businesses.rejectBusiness(id, user.sub, dto.reason);
  }
}
