import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  UseGuards,
  Query,
  UploadedFile,
  UseInterceptors,
  Res,
  Injectable,
  type CallHandler,
  type ExecutionContext,
  type NestInterceptor,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Throttle } from '@nestjs/throttler';
import { diskStorage } from 'multer';
import { mkdirSync, createReadStream } from 'node:fs';
import { resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import { unlink } from 'node:fs/promises';
import { catchError, throwError } from 'rxjs';
import type { Response } from 'express';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentBusiness } from '../../common/decorators/current-business.decorator.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { RequirePermissions } from '../../common/decorators/permissions.decorator.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { PlatformAdminGuard } from '../../common/guards/platform-admin.guard.js';
import { TenantGuard } from '../../common/guards/tenant.guard.js';
import type { AuthUser } from '../../common/interfaces/auth-user.interface.js';
import {
  CancelDto,
  CreateSubscriptionDto,
  EndTrialDto,
  PaymentDto,
  PlanDto,
  PlanStatusDto,
  RenewDto,
  PaymentSubmissionDto,
  PlatformBankAccountDto,
  PlatformBankAccountStatusDto,
  PlatformPaymentQueryDto,
  PlatformTrialGrantDto,
  PlatformTrialQueryDto,
  ReviewPaymentDto,
} from './dto/subscription.dto.js';
import type { UploadedProof } from './subscriptions.service.js';
import { SubscriptionsService } from './subscriptions.service.js';

const proofDirectory = resolve(
  process.env.SUBSCRIPTION_PROOF_DIR ?? 'uploads/subscription-proofs',
);
mkdirSync(proofDirectory, { recursive: true, mode: 0o700 });
const proofUpload = {
  storage: diskStorage({
    destination: proofDirectory,
    filename: (
      _request: unknown,
      _file: unknown,
      callback: (error: Error | null, name: string) => void,
    ) => callback(null, randomUUID()),
  }),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (
    _request: unknown,
    file: { mimetype: string },
    callback: (error: Error | null, accept: boolean) => void,
  ) => {
    const allowed = ['image/jpeg', 'image/png', 'application/pdf'].includes(
      file.mimetype,
    );
    callback(
      allowed ? null : new Error('Only JPG, PNG and PDF files are accepted'),
      allowed,
    );
  },
};
@Injectable()
class CleanupRejectedUploadInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler) {
    return next.handle().pipe(
      catchError((error: unknown) => {
        const request = context
          .switchToHttp()
          .getRequest<{ file?: UploadedProof }>();
        if (request.file?.path)
          void unlink(request.file.path).catch(() => undefined);
        return throwError(() => error);
      }),
    );
  }
}
@ApiTags('Subscription Plans')
@ApiBearerAuth()
@Controller('subscription-plans')
export class PlansController {
  constructor(private s: SubscriptionsService) {}
  @RequirePermissions('platform.settings.manage')
  @UseGuards(JwtAuthGuard, PlatformAdminGuard)
  @Post()
  create(@CurrentUser() user: AuthUser, @Body() d: PlanDto) {
    return this.s.createPlan(d, user.sub);
  }
  @Get('public') publicPlans() {
    return this.s.publicPlans();
  }
  @RequirePermissions('platform.settings.manage')
  @UseGuards(JwtAuthGuard, PlatformAdminGuard)
  @Get('platform')
  platformPlans() {
    return this.s.listPlans();
  }
  @UseGuards(JwtAuthGuard) @Get() list() {
    return this.s.publicPlans();
  }
  @UseGuards(JwtAuthGuard) @Get(':id') get(
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.s.getPlan(id);
  }
  @RequirePermissions('platform.settings.manage')
  @UseGuards(JwtAuthGuard, PlatformAdminGuard)
  @Put(':id')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() d: PlanDto,
  ) {
    return this.s.updatePlan(id, d, user.sub);
  }
  @RequirePermissions('platform.settings.manage')
  @UseGuards(JwtAuthGuard, PlatformAdminGuard)
  @Patch(':id/status')
  status(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() d: PlanStatusDto,
  ) {
    return this.s.planStatus(id, d.isActive, user.sub);
  }
}
@ApiTags('Subscriptions')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller()
export class SubscriptionsController {
  constructor(private s: SubscriptionsService) {}
  @UseGuards(TenantGuard) @Get('subscriptions/current') current(
    @CurrentBusiness() b: string,
  ) {
    return this.s.current(b);
  }
  @UseGuards(TenantGuard) @Get('subscriptions/me') me(
    @CurrentBusiness() b: string,
  ) {
    return this.s.current(b);
  }
  @Get('subscriptions/bank-accounts') bankAccounts() {
    return this.s.activeBankAccounts();
  }
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @Post('subscriptions/payment-submissions')
  @UseInterceptors(
    CleanupRejectedUploadInterceptor,
    FileInterceptor('proof', proofUpload),
  )
  submitProof(
    @CurrentUser() user: AuthUser,
    @Body() dto: PaymentSubmissionDto,
    @UploadedFile() file?: UploadedProof,
  ) {
    return this.s.submitProof(user, dto, file);
  }
  @Get('subscriptions/payment-submissions/me/latest') latest(
    @CurrentUser() user: AuthUser,
  ) {
    return this.s.latestSubmission(user);
  }
  @Get('businesses/:businessId/subscriptions') history(
    @CurrentUser() u: AuthUser,
    @Param('businessId', ParseUUIDPipe) b: string,
  ) {
    if (u.platformRole !== 'PLATFORM_ADMIN' && u.businessId !== b)
      throw new ForbiddenException('Business access denied');
    return this.s.history(b);
  }
  @UseGuards(PlatformAdminGuard)
  @Post('businesses/:businessId/subscriptions')
  create(
    @CurrentUser() u: AuthUser,
    @Param('businessId', ParseUUIDPipe) b: string,
    @Body() d: CreateSubscriptionDto,
  ) {
    return this.s.create(b, d, u.sub);
  }
  @UseGuards(PlatformAdminGuard) @Put('subscriptions/:id') update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() d: CreateSubscriptionDto,
  ) {
    return this.s.update(id, d);
  }
  @UseGuards(PlatformAdminGuard) @Post('subscriptions/:id/renew') renew(
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() d: RenewDto,
  ) {
    return this.s.renew(id, d, u.sub);
  }
  @UseGuards(PlatformAdminGuard) @Post('subscriptions/:id/cancel') cancel(
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() d: CancelDto,
  ) {
    return this.s.cancel(id, d, u.sub);
  }
  @UseGuards(PlatformAdminGuard) @Post('subscriptions/:id/payments') payment(
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() d: PaymentDto,
  ) {
    return this.s.addPayment(id, d, u.sub);
  }
  @UseGuards(PlatformAdminGuard) @Get('subscriptions/:id/payments') payments(
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.s.paymentsFor(id);
  }
}

