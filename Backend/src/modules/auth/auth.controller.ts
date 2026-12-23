import {
  Body,
  Controller,
  Get,
  Headers,
  Ip,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import type { AuthUser } from '../../common/interfaces/auth-user.interface.js';
import {
  ActivateAccountDto,
  ChangePasswordDto,
  ChallengeDto,
  ForgotPasswordDto,
  LoginDto,
  MfaVerifyDto,
  RefreshDto,
  ResetPasswordDto,
  SelectContextDto,
} from './dto/auth.dto.js';
import { AuthService } from './auth.service.js';
@ApiTags('Authentication')
@Controller('auth')
export class AuthController {
  constructor(private auth: AuthService) {}
  @Throttle({ default: { limit: 5, ttl: 60000 } }) @Post('login') login(
    @Body() d: LoginDto,
    @Ip() ip: string,
    @Headers('user-agent') a?: string,
  ) {
    return this.auth.login(d, ip, a);
  }
  @Throttle({ default: { limit: 8, ttl: 60000 } }) @Post('mfa/verify') verify(
    @Body() d: MfaVerifyDto,
    @Ip() ip: string,
    @Headers('user-agent') a?: string,
  ) {
    return this.auth.verifyMfa(d, ip, a);
  }
  @Throttle({ default: { limit: 3, ttl: 60000 } }) @Post('mfa/resend') resend(
    @Body() d: ChallengeDto,
    @Ip() ip: string,
    @Headers('user-agent') a?: string,
  ) {
    return this.auth.resend(d.challengeToken, ip, a);
  }
  @Post('refresh') refresh(
    @Body() d: RefreshDto,
    @Ip() ip: string,
    @Headers('user-agent') a?: string,
  ) {
    return this.auth.refresh(d.refreshToken, ip, a);
  }
  @ApiBearerAuth() @UseGuards(JwtAuthGuard) @Post('logout') logout(
    @CurrentUser() u: AuthUser,
    @Body() d: RefreshDto,
  ) {
    return this.auth.logout(u.sub, d.refreshToken);
  }
  @ApiBearerAuth() @UseGuards(JwtAuthGuard) @Post('logout-all') logoutAll(
    @CurrentUser() u: AuthUser,
  ) {
    return this.auth.logoutAll(u.sub);
  }
  @ApiBearerAuth() @UseGuards(JwtAuthGuard) @Get('profile') profile(
    @CurrentUser() u: AuthUser,
  ) {
    return this.auth.profile(u.sub, u.businessId, u.branchId, u.membershipId);
  }
  @ApiBearerAuth() @UseGuards(JwtAuthGuard) @Get('me') me(
    @CurrentUser() u: AuthUser,
  ) {
    return this.auth.profile(u.sub, u.businessId, u.branchId, u.membershipId);
  }
  @ApiBearerAuth() @UseGuards(JwtAuthGuard) @Post('select-context') select(
    @CurrentUser() u: AuthUser,
    @Body() d: SelectContextDto,
  ) {
    return this.auth.selectContext(u.sub, d);
  }
  @ApiBearerAuth() @UseGuards(JwtAuthGuard) @Post('change-password') change(
    @CurrentUser() u: AuthUser,
    @Body() d: ChangePasswordDto,
  ) {
    return this.auth.changePassword(u.sub, d);
  }
  @Post('forgot-password') forgot(
    @Body() d: ForgotPasswordDto,
    @Ip() ip: string,
  ) {
    return this.auth.forgotPassword(d.email, ip);
  }
  @Post('reset-password') reset(@Body() d: ResetPasswordDto) {
    return this.auth.resetPassword(d);
  }
  @Post('activate-account') activate(@Body() d: ActivateAccountDto) {
    return this.auth.activate(d);
  }
}
