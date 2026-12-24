import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { open, unlink } from 'node:fs/promises';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { AuditService } from '../audit/audit.service.js';
import type {
  CancelDto,
  CreateSubscriptionDto,
  PaymentDto,
  PlatformPaymentQueryDto,
  PlatformTrialGrantDto,
  PlatformTrialQueryDto,
  EndTrialDto,
  PlanDto,
  RenewDto,
} from './dto/subscription.dto.js';
import {
  BillingPeriod,
  Subscription,
  SubscriptionPayment,
  SubscriptionPlan,
  SubscriptionStatus,
} from './entities/subscription.entities.js';
import { PlatformBankAccount } from './entities/platform-bank-account.entity.js';
import {
  PaymentSubmissionStatus,
  SubscriptionPaymentSubmission,
} from './entities/subscription-payment-submission.entity.js';
import { BusinessUser } from '../businesses/entities/business-user.entity.js';
import type { AuthUser } from '../../common/interfaces/auth-user.interface.js';
import type { PaymentSubmissionDto } from './dto/subscription.dto.js';
import { EmailService } from '../email/email.service.js';
import {
  Business,
  BusinessStatus,
} from '../businesses/entities/business.entity.js';

export type UploadedProof = {
  path: string;
  filename: string;
  originalname: string;
  mimetype: string;
  size: number;
};
@Injectable()
export class SubscriptionsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(SubscriptionsService.name);
  private expiryTimer?: NodeJS.Timeout;
  constructor(
    private db: DataSource,
    @InjectRepository(SubscriptionPlan)
    private plans: Repository<SubscriptionPlan>,
    @InjectRepository(Subscription)
    private subscriptions: Repository<Subscription>,
    @InjectRepository(SubscriptionPayment)
    private payments: Repository<SubscriptionPayment>,
    @InjectRepository(SubscriptionPaymentSubmission)
    private submissions: Repository<SubscriptionPaymentSubmission>,
    @InjectRepository(PlatformBankAccount)
    private bankAccounts: Repository<PlatformBankAccount>,
    @InjectRepository(BusinessUser)
    private members: Repository<BusinessUser>,
    private audit: AuditService,
    private email: EmailService,
  ) {}
  onModuleInit() {
    this.expiryTimer = setInterval(
      () =>
        this.expireDueSubscriptions().catch((error: unknown) =>
          this.logger.error(
            'Subscription expiry reconciliation failed',
            error instanceof Error ? error.stack : undefined,
          ),
        ),
      15 * 60 * 1000,
    );
    this.expiryTimer.unref();
  }
  onModuleDestroy() {
    if (this.expiryTimer) clearInterval(this.expiryTimer);
  }
  async expireDueSubscriptions() {
    const upcoming = (await this.db.query(
      `SELECT id,business_id,status,coalesce(trial_ends_at,expires_at) ends_at
       FROM subscriptions
       WHERE status IN('TRIAL_ACTIVE','ACTIVE')
         AND coalesce(trial_ends_at,expires_at)>now()
         AND coalesce(trial_ends_at,expires_at)<=now()+interval '3 days'`,
    )) as Array<{
      id: string;
      business_id: string;
      status: string;
      ends_at: Date;
    }>;
    await Promise.allSettled(
      upcoming.map((row) =>
        this.notifyPayment(
          row.business_id,
          row.id,
          row.status === SubscriptionStatus.TRIAL_ACTIVE
            ? 'TRIAL_EXPIRY_WARNING'
            : 'SUBSCRIPTION_EXPIRY_WARNING',
          row.status === SubscriptionStatus.TRIAL_ACTIVE
            ? 'Your GrillQ trial is ending soon'
            : 'Your GrillQ subscription is ending soon',
          `Access is scheduled to end on ${new Date(row.ends_at).toLocaleDateString('en-TZ')}.`,
          'OWNER',
        ),
      ),
    );
    const expired = await this.db.transaction(async (manager) => {
      // TypeORM returns UPDATE results as [rows, affectedCount]. Wrapping the
      // updates in a CTE makes PostgreSQL return ordinary SELECT rows, so an
      // empty reconciliation does not get mistaken for four expired records.
      const trials = await manager.query(
        `WITH expired AS (
           UPDATE subscriptions SET status='TRIAL_EXPIRED',updated_at=now()
           WHERE status='TRIAL_ACTIVE' AND trial_ends_at<=now()
           RETURNING id,business_id,status
         )
         SELECT id,business_id,status FROM expired`,
      );
      const paid = await manager.query(
        `WITH expired AS (
           UPDATE subscriptions SET status='EXPIRED',updated_at=now()
           WHERE status='ACTIVE' AND expires_at<=now()
           RETURNING id,business_id,status
         )
         SELECT id,business_id,status FROM expired`,
      );
      return [...trials, ...paid] as Array<{
        id: string;
        business_id: string;
        status: string;
      }>;
    });
    await Promise.allSettled(
      expired.map(async (row) => {
        if (!row.id || !row.business_id) {
          this.logger.warn('Ignored invalid subscription expiry result');
          return;
        }
        await this.audit.record({
          businessId: row.business_id,
          action: 'SUBSCRIPTION_EXPIRED',
          entityType: 'Subscription',
          entityId: row.id,
          newValues: { status: row.status },
        });
        await this.notifyPayment(
          row.business_id,
          row.id,
          'SUBSCRIPTION_EXPIRED',
          'Subscription access expired',
          'Your GrillQ subscription has expired. Select a plan and submit payment to restore access.',
          'OWNER',
        );
      }),
    );
    return expired.length;
  }
  private async notifyPayment(
    businessId: string,
    submissionId: string,
    eventType: string,
    title: string,
    message: string,
    audience: 'OWNER' | 'PLATFORM',
  ) {
    const recipients = await this.db.query(
      audience === 'OWNER'
        ? `SELECT u.id,u.email FROM users u JOIN business_users bu ON bu.user_id=u.id WHERE bu.business_id=$1 AND bu.is_owner=true AND bu.is_active=true`
        : `SELECT id,email FROM users WHERE platform_role='PLATFORM_ADMIN' AND is_active=true`,
      audience === 'OWNER' ? [businessId] : [],
    );
    await Promise.allSettled(
      recipients.map(async (recipient: { id: string; email: string }) => {
        const inserted = await this.db.query(
          `INSERT INTO notifications(business_id,user_id,event_type,severity,title,message,reference_type,reference_id,action_url,deduplication_key)
           VALUES($1,$2,$3,'INFO',$4,$5,'SubscriptionPaymentSubmission',$6,$7,$8) ON CONFLICT DO NOTHING RETURNING id`,
          [
            businessId,
            recipient.id,
            eventType,
            title,
            message,
            submissionId,
            audience === 'PLATFORM'
              ? `/platform/subscription-payments/${submissionId}`
              : '/subscription-required',
            `${eventType}:${submissionId}:${recipient.id}`,
          ],
        );
        if (!inserted[0]) return;
        await this.email.send(recipient.email, {
          subject: title,
          text: message,
          html: `<p>${message.replace(/[<>&"']/g, '')}</p>`,
        });
      }),
    );
  }
  async createPlan(dto: PlanDto, adminId: string) {
    const code = dto.code.toUpperCase();
    if (await this.plans.existsBy({ code }))
      throw new ConflictException('Plan code already exists');
    const plan = await this.plans.save(this.plans.create({ ...dto, code }));
    await this.audit.record({
      userId: adminId,
      action: 'SUBSCRIPTION_PLAN_CREATED',
      entityType: 'SubscriptionPlan',
      entityId: plan.id,
    });
    return plan;
  }
  listPlans() {
    return this.plans.find({ order: { name: 'ASC' } });
  }
  async publicPlans() {
    const plans = await this.plans.find({
      where: { isActive: true },
      order: { name: 'ASC' },
    });
    return plans.map((plan) => ({
      id: plan.id,
      name: plan.name,
      description: plan.description,
      monthlyPrice:
        plan.monthlyPrice ??
        (plan.billingPeriod === BillingPeriod.MONTHLY ? plan.price : null),
      annualPrice:
        plan.annualPrice ??
        (plan.billingPeriod === BillingPeriod.ANNUAL ? plan.price : null),
      currency: 'TZS',
      features: plan.features,
      maximumBranches: plan.maximumBranches,
      maximumUsers: plan.maximumUsers,
    }));
  }
  activeBankAccounts() {
    return this.bankAccounts.find({
      where: { isActive: true },
      order: { displayOrder: 'ASC' },
    });
  }
  platformBankAccounts() {
    return this.bankAccounts.find({ order: { displayOrder: 'ASC' } });
  }
  async createBankAccount(
    dto: Partial<PlatformBankAccount> &
      Pick<PlatformBankAccount, 'bankName' | 'accountName' | 'accountNumber'>,
    adminId: string,
  ) {
    const account = await this.bankAccounts.save(
      this.bankAccounts.create({ ...dto, currency: dto.currency ?? 'TZS' }),
    );
    await this.audit.record({
      userId: adminId,
      action: 'PLATFORM_BANK_ACCOUNT_CREATED',
      entityType: 'PlatformBankAccount',
      entityId: account.id,
    });
    return account;
  }
  async updateBankAccount(
    id: string,
    dto: Partial<PlatformBankAccount>,
    adminId: string,
  ) {
    const account = await this.bankAccounts.findOneBy({ id });
    if (!account)
      throw new NotFoundException('Platform bank account not found');
    Object.assign(account, dto);
    const saved = await this.bankAccounts.save(account);
    await this.audit.record({
      userId: adminId,
      action: 'PLATFORM_BANK_ACCOUNT_UPDATED',
      entityType: 'PlatformBankAccount',
      entityId: id,
    });
    return saved;
  }
  private async businessFor(user: AuthUser) {
    if (user.businessId) return user.businessId;
    const member = await this.members.findOne({
      where: { userId: user.sub, isActive: true, isOwner: true },
      order: { createdAt: 'ASC' },
    });
    if (!member)
      throw new ForbiddenException('Business owner context required');
    return member.businessId;
  }
  private async verifyProof(file: UploadedProof) {
    const handle = await open(file.path, 'r');
    try {
      const bytes = Buffer.alloc(8);
      await handle.read(bytes, 0, 8, 0);
      const jpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
      const png = bytes
        .subarray(0, 8)
        .equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
      const pdf = bytes.subarray(0, 5).toString() === '%PDF-';
      if (!jpeg && !png && !pdf)
        throw new BadRequestException(
          'Payment proof content is not a valid JPG, PNG or PDF',
        );
      return jpeg ? 'image/jpeg' : png ? 'image/png' : 'application/pdf';
    } finally {
      await handle.close();
    }
  }
  async submitProof(
    user: AuthUser,
    dto: PaymentSubmissionDto,
    file?: UploadedProof,
  ) {
    if (!file) throw new BadRequestException('Payment proof is required');
    try {
      const mime = await this.verifyProof(file);
      const businessId = await this.businessFor(user);
      const paymentDate = new Date(`${dto.paymentDate.slice(0, 10)}T00:00:00Z`);
      if (paymentDate.getTime() > Date.now() + 86400000)
        throw new BadRequestException('Payment date cannot be in the future');
      const existingSubmission = await this.submissions.findOneBy({
        businessId,
        status: PaymentSubmissionStatus.PENDING_APPROVAL,
      });
      if (existingSubmission) {
        await unlink(file.path).catch(() => undefined);
        if (
          existingSubmission.planId === dto.planId &&
          existingSubmission.billingCycle === dto.billingCycle &&
          existingSubmission.paymentReference === dto.paymentReference.trim() &&
          existingSubmission.paymentDate === dto.paymentDate.slice(0, 10)
        )
          return existingSubmission;
        throw new ConflictException(
          'A payment submission is already awaiting approval',
        );
      }
      const submission = await this.db.transaction(async (m) => {
        const business = await m
          .getRepository(Business)
          .findOneBy({ id: businessId });
        if (!business || business.status !== BusinessStatus.APPROVED)
          throw new ForbiddenException(
            'Business approval is required before payment',
          );
        const current = await m.getRepository(Subscription).findOne({
          where: { businessId },
          order: { createdAt: 'DESC' },
        });
        if (
          current &&
          [
            SubscriptionStatus.ACTIVE,
            SubscriptionStatus.TRIAL_ACTIVE,
            SubscriptionStatus.PAYMENT_PENDING,
          ].includes(current.status)
        )
          throw new ConflictException(
            'The business already has a current subscription',
          );
        const plan = await m
          .getRepository(SubscriptionPlan)
          .findOneBy({ id: dto.planId, isActive: true });
        if (!plan)
          throw new BadRequestException('Selected plan is unavailable');
        const amount =
          dto.billingCycle === BillingPeriod.MONTHLY
            ? (plan.monthlyPrice ??
              (plan.billingPeriod === BillingPeriod.MONTHLY
                ? plan.price
                : null))
            : (plan.annualPrice ??
              (plan.billingPeriod === BillingPeriod.ANNUAL
                ? plan.price
                : null));
        if (amount === null)
          throw new BadRequestException(
            'Selected billing cycle is unavailable',
          );
        const pending = await m
          .getRepository(SubscriptionPaymentSubmission)
          .existsBy({
            businessId,
            status: PaymentSubmissionStatus.PENDING_APPROVAL,
          });
        if (pending)
          throw new ConflictException(
            'A payment submission is already awaiting approval',
          );
        await m
          .getRepository(Subscription)
          .update(
            { businessId, status: SubscriptionStatus.REJECTED },
            { status: SubscriptionStatus.EXPIRED },
          );
        const subscription = await m.getRepository(Subscription).save(
          m.getRepository(Subscription).create({
            businessId,
            planId: plan.id,
            billingCycle: dto.billingCycle,
            status: SubscriptionStatus.PAYMENT_PENDING,
            isTrial: false,
            startsAt: null,
            expiresAt: null,
            trialStartedAt: null,
            trialEndsAt: null,
          }),
        );
        const submission = await m
          .getRepository(SubscriptionPaymentSubmission)
          .save(
            m.getRepository(SubscriptionPaymentSubmission).create({
              businessId,
              subscriptionId: subscription.id,
              planId: plan.id,
              billingCycle: dto.billingCycle,
              amount: String(amount),
              currency: 'TZS',
              paymentReference: dto.paymentReference.trim(),
              paymentDate: dto.paymentDate.slice(0, 10),
              proofStorageKey: file.filename,
              proofOriginalName: file.originalname
                .replace(/[^A-Za-z0-9._ -]/g, '_')
                .slice(0, 255),
              proofMimeType: mime,
              proofSize: file.size,
              submittedBy: user.sub,
            }),
          );
        await this.audit.record(
          {
            businessId,
            userId: user.sub,
            action: 'SUBSCRIPTION_PAYMENT_SUBMITTED',
            entityType: 'SubscriptionPaymentSubmission',
            entityId: submission.id,
          },
          m,
        );
        return submission;
      });
      await this.notifyPayment(
        submission.businessId,
        submission.id,
        'SUBSCRIPTION_PAYMENT_SUBMITTED',
        'Subscription payment awaiting review',
        `Payment reference ${submission.paymentReference} is awaiting verification.`,
        'PLATFORM',
      ).catch(() => undefined);
      return submission;
    } catch (error) {
      await unlink(file.path).catch(() => undefined);
      throw error;
    }
  }
  async latestSubmission(user: AuthUser) {
    const businessId = await this.businessFor(user);
    return this.submissions.findOne({
      where: { businessId },
      order: { submittedAt: 'DESC' },
      select: {
        id: true,
        planId: true,
        billingCycle: true,
        amount: true,
        currency: true,
        paymentReference: true,
        paymentDate: true,
        status: true,
        submittedAt: true,
        reviewedAt: true,
        rejectionReason: true,
      },
    });
  }
  async pendingPayments(query: PlatformPaymentQueryDto) {
    const safePage = query.page;
    const safeLimit = query.limit;
    const conditions = ['b.deleted_at IS NULL'];
    const parameters: unknown[] = [];
    if (query.status) {
      parameters.push(query.status);
      conditions.push(
        `ps.status=$${parameters.length}::payment_submission_status`,
      );
    }
    if (query.businessId) {
      parameters.push(query.businessId);
      conditions.push(`ps.business_id=$${parameters.length}`);
    }
    if (query.search?.trim()) {
      parameters.push(`%${query.search.trim()}%`);
      conditions.push(
        `(b.name ILIKE $${parameters.length} OR ps.payment_reference ILIKE $${parameters.length} OR p.name ILIKE $${parameters.length})`,
      );
    }
    if (query.from) {
      parameters.push(query.from);
      conditions.push(`ps.submitted_at >= $${parameters.length}::timestamptz`);
    }
    if (query.to) {
      parameters.push(query.to);
      conditions.push(`ps.submitted_at <= $${parameters.length}::timestamptz`);
    }
    const where = conditions.join(' AND ');
    const countParameters = [...parameters];
    parameters.push(safeLimit, (safePage - 1) * safeLimit);
    const [items, count] = await Promise.all([
      this.db.query(
        `SELECT ps.id,ps.business_id "businessId",b.name "businessName",
          ps.plan_id "planId",p.name "planName",p.code "planCode",
          ps.billing_cycle "billingCycle",ps.amount,ps.currency,
          ps.payment_reference "paymentReference",ps.payment_date "paymentDate",
          ps.status,ps.submitted_at "submittedAt",ps.reviewed_at "reviewedAt",
          ps.reviewed_by "reviewedBy",ps.rejection_reason "rejectionReason",
          true "proofAvailable"
         FROM subscription_payment_submissions ps
         JOIN businesses b ON b.id=ps.business_id
         JOIN subscription_plans p ON p.id=ps.plan_id
         WHERE ${where}
         ORDER BY ps.submitted_at DESC LIMIT $${parameters.length - 1} OFFSET $${parameters.length}`,
        parameters,
      ),
      this.db.query(
        `SELECT count(*)::int total FROM subscription_payment_submissions ps
         JOIN businesses b ON b.id=ps.business_id
         JOIN subscription_plans p ON p.id=ps.plan_id WHERE ${where}`,
        countParameters,
      ),
    ]);
    const total = Number(count[0]?.total ?? 0);
    return {
      items,
      meta: {
        page: safePage,
        limit: safeLimit,
        total,
        totalPages: Math.ceil(total / safeLimit),
      },
    };
  }
  async paymentReview(id: string) {
    await this.thisPayment(id);
    const [detail] = await this.db.query(
      `SELECT ps.id,ps.business_id "businessId",b.name "businessName",
        ps.subscription_id "subscriptionId",ps.plan_id "planId",p.name "planName",p.code "planCode",
        ps.billing_cycle "billingCycle",ps.amount,ps.currency,
        ps.payment_reference "paymentReference",ps.payment_date "paymentDate",
        ps.proof_original_name "proofOriginalName",ps.proof_mime_type "proofMimeType",ps.proof_size "proofSize",
        true "proofAvailable",ps.status,ps.submitted_at "submittedAt",
        ps.reviewed_at "reviewedAt",ps.reviewed_by "reviewedBy",ps.rejection_reason "rejectionReason",
        jsonb_build_object('id',b.id,'name',b.name,'email',b.email,'phone',b.phone,'status',b.status) business,
        jsonb_build_object('id',p.id,'code',p.code,'name',p.name,'description',p.description,
          'price',CASE WHEN ps.billing_cycle='MONTHLY' THEN p.monthly_price ELSE p.annual_price END,
          'billingCycles',ARRAY['MONTHLY','ANNUAL']) plan,
        jsonb_build_object('id',u.id,'firstName',u.first_name,'lastName',u.last_name,'email',u.email) "submittedBy"
       FROM subscription_payment_submissions ps
       JOIN businesses b ON b.id=ps.business_id
       JOIN subscription_plans p ON p.id=ps.plan_id
       LEFT JOIN users u ON u.id=ps.submitted_by
       WHERE ps.id=$1`,
      [id],
    );
    return detail;
  }
  private async thisPayment(id: string) {
    const row = await this.submissions.findOneBy({ id });
    if (!row) throw new NotFoundException('Payment submission not found');
    return row;
  }
  async proofFile(id: string) {
    const row = await this.thisPayment(id);
    await this.audit.record({
      businessId: row.businessId,
      action: 'SUBSCRIPTION_PAYMENT_PROOF_VIEWED',
      entityType: 'SubscriptionPaymentSubmission',
      entityId: row.id,
    });
    return row;
  }
  async approvePayment(id: string, adminId: string) {
    const result = await this.db.transaction(async (m) => {
      const submission = await m
        .getRepository(SubscriptionPaymentSubmission)
        .findOne({ where: { id }, lock: { mode: 'pessimistic_write' } });
      if (!submission)
        throw new NotFoundException('Payment submission not found');
      if (submission.status === PaymentSubmissionStatus.APPROVED)
        return submission;
      if (submission.status !== PaymentSubmissionStatus.PENDING_APPROVAL)
        throw new ConflictException('Payment is not pending approval');
      const subscription = await m.getRepository(Subscription).findOne({
        where: {
          id: submission.subscriptionId,
          businessId: submission.businessId,
        },
        lock: { mode: 'pessimistic_write' },
      });
      if (
        !subscription ||
        subscription.status !== SubscriptionStatus.PAYMENT_PENDING
      )
        throw new ConflictException(
          'Subscription is not awaiting payment approval',
        );
      const plan = await m
        .getRepository(SubscriptionPlan)
        .findOneBy({ id: submission.planId, isActive: true });
      if (!plan)
        throw new ConflictException('Selected plan is no longer active');
      const now = new Date();
      subscription.status = SubscriptionStatus.ACTIVE;
      subscription.startsAt = now;
      subscription.expiresAt = this.addPeriod(now, submission.billingCycle);
      subscription.approvedAt = now;
      subscription.approvedBy = adminId;
      submission.status = PaymentSubmissionStatus.APPROVED;
      submission.reviewedAt = now;
      submission.reviewedBy = adminId;
      await m.getRepository(Subscription).save(subscription);
      await m.getRepository(SubscriptionPaymentSubmission).save(submission);
      await this.audit.record(
        {
          businessId: submission.businessId,
          userId: adminId,
          action: 'SUBSCRIPTION_PAYMENT_APPROVED',
          entityType: 'SubscriptionPaymentSubmission',
          entityId: id,
        },
        m,
      );
      await this.audit.record(
        {
          businessId: submission.businessId,
          userId: adminId,
          action: 'SUBSCRIPTION_ACTIVATED',
          entityType: 'Subscription',
          entityId: subscription.id,
        },
        m,
      );
      return submission;
    });
    await this.notifyPayment(
      result.businessId,
      result.id,
      'SUBSCRIPTION_PAYMENT_APPROVED',
      'Subscription payment approved',
      'Your payment was approved and your GrillQ subscription is now active.',
      'OWNER',
    ).catch(() => undefined);
    return result;
  }
  async rejectPayment(id: string, adminId: string, reason: string) {
    const result = await this.db.transaction(async (m) => {
      const submission = await m
        .getRepository(SubscriptionPaymentSubmission)
        .findOne({ where: { id }, lock: { mode: 'pessimistic_write' } });
      if (!submission)
        throw new NotFoundException('Payment submission not found');
      if (submission.status !== PaymentSubmissionStatus.PENDING_APPROVAL)
        throw new ConflictException('Payment is not pending approval');
      submission.status = PaymentSubmissionStatus.REJECTED;
      submission.reviewedAt = new Date();
      submission.reviewedBy = adminId;
      submission.rejectionReason = reason.trim();
      await m.getRepository(SubscriptionPaymentSubmission).save(submission);
      await m.getRepository(Subscription).update(
        { id: submission.subscriptionId },
        {
          status: SubscriptionStatus.REJECTED,
          cancellationReason: reason.trim(),
        },
      );
      await this.audit.record(
        {
          businessId: submission.businessId,
          userId: adminId,
          action: 'SUBSCRIPTION_PAYMENT_REJECTED',
          entityType: 'SubscriptionPaymentSubmission',
          entityId: id,
          reason: reason.trim(),
        },
        m,
      );
      return submission;
    });
    await this.notifyPayment(
      result.businessId,
      result.id,
      'SUBSCRIPTION_PAYMENT_REJECTED',
      'Subscription payment needs attention',
      `Your payment proof was rejected: ${reason.trim()}`,
      'OWNER',
    ).catch(() => undefined);
    return result;
  }
  async platformTrials(query: PlatformTrialQueryDto) {
    const conditions = [
      `s.status='TRIAL_ACTIVE'`,
      's.trial_ends_at>now()',
      `b.status='APPROVED'`,
      'b.deleted_at IS NULL',
    ];
    const parameters: unknown[] = [];
    if (query.planId) {
      parameters.push(query.planId);
      conditions.push(`s.plan_id=$${parameters.length}`);
    }
    if (query.expiringWithinDays) {
      parameters.push(query.expiringWithinDays);
      conditions.push(
        `s.trial_ends_at<=now()+($${parameters.length}::int*interval '1 day')`,
      );
    }
    if (query.search?.trim()) {
      parameters.push(`%${query.search.trim()}%`);
      conditions.push(`(
        b.name ILIKE $${parameters.length} OR b.code ILIKE $${parameters.length}
        OR p.name ILIKE $${parameters.length} OR EXISTS(
          SELECT 1 FROM business_users sbu JOIN users su ON su.id=sbu.user_id
          WHERE sbu.business_id=b.id AND sbu.is_owner=true
            AND (su.email ILIKE $${parameters.length} OR concat_ws(' ',su.first_name,su.last_name) ILIKE $${parameters.length})
        )
      )`);
    }
    const where = conditions.join(' AND ');
    const countParameters = [...parameters];
    parameters.push(query.limit, (query.page - 1) * query.limit);
    const [items, countRows, summaryRows] = await Promise.all([
      this.db.query(
        `SELECT s.id,s.business_id "businessId",b.name "businessName",b.code "businessCode",
          b.email "businessEmail",b.phone "businessPhone",s.plan_id "planId",p.name "planName",p.code "planCode",
          s.billing_cycle "billingCycle",s.trial_started_at "trialStartedAt",s.trial_ends_at "trialEndsAt",
          s.grace_period_ends_at "gracePeriodEndsAt",
          greatest(0,ceil(extract(epoch FROM (s.trial_ends_at-now()))/86400))::int "daysRemaining",
          CASE WHEN owner.id IS NULL THEN NULL ELSE jsonb_build_object(
            'id',owner.id,'firstName',owner.first_name,'lastName',owner.last_name,
            'email',owner.email,'phone',owner.phone
          ) END owner
         FROM subscriptions s JOIN businesses b ON b.id=s.business_id
         JOIN subscription_plans p ON p.id=s.plan_id
         LEFT JOIN LATERAL (
           SELECT u.id,u.first_name,u.last_name,u.email,u.phone
           FROM business_users bu JOIN users u ON u.id=bu.user_id
           WHERE bu.business_id=b.id AND bu.is_owner=true AND bu.is_active=true
           ORDER BY bu.created_at LIMIT 1
         ) owner ON true
         WHERE ${where} ORDER BY s.trial_ends_at ASC,b.name ASC
         LIMIT $${parameters.length - 1} OFFSET $${parameters.length}`,
        parameters,
      ),
      this.db.query(
        `SELECT count(*)::int total FROM subscriptions s
         JOIN businesses b ON b.id=s.business_id
         JOIN subscription_plans p ON p.id=s.plan_id WHERE ${where}`,
        countParameters,
      ),
      this.db.query(
        `SELECT count(*)::int "activeTrials",
          count(*) FILTER(WHERE s.trial_ends_at<=now()+interval '3 days')::int "expiringWithin3Days",
          count(*) FILTER(WHERE s.trial_ends_at<=now()+interval '7 days')::int "expiringWithin7Days",
          coalesce(round(avg(extract(epoch FROM (s.trial_ends_at-now()))/86400),1),0) "averageDaysRemaining"
         FROM subscriptions s JOIN businesses b ON b.id=s.business_id
         WHERE s.status='TRIAL_ACTIVE' AND s.trial_ends_at>now()
           AND b.status='APPROVED' AND b.deleted_at IS NULL`,
      ),
    ]);
    const total = Number(countRows[0]?.total ?? 0);
    const summary = summaryRows[0] ?? {};
    return {
      items,
      meta: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit),
      },
      summary: {
        activeTrials: Number(summary.activeTrials ?? 0),
        expiringWithin3Days: Number(summary.expiringWithin3Days ?? 0),
        expiringWithin7Days: Number(summary.expiringWithin7Days ?? 0),
        averageDaysRemaining: Number(summary.averageDaysRemaining ?? 0),
      },
    };
  }
  async grantPlanToTrial(
    subscriptionId: string,
    dto: PlatformTrialGrantDto,
    adminId: string,
  ) {
    const result = await this.db.transaction(async (manager) => {
      const subscriptionRepository = manager.getRepository(Subscription);
      const trial = await subscriptionRepository.findOne({
        where: { id: subscriptionId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!trial) throw new NotFoundException('Trial subscription not found');
      if (trial.status !== SubscriptionStatus.TRIAL_ACTIVE)
        throw new ConflictException(
          'The selected subscription is not an active trial',
        );
      const businessIsApproved = await manager
        .getRepository(Business)
        .existsBy({ id: trial.businessId, status: BusinessStatus.APPROVED });
      if (!businessIsApproved)
        throw new ConflictException(
          'The business is not approved for subscription access',
        );
      const plan = await manager
        .getRepository(SubscriptionPlan)
        .findOneBy({ id: dto.planId, isActive: true });
      if (!plan) throw new BadRequestException('Selected plan is unavailable');

      const now = new Date();
      const oldTrialEnd = trial.trialEndsAt;
      trial.status = SubscriptionStatus.TRIAL_EXPIRED;
      trial.trialEndsAt = now;
      trial.expiresAt = now;
      trial.gracePeriodEndsAt = now;
      trial.cancellationReason = `Plan granted by platform administrator: ${dto.reason.trim()}`;
      await subscriptionRepository.save(trial);

      const subscription = await subscriptionRepository.save(
        subscriptionRepository.create({
          businessId: trial.businessId,
          planId: plan.id,
          billingCycle: dto.billingCycle,
          status: SubscriptionStatus.ACTIVE,
          startsAt: now,
          expiresAt: this.addPeriod(now, dto.billingCycle),
          isTrial: false,
          trialStartedAt: null,
          trialEndsAt: null,
          gracePeriodEndsAt: null,
          approvedAt: now,
          approvedBy: adminId,
        }),
      );
      await this.audit.record(
        {
          businessId: trial.businessId,
          userId: adminId,
          action: 'TRIAL_PLAN_GRANTED_BY_PLATFORM',
          module: 'Subscriptions',
          entityType: 'Subscription',
          entityId: subscription.id,
          eventCategory: 'CONFIGURATION',
          oldValues: {
            trialSubscriptionId: trial.id,
            planId: trial.planId,
            trialEndsAt: oldTrialEnd,
          },
          newValues: {
            planId: plan.id,
            billingCycle: dto.billingCycle,
            status: SubscriptionStatus.ACTIVE,
            expiresAt: subscription.expiresAt,
          },
          reason: dto.reason.trim(),
        },
        manager,
      );
      return { trial, subscription, plan };
    });
    await this.notifyPayment(
      result.subscription.businessId,
      result.subscription.id,
      'SUBSCRIPTION_GRANTED_BY_PLATFORM',
      'Your GrillQ plan is now active',
      `The ${result.plan.name} plan was activated by the platform administrator until ${result.subscription.expiresAt?.toLocaleDateString('en-TZ')}.`,
      'OWNER',
    ).catch(() => undefined);
    return result;
  }
  async endTrialNow(subscriptionId: string, dto: EndTrialDto, adminId: string) {
    const trial = await this.db.transaction(async (manager) => {
      const repository = manager.getRepository(Subscription);
      const subscription = await repository.findOne({
        where: { id: subscriptionId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!subscription)
        throw new NotFoundException('Trial subscription not found');
      if (subscription.status !== SubscriptionStatus.TRIAL_ACTIVE)
        throw new ConflictException(
          'The selected subscription is not an active trial',
        );
      const now = new Date();
      const previousEnd = subscription.trialEndsAt;
      subscription.status = SubscriptionStatus.TRIAL_EXPIRED;
      subscription.trialEndsAt = now;
      subscription.expiresAt = now;
      subscription.gracePeriodEndsAt = now;
      subscription.cancellationReason = dto.reason.trim();
      await repository.save(subscription);
      await this.audit.record(
        {
          businessId: subscription.businessId,
          userId: adminId,
          action: 'TRIAL_ENDED_BY_PLATFORM',
          module: 'Subscriptions',
          entityType: 'Subscription',
          entityId: subscription.id,
          eventCategory: 'CONFIGURATION',
          oldValues: {
            status: SubscriptionStatus.TRIAL_ACTIVE,
            trialEndsAt: previousEnd,
          },
          newValues: {
            status: SubscriptionStatus.TRIAL_EXPIRED,
            trialEndsAt: now,
            gracePeriodEndsAt: now,
          },
          reason: dto.reason.trim(),
        },
        manager,
      );
      return subscription;
    });
    await this.notifyPayment(
      trial.businessId,
      trial.id,
      'TRIAL_ENDED_BY_PLATFORM',
      'Your GrillQ trial has ended',
      'Your trial access was ended by the platform administrator. Select a subscription plan to continue using GrillQ.',
      'OWNER',
    ).catch(() => undefined);
    return trial;
  }
  async getPlan(id: string) {
    const p = await this.plans.findOneBy({ id });
    if (!p) throw new NotFoundException('Subscription plan not found');
    return p;
  }
  async updatePlan(id: string, dto: PlanDto, adminId: string) {
    const plan = await this.getPlan(id);
    const code = dto.code.toUpperCase();
    const duplicate = await this.plans.findOneBy({ code });
    if (duplicate && duplicate.id !== id)
      throw new ConflictException('Plan code already exists');
    Object.assign(plan, dto, { code });
    const saved = await this.plans.save(plan);
    await this.audit.record({
      userId: adminId,
      action: 'SUBSCRIPTION_PLAN_UPDATED',
      entityType: 'SubscriptionPlan',
      entityId: id,
    });
    return saved;
  }
  async planStatus(id: string, isActive: boolean, adminId: string) {
    await this.getPlan(id);
    await this.plans.update(id, { isActive });
    await this.audit.record({
      userId: adminId,
      action: isActive
        ? 'SUBSCRIPTION_PLAN_ACTIVATED'
        : 'SUBSCRIPTION_PLAN_DEACTIVATED',
      entityType: 'SubscriptionPlan',
      entityId: id,
    });
    return this.getPlan(id);
  }
  async current(businessId: string) {
    return this.subscriptions.findOne({
      where: { businessId },
      relations: { plan: true },
      order: { createdAt: 'DESC' },
    });
  }
  history(businessId: string) {
    return this.subscriptions.find({
      where: { businessId },
      relations: { plan: true },
      order: { createdAt: 'DESC' },
    });
  }
  async create(businessId: string, dto: CreateSubscriptionDto, userId: string) {
    const plan = await this.getPlan(dto.planId);
    const existing = await this.current(businessId);
    if (
      existing &&
      [SubscriptionStatus.ACTIVE, SubscriptionStatus.TRIAL_ACTIVE].includes(
        existing.status,
      )
    )
      throw new ConflictException(
        'Business already has a current subscription',
      );
    const start = new Date(dto.startsAt);
    const expiry = dto.expiresAt
      ? new Date(dto.expiresAt)
      : this.addPeriod(start, plan.billingPeriod);
    const s = await this.subscriptions.save(
      this.subscriptions.create({
        businessId,
        planId: plan.id,
        status: dto.status,
        startsAt: start,
        expiresAt: expiry,
        billingCycle: plan.billingPeriod,
        isTrial: dto.status === SubscriptionStatus.TRIAL_ACTIVE,
        trialStartedAt:
          dto.status === SubscriptionStatus.TRIAL_ACTIVE ? start : null,
        trialEndsAt:
          dto.status === SubscriptionStatus.TRIAL_ACTIVE ? expiry : null,
      }),
    );
    await this.audit.record({
      businessId,
      userId,
      action: 'SUBSCRIPTION_CREATED',
      entityType: 'Subscription',
      entityId: s.id,
    });
    return s;
  }
  async update(id: string, dto: CreateSubscriptionDto) {
    const s = await this.subscriptions.findOneBy({ id });
    if (!s) throw new NotFoundException('Subscription not found');
    Object.assign(s, {
      planId: dto.planId,
      status: dto.status,
      startsAt: new Date(dto.startsAt),
      ...(dto.expiresAt ? { expiresAt: new Date(dto.expiresAt) } : {}),
    });
    return this.subscriptions.save(s);
  }
  async renew(id: string, dto: RenewDto, userId: string) {
    return this.db.transaction(async (m) => {
      const repo = m.getRepository(Subscription);
      const s = await repo.findOne({
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!s) throw new NotFoundException('Subscription not found');
      const plan = await m
        .getRepository(SubscriptionPlan)
        .findOneByOrFail({ id: dto.planId, isActive: true });
      const start =
        s.expiresAt && s.expiresAt > new Date() ? s.expiresAt : new Date();
      s.planId = plan.id;
      s.startsAt = start;
      s.expiresAt = this.addPeriod(start, plan.billingPeriod);
      s.status = SubscriptionStatus.ACTIVE;
      s.cancelledAt = null;
      s.cancellationReason = null;
      await repo.save(s);
      if (dto.payment)
        await m.getRepository(SubscriptionPayment).save(
          m.getRepository(SubscriptionPayment).create({
            ...dto.payment,
            amount: String(dto.payment.amount),
            paidAt: new Date(dto.payment.paidAt),
            subscriptionId: s.id,
            recordedBy: userId,
          }),
        );
      await m.getRepository('audit_logs').insert({
        business_id: s.businessId,
        user_id: userId,
        action: 'SUBSCRIPTION_RENEWED',
        entity_type: 'Subscription',
        entity_id: s.id,
      });
      return s;
    });
  }
  async cancel(id: string, dto: CancelDto, userId: string) {
    const s = await this.subscriptions.findOneBy({ id });
    if (!s) throw new NotFoundException('Subscription not found');
    s.status = SubscriptionStatus.EXPIRED;
    s.cancelledAt = new Date();
    s.cancellationReason = dto.reason;
    await this.subscriptions.save(s);
    await this.audit.record({
      businessId: s.businessId,
      userId,
      action: 'SUBSCRIPTION_CANCELLED',
      entityType: 'Subscription',
      entityId: id,
    });
    return s;
  }
  async addPayment(id: string, dto: PaymentDto, userId: string) {
    if (!(await this.subscriptions.existsBy({ id })))
      throw new NotFoundException('Subscription not found');
    const p = await this.payments.save(
      this.payments.create({
        ...dto,
        amount: String(dto.amount),
        paidAt: new Date(dto.paidAt),
        subscriptionId: id,
        recordedBy: userId,
      }),
    );
    await this.audit.record({
      userId,
      action: 'SUBSCRIPTION_PAYMENT_RECORDED',
      entityType: 'SubscriptionPayment',
      entityId: p.id,
    });
    return p;
  }
  paymentsFor(id: string) {
    return this.payments.find({
      where: { subscriptionId: id },
      order: { paidAt: 'DESC' },
    });
  }
  private addPeriod(date: Date, period: BillingPeriod) {
    const d = new Date(date);
    if (period === BillingPeriod.MONTHLY) d.setUTCMonth(d.getUTCMonth() + 1);
    else d.setUTCFullYear(d.getUTCFullYear() + 1);
    return d;
  }
  async assertBranchCapacity(manager: EntityManager, businessId: string) {
    // Serialize branch capacity changes for the same business, including
    // concurrent requests that would each otherwise see the same count.
    await manager.query('SELECT id FROM businesses WHERE id=$1 FOR UPDATE', [businessId]);
    const s = await manager.getRepository(Subscription).findOne({
      where: { businessId },
      order: { createdAt: 'DESC' },
      lock: { mode: 'pessimistic_read' },
    });
    const endsAt = s?.status === SubscriptionStatus.TRIAL_ACTIVE
      ? s.trialEndsAt
      : s?.expiresAt;
    if (
      !s ||
      ![SubscriptionStatus.ACTIVE, SubscriptionStatus.TRIAL_ACTIVE].includes(
        s.status,
      ) ||
      !endsAt ||
      endsAt <= new Date()
    )
      throw new ConflictException('Usable subscription required');
    // Lock the subscription without an outer join, then load its plan.
    s.plan = await manager.getRepository(SubscriptionPlan).findOneByOrFail({ id: s.planId });
    if (s.plan.maximumBranches !== null) {
      const count = await manager.query(
        `SELECT count(*)::int count FROM branches WHERE business_id=$1 AND status='ACTIVE' AND deleted_at IS NULL`,
        [businessId],
      );
      if (count[0].count >= s.plan.maximumBranches)
        throw new ConflictException('Subscription Branch limit reached');
    }
    return s;
  }
}