@ApiTags('Platform Subscription Approvals')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PlatformAdminGuard)
@Controller('platform/subscription-payments')
export class PlatformSubscriptionPaymentsController {
  constructor(private readonly s: SubscriptionsService) {}
  @Get() list(@Query() query: PlatformPaymentQueryDto) {
    return this.s.pendingPayments(query);
  }
  @Get(':submissionId') detail(
    @Param('submissionId', ParseUUIDPipe) id: string,
  ) {
    return this.s.paymentReview(id);
  }
  @Get(':submissionId/proof') async proof(
    @Param('submissionId', ParseUUIDPipe) id: string,
    @Res() response: Response,
  ) {
    const row = await this.s.proofFile(id);
    const extension =
      row.proofMimeType === 'application/pdf'
        ? 'pdf'
        : row.proofMimeType === 'image/png'
          ? 'png'
          : 'jpg';
    response.setHeader('Content-Type', row.proofMimeType);
    response.setHeader(
      'Content-Disposition',
      `inline; filename="payment-proof.${extension}"`,
    );
    response.setHeader('X-Content-Type-Options', 'nosniff');
    createReadStream(resolve(proofDirectory, row.proofStorageKey)).pipe(
      response,
    );
  }
  @Post(':submissionId/approve') approve(
    @CurrentUser() user: AuthUser,
    @Param('submissionId', ParseUUIDPipe) id: string,
  ) {
    return this.s.approvePayment(id, user.sub);
  }
  @Post(':submissionId/reject') reject(
    @CurrentUser() user: AuthUser,
    @Param('submissionId', ParseUUIDPipe) id: string,
    @Body() dto: ReviewPaymentDto,
  ) {
    return this.s.rejectPayment(id, user.sub, dto.reason);
  }
}

@ApiTags('Platform Trial Management')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PlatformAdminGuard)
@RequirePermissions('platform.subscriptions.manage')
@Controller('platform/trials')
export class PlatformTrialsController {
  constructor(private readonly subscriptions: SubscriptionsService) {}

  @Get()
  list(@Query() query: PlatformTrialQueryDto) {
    return this.subscriptions.platformTrials(query);
  }

  @Post(':subscriptionId/grant-plan')
  grantPlan(
    @CurrentUser() user: AuthUser,
    @Param('subscriptionId', ParseUUIDPipe) subscriptionId: string,
    @Body() dto: PlatformTrialGrantDto,
  ) {
    return this.subscriptions.grantPlanToTrial(subscriptionId, dto, user.sub);
  }

  @Post(':subscriptionId/end')
  end(
    @CurrentUser() user: AuthUser,
    @Param('subscriptionId', ParseUUIDPipe) subscriptionId: string,
    @Body() dto: EndTrialDto,
  ) {
    return this.subscriptions.endTrialNow(subscriptionId, dto, user.sub);
  }
}

@ApiTags('Platform Bank Accounts')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PlatformAdminGuard)
@RequirePermissions('platform.settings.manage')
@Controller('platform/bank-accounts')
export class PlatformBankAccountsController {
  constructor(private readonly s: SubscriptionsService) {}
  @Get() list() {
    return this.s.platformBankAccounts();
  }
  @Post() create(
    @CurrentUser() user: AuthUser,
    @Body() dto: PlatformBankAccountDto,
  ) {
    return this.s.createBankAccount(dto, user.sub);
  }
  @Put(':id') update(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PlatformBankAccountDto,
  ) {
    return this.s.updateBankAccount(id, dto, user.sub);
  }
  @Patch(':id/status') status(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PlatformBankAccountStatusDto,
  ) {
    return this.s.updateBankAccount(id, { isActive: dto.isActive }, user.sub);
  }
}
