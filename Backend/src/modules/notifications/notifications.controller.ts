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
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Permissions } from '../../common/decorators/permissions.decorator.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { PermissionsGuard } from '../../common/guards/permissions.guard.js';
import { PlatformAdminGuard } from '../../common/guards/platform-admin.guard.js';
import { SubscriptionGuard } from '../../common/guards/subscription.guard.js';
import { TenantGuard } from '../../common/guards/tenant.guard.js';
import type { AuthUser } from '../../common/interfaces/auth-user.interface.js';
import { NotificationQueryDto } from './dto/notification.dto.js';
import { NotificationsService } from './notifications.service.js';

@ApiTags('Notifications')
@ApiBearerAuth()
@RequiresPlanFeature('notifications')
@UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionsGuard, PlanFeatureGuard)
@Controller()
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get('notifications')
  @Permissions('notifications.view')
  inbox(@CurrentUser() user: AuthUser, @Query() query: NotificationQueryDto) {
    return this.notifications.inbox(user, query);
  }

  @Get('notifications/unread-count')
  @Permissions('notifications.view')
  unread(@CurrentUser() user: AuthUser) {
    return this.notifications.unread(user);
  }

  @Get('notifications/:id')
  @Permissions('notifications.view')
  get(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.notifications.get(user, id);
  }

  @Post('notifications/:id/read')
  @Permissions('notifications.view')
  read(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.notifications.mark(user, id);
  }

  @Post('notifications/read-all')
  @Permissions('notifications.view')
  readAll(@CurrentUser() user: AuthUser) {
    return this.notifications.readAll(user);
  }

  @Post('notifications/:id/archive')
  @Permissions('notifications.view')
  archive(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.notifications.mark(user, id, true);
  }

  @Get('notification-preferences')
  @Permissions('notifications.manage_preferences')
  prefs(@CurrentUser() user: AuthUser) {
    return this.notifications.preferences(user);
  }

  @Put('notification-preferences')
  @Permissions('notifications.manage_preferences')
  savePrefs(@CurrentUser() user: AuthUser, @Body() dto: unknown) {
    return this.notifications.savePreferences(user, dto);
  }

  @Get('notification-rules')
  @Permissions('notifications.rules.view')
  rules(@CurrentBusiness() businessId: string) {
    return this.notifications.rules(businessId);
  }

  @Post('notification-rules')
  @Permissions('notifications.rules.manage')
  createRule(@CurrentBusiness() businessId: string, @Body() dto: unknown) {
    return this.notifications.createRule(businessId, dto);
  }

  @Get('notification-rules/:id')
  @Permissions('notifications.rules.view')
  getRule(
    @CurrentBusiness() businessId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.notifications.getRule(businessId, id);
  }

  @Put('notification-rules/:id')
  @Permissions('notifications.rules.manage')
  updateRule(
    @CurrentBusiness() businessId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: unknown,
  ) {
    return this.notifications.updateRule(businessId, id, dto);
  }

  @Patch('notification-rules/:id/status')
  @Permissions('notifications.rules.manage')
  ruleStatus(
    @CurrentBusiness() businessId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: { isActive?: boolean },
  ) {
    return this.notifications.ruleStatus(businessId, id, dto.isActive === true);
  }

  @Get('notification-deliveries')
  @Permissions('notifications.admin')
  deliveries(@CurrentBusiness() businessId: string) {
    return this.notifications.deliveries(businessId);
  }

  @Post('notification-deliveries/:id/retry')
  @Permissions('notifications.admin')
  retry(
    @CurrentBusiness() businessId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.notifications.retry(businessId, id);
  }
}

@ApiTags('Platform Notifications')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PlatformAdminGuard)
@Permissions('platform.dashboard.view')
@Controller('platform/notifications')
export class PlatformNotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get()
  inbox(@CurrentUser() user: AuthUser, @Query() query: NotificationQueryDto) {
    return this.notifications.inbox(user, query, true);
  }

  @Get('unread-count')
  unread(@CurrentUser() user: AuthUser) {
    return this.notifications.unread(user, true);
  }

  @Post('read-all')
  readAll(@CurrentUser() user: AuthUser) {
    return this.notifications.readAll(user, true);
  }

  @Get(':id')
  get(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.notifications.get(user, id, true);
  }

  @Post(':id/read')
  read(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.notifications.mark(user, id, false, true);
  }

  @Post(':id/archive')
  archive(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.notifications.mark(user, id, true, true);
  }
}
