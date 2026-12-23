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
import { Throttle } from '@nestjs/throttler';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { PlatformAdminGuard } from '../../common/guards/platform-admin.guard.js';
import type { AuthUser } from '../../common/interfaces/auth-user.interface.js';
import {
  BusinessDto,
  BusinessQueryDto,
  BusinessStatusDto,
  InviteMemberDto,
  MembershipStatusDto,
  OnboardDto,
  PublicBusinessRegistrationDto,
} from './dto/business.dto.js';
import { BusinessesService } from './businesses.service.js';
@ApiTags('Businesses')
@Controller('businesses')
export class BusinessesController {
  constructor(private s: BusinessesService) {}
  @Throttle({ default: { limit: 3, ttl: 60000 } })
  @Post('register')
  register(@Body() d: PublicBusinessRegistrationDto) {
    return this.s.publicRegister(d);
  }
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, PlatformAdminGuard)
  @Post('onboard')
  onboard(@CurrentUser() u: AuthUser, @Body() d: OnboardDto) {
    return this.s.onboard(u.sub, d);
  }
  @ApiBearerAuth() @UseGuards(JwtAuthGuard) @Get() list(
    @CurrentUser() u: AuthUser,
    @Query() q: BusinessQueryDto,
  ) {
    return this.s.list(u, q);
  }
  @ApiBearerAuth() @UseGuards(JwtAuthGuard) @Get('current') current(
    @CurrentUser() u: AuthUser,
  ) {
    return this.s.current(u);
  }
  @ApiBearerAuth() @UseGuards(JwtAuthGuard) @Get('me/access-status') access(
    @CurrentUser() u: AuthUser,
  ) {
    return this.s.accessStatus(u);
  }
  @ApiBearerAuth() @UseGuards(JwtAuthGuard) @Get(':id') get(
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.s.get(u, id);
  }
  @ApiBearerAuth() @UseGuards(JwtAuthGuard) @Put(':id') update(
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() d: BusinessDto,
  ) {
    return this.s.update(u, id, d);
  }
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, PlatformAdminGuard)
  @Patch(':id/status')
  status(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() d: BusinessStatusDto,
  ) {
    return this.s.status(id, d.status, user.sub);
  }
  @ApiBearerAuth() @UseGuards(JwtAuthGuard) @Get(':id/users') members(
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.s.memberships(u, id);
  }
  @ApiBearerAuth() @UseGuards(JwtAuthGuard) @Post(':id/users') invite(
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() d: InviteMemberDto,
  ) {
    return this.s.invite(u, id, d);
  }
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Patch(':id/users/:userId/status')
  memberStatus(
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('userId', ParseUUIDPipe) uid: string,
    @Body() d: MembershipStatusDto,
  ) {
    return this.s.memberStatus(u, id, uid, d.isActive);
  }
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Post(':id/users/:userId/resend-activation')
  resend(
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('userId', ParseUUIDPipe) uid: string,
  ) {
    return this.s.resendActivation(u, id, uid);
  }
}
