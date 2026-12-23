import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as argon2 from 'argon2';
import { InjectRepository } from '@nestjs/typeorm';
import { createHash, randomBytes } from 'node:crypto';
import { DataSource, Repository } from 'typeorm';
import type { AuthUser } from '../../common/interfaces/auth-user.interface.js';
import { AuditLog } from '../audit/entities/audit-log.entity.js';
import { AccountActivationToken } from '../auth/entities/security-token.entities.js';
import { User } from '../auth/entities/user.entity.js';
import { Branch, BranchStatus } from '../branches/entities/branch.entity.js';
import { EmailService } from '../email/email.service.js';
import { activationTemplate } from '../email/templates/email.templates.js';
import { StockLocationsService } from '../stock-locations/stock-locations.service.js';
import {
  BillingPeriod,
  Subscription,
  SubscriptionPlan,
  SubscriptionStatus,
} from '../subscriptions/entities/subscription.entities.js';
import type {
  BusinessDto,
  BusinessQueryDto,
  InviteMemberDto,
  OnboardDto,
  PublicBusinessRegistrationDto,
  PlatformBusinessUpdateDto,
} from './dto/business.dto.js';
import { Business, BusinessStatus } from './entities/business.entity.js';
import { BusinessUser } from './entities/business-user.entity.js';
import { seedDefaultChart } from '../accounting/default-chart.js';
import { ensureStandardAuthorization } from '../roles/standard-authorization.js';
const sha = (v: string) => createHash('sha256').update(v).digest('hex');
@Injectable()
export class BusinessesService {
  constructor(
    private db: DataSource,
    @InjectRepository(Business) private businesses: Repository<Business>,
    @InjectRepository(BusinessUser) private members: Repository<BusinessUser>,
    @InjectRepository(User) private users: Repository<User>,
    @InjectRepository(AccountActivationToken)
    private activations: Repository<AccountActivationToken>,
    private locations: StockLocationsService,
    private email: EmailService,
  ) {}
  private async notifyLifecycle(
    businessId: string,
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
           VALUES($1,$2,$3,'INFO',$4,$5,'Business',$1,$6,$7) ON CONFLICT DO NOTHING RETURNING id`,
          [
            businessId,
            recipient.id,
            eventType,
            title,
            message,
            audience === 'PLATFORM'
              ? `/platform/businesses/${businessId}`
              : '/awaiting-approval',
            `${eventType}:${businessId}:${recipient.id}`,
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
  async publicRegister(dto: PublicBusinessRegistrationDto) {
    const ownerEmail = dto.owner.email.trim().toLowerCase();
    const result = await this.db.transaction(async (m) => {
      const plan = await m.getRepository(SubscriptionPlan).findOneBy({
        id: dto.subscription.planId,
        isActive: true,
      });
      if (!plan)
        throw new BadRequestException(
          'Selected subscription plan is unavailable',
        );
      const price =
        dto.subscription.billingCycle === BillingPeriod.MONTHLY
          ? (plan.monthlyPrice ??
            (plan.billingPeriod === BillingPeriod.MONTHLY ? plan.price : null))
          : (plan.annualPrice ??
            (plan.billingPeriod === BillingPeriod.ANNUAL ? plan.price : null));
      if (price === null)
        throw new BadRequestException('Selected billing cycle is unavailable');
      if (await m.getRepository(User).existsBy({ email: ownerEmail }))
        throw new ConflictException(
          'Unable to complete registration with the supplied details',
        );
      if (
        dto.business.registrationNumber &&
        (await m.getRepository(Business).existsBy({
          registrationNumber: dto.business.registrationNumber.trim(),
        }))
      )
        throw new ConflictException(
          'Unable to complete registration with the supplied details',
        );

      const codeBase =
        dto.business.name
          .replace(/[^A-Za-z0-9]/g, '')
          .slice(0, 12)
          .toUpperCase() || 'GRILLQ';
      const businessRepo = m.getRepository(Business);
      const business = await businessRepo.save(
        businessRepo.create({
          name: dto.business.name.trim(),
          code: `${codeBase}-${randomBytes(3).toString('hex').toUpperCase()}`,
          registrationNumber: dto.business.registrationNumber?.trim() || null,
          tin: dto.business.tinNumber?.trim() || null,
          email: dto.business.email.trim().toLowerCase(),
          phone: dto.business.phone.trim(),
          address: dto.business.address.trim(),
          region: dto.business.country.toUpperCase(),
          status: BusinessStatus.PENDING_APPROVAL,
        }),
      );
      const userRepo = m.getRepository(User);
      const owner = await userRepo.save(
        userRepo.create({
          firstName: dto.owner.firstName.trim(),
          lastName: dto.owner.lastName.trim(),
          email: ownerEmail,
          phone: dto.owner.phone.trim(),
          passwordHash: await argon2.hash(dto.owner.password),
          emailVerifiedAt: new Date(),
          mfaEnabled: true,
        }),
      );
      const membershipRepo = m.getRepository(BusinessUser);
      const membership = await membershipRepo.save(
        membershipRepo.create({
          businessId: business.id,
          userId: owner.id,
          isOwner: true,
        }),
      );
      const branch = await m.getRepository(Branch).save(
        m.getRepository(Branch).create({
          businessId: business.id,
          code: 'MAIN',
          name: 'Main Branch',
          address: business.address,
          isMainBranch: true,
          status: BranchStatus.ACTIVE,
        }),
      );
      membership.defaultBranchId = branch.id;
      await membershipRepo.save(membership);
      await this.locations.createDefaults(m, business.id, branch.id);
      await ensureStandardAuthorization(m, business.id, owner.id);
      await m.query(
        `INSERT INTO user_roles(business_user_id,role_id,assigned_by)
         SELECT $2,r.id,$3 FROM roles r WHERE r.business_id=$1 AND r.code='OWNER'`,
        [business.id, membership.id, owner.id],
      );
      const subscription = await m.getRepository(Subscription).save(
        m.getRepository(Subscription).create({
          businessId: business.id,
          planId: plan.id,
          billingCycle: dto.subscription.billingCycle as BillingPeriod,
          status: SubscriptionStatus.PENDING_BUSINESS_APPROVAL,
          isTrial: true,
          startsAt: null,
          expiresAt: null,
          trialStartedAt: null,
          trialEndsAt: null,
        }),
      );
      await seedDefaultChart(m, business.id);
      await m.getRepository(AuditLog).save(
        m.getRepository(AuditLog).create({
          businessId: business.id,
          branchId: branch.id,
          userId: owner.id,
          action: 'BUSINESS_REGISTRATION_SUBMITTED',
          entityType: 'Business',
          entityId: business.id,
        }),
      );
      return { business, owner, subscription };
    });
    await Promise.allSettled([
      this.notifyLifecycle(
        result.business.id,
        'BUSINESS_REGISTRATION_SUBMITTED',
        'New GrillQ business registration',
        `${result.business.name} is awaiting platform review.`,
        'PLATFORM',
      ),
      this.notifyLifecycle(
        result.business.id,
        'BUSINESS_REGISTRATION_RECEIVED',
        'Registration received',
        'Your GrillQ business registration is awaiting review. Your trial has not started yet.',
        'OWNER',
      ),
    ]);
    return {
      message: 'Business registration submitted successfully.',
      businessId: result.business.id,
      businessStatus: result.business.status,
      subscriptionStatus: result.subscription.status,
      requiresMfaVerification: true,
    };
  }
  async registerLegacy(user: AuthUser, dto: OnboardDto) {
    const result = await this.onboard(user.sub, dto);
    await this.businesses.update(
      { id: result.business.id },
      { status: BusinessStatus.PENDING_APPROVAL },
    );
    return { ...result, approvalStatus: 'PENDING_APPROVAL' };
  }
  async onboard(adminId: string, dto: OnboardDto) {
    let activation: { email: string; business: string; raw: string } | null =
      null;
    const result = await this.db.transaction(async (m) => {
      const businessRepo = m.getRepository(Business);
      const code = dto.business.code.toUpperCase();
      if (await businessRepo.existsBy({ code }))
        throw new ConflictException('Business code already exists');
      const plan = await m
        .getRepository(SubscriptionPlan)
        .findOneBy({ id: dto.subscription.planId, isActive: true });
      if (!plan)
        throw new NotFoundException('Active subscription plan not found');
      const business = await businessRepo.save(
        businessRepo.create({ ...dto.business, code }),
      );
      const email = dto.owner.email.trim().toLowerCase();
      let owner = await m.getRepository(User).findOneBy({ email });
      if (owner && !owner.isActive)
        throw new ConflictException('Owner account is inactive');
      if (!owner) {
        owner = await m
          .getRepository(User)
          .save(
            m
              .getRepository(User)
              .create({ ...dto.owner, email, passwordHash: null }),
          );
        const raw = randomBytes(32).toString('base64url');
        await m.getRepository(AccountActivationToken).save(
          m.getRepository(AccountActivationToken).create({
            userId: owner.id,
            tokenHash: sha(raw),
            expiresAt: new Date(
              Date.now() +
                Number(process.env.ACCOUNT_ACTIVATION_EXPIRES_IN_HOURS ?? 24) *
                  3600000,
            ),
          }),
        );
        activation = { email, business: business.name, raw };
      }
      const membership = await m.getRepository(BusinessUser).save(
        m.getRepository(BusinessUser).create({
          businessId: business.id,
          userId: owner.id,
          isOwner: true,
        }),
      );
      const branch = await m.getRepository(Branch).save(
        m.getRepository(Branch).create({
          ...dto.branch,
          businessId: business.id,
          code: dto.branch.code.toUpperCase(),
          isMainBranch: true,
          status: BranchStatus.ACTIVE,
        }),
      );
      if (dto.createDefaultLocations !== false)
        await this.locations.createDefaults(m, business.id, branch.id);
      membership.defaultBranchId = branch.id;
      await m.getRepository(BusinessUser).save(membership);
      await ensureStandardAuthorization(m, business.id, owner.id);
      await m.query(
        `INSERT INTO user_roles(business_user_id,role_id,assigned_by)
         SELECT $2,r.id,$3 FROM roles r WHERE r.business_id=$1 AND r.code='OWNER'
         ON CONFLICT DO NOTHING`,
        [business.id, membership.id, adminId],
      );
      const start = new Date();
      const trial = dto.subscription.startTrial && plan.trialDays > 0;
      const expiry = new Date(start);
      if (trial) expiry.setUTCDate(expiry.getUTCDate() + plan.trialDays);
      else if (plan.billingPeriod === BillingPeriod.MONTHLY)
        expiry.setUTCMonth(expiry.getUTCMonth() + 1);
      else expiry.setUTCFullYear(expiry.getUTCFullYear() + 1);
      const subscription = await m.getRepository(Subscription).save(
        m.getRepository(Subscription).create({
          businessId: business.id,
          planId: plan.id,
          status: trial
            ? SubscriptionStatus.TRIAL_ACTIVE
            : SubscriptionStatus.ACTIVE,
          billingCycle: plan.billingPeriod,
          isTrial: trial,
          trialStartedAt: trial ? start : null,
          startsAt: start,
          expiresAt: expiry,
          trialEndsAt: trial ? expiry : null,
        }),
      );
      await seedDefaultChart(m, business.id);
      await m.getRepository(AuditLog).save(
        m.getRepository(AuditLog).create({
          businessId: business.id,
          branchId: branch.id,
          userId: adminId,
          action: 'BUSINESS_CREATED',
          entityType: 'Business',
          entityId: business.id,
        }),
      );
      return {
        business,
        owner: { id: owner.id, email: owner.email },
        membership,
        branch,
        subscription,
      };
    });
    if (activation) {
      const a = activation as { email: string; business: string; raw: string };
      await this.email.send(
        a.email,
        activationTemplate(
          a.business,
          `${process.env.FRONTEND_URL}/activate-account?token=${a.raw}`,
          Number(process.env.ACCOUNT_ACTIVATION_EXPIRES_IN_HOURS ?? 24),
        ),
      );
    }
    return result;
  }
  async list(user: AuthUser, q: BusinessQueryDto) {
    if (user.platformRole === 'PLATFORM_ADMIN') {
      const conditions = ['b.deleted_at IS NULL'];
      const parameters: unknown[] = [];
      if (q.status) {
        parameters.push(q.status);
        conditions.push(`b.status=$${parameters.length}`);
      }
      if (q.search?.trim()) {
        parameters.push(`%${q.search.trim()}%`);
        conditions.push(`(b.name ILIKE $${parameters.length} OR b.code ILIKE $${parameters.length} OR b.email ILIKE $${parameters.length} OR EXISTS(
          SELECT 1 FROM business_users sbu JOIN users su ON su.id=sbu.user_id
          WHERE sbu.business_id=b.id AND sbu.is_owner=true AND (su.email ILIKE $${parameters.length} OR su.first_name ILIKE $${parameters.length} OR su.last_name ILIKE $${parameters.length})
        ))`);
      }
      const where = conditions.join(' AND ');
      const countParameters = [...parameters];
      parameters.push(q.limit, (q.page - 1) * q.limit);
      const [items, countRows] = await Promise.all([
        this.db.query(
          `SELECT b.id,b.name,b.code,b.email,b.phone,b.address,b.city,b.region,b.registration_number "registrationNumber",b.tin,b.vrn,
             b.currency_code "currencyCode",b.timezone,b.status,b.created_at "createdAt",b.updated_at "updatedAt",
             CASE WHEN owner.id IS NULL THEN NULL ELSE jsonb_build_object('id',owner.id,'firstName',owner.first_name,'lastName',owner.last_name,'email',owner.email,'phone',owner.phone) END owner,
             CASE WHEN sub.id IS NULL THEN NULL ELSE jsonb_build_object(
               'id',sub.id,'planId',sub.plan_id,'planName',sub.plan_name,'planCode',sub.plan_code,'status',sub.status,
               'billingCycle',sub.billing_cycle,'isTrial',sub.is_trial,'startsAt',sub.starts_at,'expiresAt',sub.expires_at,
               'trialStartedAt',sub.trial_started_at,'trialEndsAt',sub.trial_ends_at,'monthlyPrice',sub.monthly_price,
               'annualPrice',sub.annual_price,'trialDays',sub.trial_days
             ) END subscription
           FROM businesses b
           LEFT JOIN LATERAL (
             SELECT u.id,u.first_name,u.last_name,u.email,u.phone FROM business_users bu
             JOIN users u ON u.id=bu.user_id WHERE bu.business_id=b.id AND bu.is_owner=true ORDER BY bu.created_at LIMIT 1
           ) owner ON true
           LEFT JOIN LATERAL (
             SELECT s.id,s.plan_id,s.status,s.billing_cycle,s.is_trial,s.starts_at,s.expires_at,s.trial_started_at,s.trial_ends_at,
                    p.name plan_name,p.code plan_code,p.monthly_price,p.annual_price,p.trial_days
             FROM subscriptions s JOIN subscription_plans p ON p.id=s.plan_id WHERE s.business_id=b.id ORDER BY s.created_at DESC LIMIT 1
           ) sub ON true
           WHERE ${where} ORDER BY b.name ${q.sortOrder} LIMIT $${parameters.length - 1} OFFSET $${parameters.length}`,
          parameters,
        ),
        this.db.query(`SELECT count(*)::int total FROM businesses b WHERE ${where}`, countParameters),
      ]);
      const total = Number(countRows[0]?.total ?? 0);
      return {
        items,
        meta: {
          page: q.page,
          limit: q.limit,
          total,
          totalPages: Math.ceil(total / q.limit),
        },
      };
    }
    return this.businesses
      .createQueryBuilder('b')
      .innerJoin(
        BusinessUser,
        'm',
        'm.business_id=b.id AND m.user_id=:userId AND m.is_active=true',
        { userId: user.sub },
      )
      .take(q.limit)
      .skip((q.page - 1) * q.limit)
      .getManyAndCount();
  }
  async get(user: AuthUser, id: string) {
    if (
      user.platformRole !== 'PLATFORM_ADMIN' &&
      !(await this.members.existsBy({
        businessId: id,
        userId: user.sub,
        isActive: true,
      }))
    )
      throw new NotFoundException('Business not found');
    const b = await this.businesses.findOneBy({ id });
    if (!b) throw new NotFoundException('Business not found');
    return b;
  }
  current(user: AuthUser) {
    if (!user.businessId)
      throw new ForbiddenException('Select a Business context');
    return this.get(user, user.businessId);
  }
  async update(user: AuthUser, id: string, dto: BusinessDto) {
    const b = await this.get(user, id);
    if (user.platformRole !== 'PLATFORM_ADMIN' && !user.isBusinessOwner)
      throw new ForbiddenException();
    const { code: _, ...safe } = dto;
    Object.assign(b, safe);
    return this.businesses.save(b);
  }
  async updatePlatform(id: string, dto: PlatformBusinessUpdateDto, adminId: string) {
    return this.db.transaction(async (manager) => {
      const repo = manager.getRepository(Business);
      const business = await repo.findOne({ where: { id }, lock: { mode: 'pessimistic_write' } });
      if (!business) throw new NotFoundException('Business not found');
      const previous = {
        name: business.name, legalName: business.legalName, registrationNumber: business.registrationNumber,
        tin: business.tin, vrn: business.vrn, email: business.email, phone: business.phone,
        address: business.address, city: business.city, region: business.region,
      };
      const allowed = ['name', 'legalName', 'registrationNumber', 'tin', 'vrn', 'email', 'phone', 'address', 'city', 'region', 'currencyCode', 'timezone'] as const;
      for (const field of allowed) if (dto[field] !== undefined) (business[field] as unknown) = dto[field];
      const saved = await repo.save(business);
      const next = Object.fromEntries(Object.keys(previous).map((key) => [key, (saved as unknown as Record<string, unknown>)[key]]));
      await manager.getRepository(AuditLog).save(manager.getRepository(AuditLog).create({ businessId: id, userId: adminId, action: 'BUSINESS_UPDATED_BY_PLATFORM_ADMIN', module: 'Businesses', entityType: 'Business', entityId: id, oldValues: previous, newValues: next }));
      return saved;
    });
  }
  async removePlatform(id: string, adminId: string) {
    return this.db.transaction(async (manager) => {
      const repo = manager.getRepository(Business);
      const business = await repo.findOne({ where: { id }, lock: { mode: 'pessimistic_write' } });
      if (!business) throw new NotFoundException('Business not found');
      await repo.softRemove(business);
      await manager.getRepository(AuditLog).save(manager.getRepository(AuditLog).create({ businessId: id, userId: adminId, action: 'BUSINESS_REMOVED_BY_PLATFORM_ADMIN', module: 'Businesses', entityType: 'Business', entityId: id, reason: 'Removed by platform administrator' }));
      return { id, removed: true };
    });
  }
  async status(id: string, status: BusinessStatus, adminId: string) {
    return this.db.transaction(async (manager) => {
      const business = await manager
        .getRepository(Business)
        .findOne({ where: { id }, lock: { mode: 'pessimistic_write' } });
      if (!business) throw new NotFoundException('Business not found');
      const validTransition =
        (business.status === BusinessStatus.APPROVED &&
          status === BusinessStatus.SUSPENDED) ||
        (business.status === BusinessStatus.SUSPENDED &&
          status === BusinessStatus.APPROVED);
      if (!validTransition)
        throw new ConflictException(
          'Use the dedicated approval or rejection endpoint for this status transition',
        );
      const previous = business.status;
      business.status = status;
      await manager.getRepository(Business).save(business);
      await manager.getRepository(AuditLog).save(
        manager.getRepository(AuditLog).create({
          businessId: id,
          userId: adminId,
          action:
            status === BusinessStatus.SUSPENDED
              ? 'BUSINESS_SUSPENDED'
              : 'BUSINESS_REACTIVATED',
          entityType: 'Business',
          entityId: id,
          oldValues: { status: previous },
          newValues: { status },
        }),
      );
      return business;
    });
  }
  async accessStatus(user: AuthUser) {
    const businessId =
      user.businessId ??
      (
        await this.members.findOne({
          where: { userId: user.sub, isActive: true },
          order: { createdAt: 'ASC' },
        })
      )?.businessId;
    if (!businessId) throw new ForbiddenException('Business context required');
    const business = await this.businesses.findOneBy({ id: businessId });
    if (!business) throw new NotFoundException('Business not found');
    const subscription = await this.db.getRepository(Subscription).findOne({
      where: { businessId },
      relations: { plan: true },
      order: { createdAt: 'DESC' },
    });
    const now = new Date();
    if (
      subscription?.status === SubscriptionStatus.TRIAL_ACTIVE &&
      subscription.trialEndsAt &&
      subscription.trialEndsAt <= now
    ) {
      subscription.status = SubscriptionStatus.TRIAL_EXPIRED;
      await this.db.getRepository(Subscription).save(subscription);
    } else if (
      subscription?.status === SubscriptionStatus.ACTIVE &&
      subscription.expiresAt &&
      subscription.expiresAt <= now
    ) {
      subscription.status = SubscriptionStatus.EXPIRED;
      await this.db.getRepository(Subscription).save(subscription);
    }
    let requiredAction: string | null = null;
    if (business.status === BusinessStatus.PENDING_APPROVAL)
      requiredAction = 'AWAIT_BUSINESS_APPROVAL';
    else if (business.status === BusinessStatus.REJECTED)
      requiredAction = 'BUSINESS_REJECTED';
    else if (business.status === BusinessStatus.SUSPENDED)
      requiredAction = 'CONTACT_PLATFORM_ADMIN';
    else if (
      !subscription ||
      [SubscriptionStatus.TRIAL_EXPIRED, SubscriptionStatus.EXPIRED].includes(
        subscription.status,
      )
    )
      requiredAction = 'SELECT_SUBSCRIPTION';
    else if (subscription.status === SubscriptionStatus.PAYMENT_PENDING)
      requiredAction = 'AWAIT_PAYMENT_APPROVAL';
    else if (subscription.status === SubscriptionStatus.REJECTED)
      requiredAction = 'PAYMENT_REJECTED';
    const accessAllowed =
      business.status === BusinessStatus.APPROVED &&
      !!subscription &&
      [SubscriptionStatus.TRIAL_ACTIVE, SubscriptionStatus.ACTIVE].includes(
        subscription.status,
      );
    const end = subscription?.trialEndsAt ?? subscription?.expiresAt ?? null;
    return {
      businessStatus: business.status,
      subscriptionStatus: subscription?.status ?? null,
      accessAllowed,
      trialEndsAt: subscription?.trialEndsAt ?? null,
      daysRemaining: end
        ? Math.max(0, Math.ceil((end.getTime() - now.getTime()) / 86400000))
        : null,
      requiredAction,
      rejectionReason:
        business.rejectionReason ?? subscription?.cancellationReason ?? null,
      plan: subscription?.plan
        ? {
            id: subscription.plan.id,
            name: subscription.plan.name,
            billingCycle: subscription.billingCycle,
          }
        : null,
      createdAt: business.createdAt,
    };
  }
  async platformDetail(id: string) {
    const rows = await this.db.query(
      `SELECT b.*,u.first_name owner_first_name,u.last_name owner_last_name,u.email owner_email,u.phone owner_phone,
              s.id subscription_id,s.status subscription_status,s.billing_cycle,s.is_trial,s.starts_at,s.expires_at,s.trial_started_at,s.trial_ends_at,
              p.name plan_name,p.code plan_code,p.id plan_id,p.monthly_price,p.annual_price,p.trial_days
       FROM businesses b JOIN business_users bu ON bu.business_id=b.id AND bu.is_owner=true
       JOIN users u ON u.id=bu.user_id LEFT JOIN subscriptions s ON s.business_id=b.id
       LEFT JOIN subscription_plans p ON p.id=s.plan_id WHERE b.id=$1 ORDER BY s.created_at DESC LIMIT 1`,
      [id],
    );
    if (!rows[0]) throw new NotFoundException('Business not found');
    return rows[0];
  }
  async approveBusiness(id: string, adminId: string) {
    const result = await this.db.transaction(async (m) => {
      const business = await m
        .getRepository(Business)
        .findOne({ where: { id }, lock: { mode: 'pessimistic_write' } });
      if (!business) throw new NotFoundException('Business not found');
      if (business.status === BusinessStatus.APPROVED)
        return this.platformDetail(id);
      if (business.status !== BusinessStatus.PENDING_APPROVAL)
        throw new ConflictException('Business is not pending approval');
      if (business.trialConsumed)
        throw new ConflictException('Free trial has already been consumed');
      const subscription = await m.getRepository(Subscription).findOne({
        where: {
          businessId: id,
          status: SubscriptionStatus.PENDING_BUSINESS_APPROVAL,
        },
        lock: { mode: 'pessimistic_write' },
      });
      if (!subscription)
        throw new ConflictException('Pending subscription not found');
      const now = new Date();
      const trialEnd = new Date(now.getTime() + 14 * 86400000);
      business.status = BusinessStatus.APPROVED;
      business.approvedAt = now;
      business.approvedBy = adminId;
      business.trialConsumed = true;
      subscription.status = SubscriptionStatus.TRIAL_ACTIVE;
      subscription.isTrial = true;
      subscription.startsAt = now;
      subscription.expiresAt = trialEnd;
      subscription.trialStartedAt = now;
      subscription.trialEndsAt = trialEnd;
      subscription.approvedAt = now;
      subscription.approvedBy = adminId;
      await m.getRepository(Business).save(business);
      await m.getRepository(Subscription).save(subscription);
      await m.getRepository(AuditLog).save(
        m.getRepository(AuditLog).create({
          businessId: id,
          userId: adminId,
          action: 'BUSINESS_APPROVED',
          entityType: 'Business',
          entityId: id,
          newValues: { status: business.status },
        }),
      );
      await m.getRepository(AuditLog).save(
        m.getRepository(AuditLog).create({
          businessId: id,
          userId: adminId,
          action: 'TRIAL_ACTIVATED',
          entityType: 'Subscription',
          entityId: subscription.id,
        }),
      );
      return {
        businessStatus: business.status,
        subscriptionStatus: subscription.status,
        trialStartedAt: now,
        trialEndsAt: trialEnd,
      };
    });
    if ('trialEndsAt' in result && result.trialEndsAt)
      await this.notifyLifecycle(
        id,
        'BUSINESS_APPROVED',
        'Your GrillQ business is approved',
        `Your 14-day trial is now active until ${result.trialEndsAt.toISOString()}.`,
        'OWNER',
      ).catch(() => undefined);
    return result;
  }
  async rejectBusiness(id: string, adminId: string, reason: string) {
    const result = await this.db.transaction(async (m) => {
      const business = await m
        .getRepository(Business)
        .findOne({ where: { id }, lock: { mode: 'pessimistic_write' } });
      if (!business) throw new NotFoundException('Business not found');
      if (business.status === BusinessStatus.REJECTED)
        return { businessStatus: business.status };
      if (business.status !== BusinessStatus.PENDING_APPROVAL)
        throw new ConflictException('Business is not pending approval');
      business.status = BusinessStatus.REJECTED;
      business.rejectedAt = new Date();
      business.rejectedBy = adminId;
      business.rejectionReason = reason.trim();
      await m.getRepository(Business).save(business);
      await m.getRepository(AuditLog).save(
        m.getRepository(AuditLog).create({
          businessId: id,
          userId: adminId,
          action: 'BUSINESS_REJECTED',
          entityType: 'Business',
          entityId: id,
          reason: reason.trim(),
        }),
      );
      return {
        businessStatus: business.status,
        rejectionReason: business.rejectionReason,
      };
    });
    if ('rejectionReason' in result)
      await this.notifyLifecycle(
        id,
        'BUSINESS_REJECTED',
        'GrillQ registration needs attention',
        `Your registration was not approved: ${reason.trim()}`,
        'OWNER',
      ).catch(() => undefined);
    return result;
  }
  memberships(user: AuthUser, id: string) {
    return this.get(user, id).then(() =>
      this.members.find({
        where: { businessId: id },
        relations: { user: true },
        order: { createdAt: 'ASC' },
      }),
    );
  }
  async invite(user: AuthUser, businessId: string, dto: InviteMemberDto) {
    if (user.platformRole !== 'PLATFORM_ADMIN' && !user.isBusinessOwner)
      throw new ForbiddenException();
    const email = dto.email.toLowerCase();
    let inviteRaw: string | null = null;
    const member = await this.db.transaction(async (m) => {
      const current = await m.getRepository(Subscription).findOne({
        where: { businessId },
        relations: { plan: true },
        order: { createdAt: 'DESC' },
        lock: { mode: 'pessimistic_read' },
      });
      if (!current) throw new ConflictException('Subscription required');
      if (
        current.plan.maximumUsers !== null &&
        (await m
          .getRepository(BusinessUser)
          .countBy({ businessId, isActive: true })) >= current.plan.maximumUsers
      )
        throw new ConflictException('Subscription user limit reached');
      let target = await m.getRepository(User).findOneBy({ email });
      if (!target) {
        target = await m
          .getRepository(User)
          .save(
            m.getRepository(User).create({ ...dto, email, passwordHash: null }),
          );
        inviteRaw = randomBytes(32).toString('base64url');
        await m.getRepository(AccountActivationToken).save(
          m.getRepository(AccountActivationToken).create({
            userId: target.id,
            tokenHash: sha(inviteRaw),
            expiresAt: new Date(Date.now() + 86400000),
          }),
        );
      }
      if (
        await m
          .getRepository(BusinessUser)
          .existsBy({ businessId, userId: target.id })
      )
        throw new ConflictException('User is already a member');
      return m
        .getRepository(BusinessUser)
        .save(
          m
            .getRepository(BusinessUser)
            .create({ businessId, userId: target.id }),
        );
    });
    if (inviteRaw)
      await this.email.send(
        email,
        activationTemplate(
          (await this.businesses.findOneByOrFail({ id: businessId })).name,
          `${process.env.FRONTEND_URL}/activate-account?token=${inviteRaw}`,
          24,
        ),
      );
    return member;
  }
  async memberStatus(
    actor: AuthUser,
    businessId: string,
    userId: string,
    isActive: boolean,
  ) {
    if (
      actor.platformRole !== 'PLATFORM_ADMIN' &&
      !(actor.businessId === businessId && actor.isBusinessOwner)
    )
      throw new ForbiddenException('Business owner access required');
    const m = await this.members.findOneBy({ businessId, userId });
    if (!m) throw new NotFoundException('Membership not found');
    m.isActive = isActive;
    return this.members.save(m);
  }
  async resendActivation(actor: AuthUser, businessId: string, userId: string) {
    if (
      actor.platformRole !== 'PLATFORM_ADMIN' &&
      !(actor.businessId === businessId && actor.isBusinessOwner)
    )
      throw new ForbiddenException('Business owner access required');
    const m = await this.members.findOne({
      where: { businessId, userId },
      relations: { business: true, user: true },
    });
    if (!m) throw new NotFoundException('Membership not found');
    const raw = randomBytes(32).toString('base64url');
    await this.activations.save(
      this.activations.create({
        userId,
        tokenHash: sha(raw),
        expiresAt: new Date(Date.now() + 86400000),
      }),
    );
    await this.email.send(
      m.user.email,
      activationTemplate(
        m.business.name,
        `${process.env.FRONTEND_URL}/activate-account?token=${raw}`,
        24,
      ),
    );
    return { success: true };
  }
}
