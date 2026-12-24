import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  HttpException,
  Logger,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as argon2 from 'argon2';
import { createHash, randomBytes, randomInt } from 'node:crypto';
import { DataSource, IsNull, MoreThan, Repository } from 'typeorm';
import { AuditService } from '../audit/audit.service.js';
import { Branch, BranchStatus } from '../branches/entities/branch.entity.js';
import { BusinessUser } from '../businesses/entities/business-user.entity.js';
import { EmailService } from '../email/email.service.js';
import {
  loginOtpTemplate,
  passwordChangedTemplate,
  passwordResetTemplate,
} from '../email/templates/email.templates.js';
import {
  Subscription,
  SubscriptionStatus,
} from '../subscriptions/entities/subscription.entities.js';
import type {
  ActivateAccountDto,
  ChangePasswordDto,
  LoginDto,
  MfaVerifyDto,
  ResetPasswordDto,
  SelectContextDto,
} from './dto/auth.dto.js';
import {
  AccountActivationToken,
  MfaChallenge,
  MfaChallengeType,
  PasswordResetToken,
} from './entities/security-token.entities.js';
import { User } from './entities/user.entity.js';
import { TokenService } from './services/token.service.js';
const sha = (v: string) => createHash('sha256').update(v).digest('hex');
const mask = (email: string) => {
  const [a, d] = email.split('@');
  return `${a[0]}***${a.at(-1)}@${d}`;
};
@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  // Reuse one dummy Argon2 hash to keep unknown-account checks comparable to
  // password verification without hashing a fresh value on every failed login.
  private readonly dummyPasswordHash = argon2.hash(randomBytes(32));

  constructor(
    private db: DataSource,
    @InjectRepository(User) private users: Repository<User>,
    @InjectRepository(MfaChallenge)
    private challenges: Repository<MfaChallenge>,
    @InjectRepository(PasswordResetToken)
    private resets: Repository<PasswordResetToken>,
    @InjectRepository(AccountActivationToken)
    private activations: Repository<AccountActivationToken>,
    @InjectRepository(BusinessUser)
    private memberships: Repository<BusinessUser>,
    @InjectRepository(Branch) private branches: Repository<Branch>,
    @InjectRepository(Subscription)
    private subscriptions: Repository<Subscription>,
    private tokens: TokenService,
    private email: EmailService,
    private audit: AuditService,
  ) {}
  async login(dto: LoginDto, ip?: string, agent?: string) {
    const email = dto.email.trim().toLowerCase();
    const user = await this.users
      .createQueryBuilder('u')
      .addSelect('u.passwordHash')
      .where('u.email=:email', { email })
      .andWhere('u.isActive=true')
      .getOne();
    const generic = () =>
      new UnauthorizedException('Invalid email or password');
    if (!user || !user.passwordHash) {
      // Keep unknown-email attempts close in cost to an existing account's
      // Argon2 verification without retaining or exposing the submitted value.
      await argon2.verify(await this.dummyPasswordHash, dto.password);
      await this.audit.record({
        action: 'LOGIN_FAILED',
        entityType: 'User',
        ipAddress: ip ?? null,
        userAgent: agent ?? null,
      });
      throw generic();
    }
    const passwordMatches = await argon2.verify(user.passwordHash, dto.password);
    if (!passwordMatches) {
      const max = Number(process.env.LOGIN_MAX_ATTEMPTS ?? 5);
      user.failedLoginAttempts++;
      if (user.failedLoginAttempts >= max)
        user.lockedUntil = new Date(
          Date.now() + Number(process.env.LOGIN_LOCK_MINUTES ?? 15) * 60000,
        );
      await this.users.save(user);
      await this.audit.record({
        userId: user.id,
        action: 'LOGIN_FAILED',
        entityType: 'User',
        entityId: user.id,
        ipAddress: ip ?? null,
        userAgent: agent ?? null,
      });
      throw generic();
    }
    if (user.lockedUntil && user.lockedUntil > new Date()) {
      await this.audit.record({
        userId: user.id,
        action: 'LOGIN_FAILED',
        entityType: 'User',
        entityId: user.id,
        ipAddress: ip ?? null,
        userAgent: agent ?? null,
      });
      throw generic();
    }
    user.failedLoginAttempts = 0;
    user.lockedUntil = null;
    await this.users.save(user);
    // Interactive sign-in uses password + lockout/rate-limiting controls.
    // Password recovery remains a separate one-time reset-token flow; no
    // additional login OTP is required after successful credentials.
    return this.completeLogin(user, ip, agent);
  }
  private async createChallenge(user: User, ip?: string, agent?: string) {
    await this.challenges.update(
      {
        userId: user.id,
        challengeType: MfaChallengeType.LOGIN,
        usedAt: IsNull(),
        invalidatedAt: IsNull(),
      },
      { invalidatedAt: new Date() },
    );
    const otp = randomInt(0, 1000000).toString().padStart(6, '0');
    const minutes = Number(process.env.MFA_OTP_EXPIRES_IN_MINUTES ?? 10);
    const c = await this.challenges.save(
      this.challenges.create({
        userId: user.id,
        challengeType: MfaChallengeType.LOGIN,
        otpHash: await argon2.hash(otp),
        expiresAt: new Date(Date.now() + minutes * 60000),
        maximumAttempts: Number(process.env.MFA_OTP_MAX_ATTEMPTS ?? 5),
        requestedIp: ip ?? null,
        userAgent: agent ?? null,
      }),
    );
    if (
      process.env.NODE_ENV !== 'production' &&
      process.env.AUTH_LOG_OTP_IN_DEVELOPMENT === 'true'
    ) {
      this.logger.warn(
        `[DEVELOPMENT ONLY] Login OTP for ${mask(user.email)}: ${otp} (expires in ${minutes} minutes)`,
      );
    }
    const delivered = await this.email.send(
      user.email,
      loginOtpTemplate(otp, minutes),
    );
    if (!delivered) {
      c.invalidatedAt = new Date();
      await this.challenges.save(c);
      throw new ServiceUnavailableException(
        'Unable to deliver the verification code. Please try again shortly.',
      );
    }
    return {
      requiresMfa: true,
      challengeToken: await this.tokens.mfa(user.id, c.id),
      expiresIn: minutes * 60,
      maskedDestination: mask(user.email),
    };
  }
  async verifyMfa(dto: MfaVerifyDto, ip?: string, agent?: string) {
    let p: { sub: string; challengeId: string; tokenType: string };
    try {
      p = await this.tokens.verifyMfa(dto.challengeToken);
    } catch {
      throw new UnauthorizedException('Invalid MFA challenge');
    }
    const c = await this.challenges
      .createQueryBuilder('c')
      .addSelect('c.otpHash')
      .where('c.id=:id AND c.userId=:userId', {
        id: p.challengeId,
        userId: p.sub,
      })
      .getOne();
    if (
      !c ||
      c.usedAt ||
      c.invalidatedAt ||
      c.expiresAt <= new Date() ||
      c.attempts >= c.maximumAttempts
    )
      throw new UnauthorizedException('Invalid or expired MFA challenge');
    if (!(await argon2.verify(c.otpHash, dto.otp))) {
      c.attempts++;
      if (c.attempts >= c.maximumAttempts) c.invalidatedAt = new Date();
      await this.challenges.save(c);
      await this.audit.record({
        userId: p.sub,
        action: 'MFA_FAILED',
        entityType: 'MfaChallenge',
        entityId: c.id,
        ipAddress: ip ?? null,
        userAgent: agent ?? null,
      });
      throw new UnauthorizedException('Invalid verification code');
    }
    c.usedAt = new Date();
    await this.challenges.save(c);
    const user = await this.users.findOneByOrFail({
      id: p.sub,
      isActive: true,
    });
    await this.audit.record({
      userId: user.id,
      action: 'MFA_SUCCESS',
      entityType: 'MfaChallenge',
      entityId: c.id,
    });
    return this.completeLogin(user, ip, agent);
  }
  async resend(challengeToken: string, ip?: string, agent?: string) {
    let p: { sub: string; challengeId: string };
    try {
      p = await this.tokens.verifyMfa(challengeToken);
    } catch {
      throw new UnauthorizedException('Invalid MFA challenge');
    }
    const previous = await this.challenges.findOneBy({
      id: p.challengeId,
      userId: p.sub,
    });
    if (!previous) throw new UnauthorizedException('Invalid MFA challenge');
    const cooldown = Number(process.env.MFA_RESEND_COOLDOWN_SECONDS ?? 60);
    if (previous.createdAt.getTime() + cooldown * 1000 > Date.now())
      throw new HttpException(
        'Please wait before requesting another code',
        429,
      );
    const user = await this.users.findOneByOrFail({
      id: p.sub,
      isActive: true,
    });
    const result = await this.createChallenge(user, ip, agent);
    await this.audit.record({
      userId: user.id,
      action: 'OTP_RESENT',
      entityType: 'MfaChallenge',
    });
    return result;
  }
  private async completeLogin(user: User, ip?: string, agent?: string) {
    user.lastLoginAt = new Date();
    await this.users.save(user);
    const memberships = await this.memberships.find({
      where: { userId: user.id, isActive: true },
      relations: { business: true },
    });
    const refresh = await this.tokens.createRefresh(user.id, ip, agent);
    await this.audit.record({
      userId: user.id,
      action: 'LOGIN_SUCCESS',
      entityType: 'User',
      entityId: user.id,
    });
    return {
      accessToken: await this.tokens.access(user),
      refreshToken: refresh.raw,
      accessTokenExpiresIn: 900,
      user: {
        id: user.id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        platformRole: user.platformRole,
      },
      memberships: memberships.map((m) => ({
        membershipId: m.id,
        businessId: m.businessId,
        businessName: m.business.name,
        isOwner: m.isOwner,
        defaultBranchId: m.defaultBranchId,
      })),
    };
  }
  async refresh(raw: string, ip?: string, agent?: string) {
    const hash = sha(raw);
    const row = await this.db.query(
      `SELECT user_id FROM refresh_tokens WHERE lookup_hash=$1`,
      [hash],
    );
    if (!row[0]) throw new UnauthorizedException('Invalid refresh token');
    const user = await this.users.findOneByOrFail({
      id: row[0].user_id,
      isActive: true,
    });
    return this.tokens.rotate(raw, user, ip, agent);
  }
  async logout(userId: string, raw: string) {
    await this.tokens.revoke(raw, userId);
    await this.audit.record({
      userId,
      action: 'LOGOUT',
      entityType: 'User',
      entityId: userId,
    });
    return { success: true };
  }
  async logoutAll(userId: string) {
    await this.tokens.revokeAll(userId);
    await this.audit.record({
      userId,
      action: 'LOGOUT_ALL',
      entityType: 'User',
      entityId: userId,
    });
    return { success: true };
  }
  async selectContext(userId: string, dto: SelectContextDto) {
    const member = await this.memberships.findOne({
      where: { userId, businessId: dto.businessId, isActive: true },
      relations: { business: true, user: true },
    });
    if (!member) throw new ForbiddenException('Business access denied');
    if (member.user.platformRole === 'PLATFORM_ADMIN')
      throw new ForbiddenException(
        'Platform administrators cannot select a business context',
      );
    const branchId =
      dto.branchId ??
      member.defaultBranchId ??
      (
        await this.branches.findOneBy({
          businessId: dto.businessId,
          isMainBranch: true,
          status: BranchStatus.ACTIVE,
        })
      )?.id;
    if (
      !branchId ||
      !(await this.branches.existsBy({
        id: branchId,
        businessId: dto.businessId,
        status: BranchStatus.ACTIVE,
      }))
    )
      throw new BadRequestException('No valid Branch is available');
    if (!member.isOwner) {
      const access = await this.db.query(
        `SELECT 1 FROM business_user_branches
         WHERE business_user_id=$1 AND branch_id=$2 AND is_active=true LIMIT 1`,
        [member.id, branchId],
      );
      if (!access.length)
        throw new ForbiddenException('Branch access denied');
    }
    return {
      accessToken: await this.tokens.access(member.user, {
        businessId: dto.businessId,
        branchId,
        membershipId: member.id,
        isBusinessOwner: member.isOwner,
      }),
      accessTokenExpiresIn: 900,
    };
  }
  private async usableSubscription(businessId: string) {
    const s = await this.subscriptions.findOne({
      where: { businessId },
      order: { createdAt: 'DESC' },
    });
    const now = new Date();
    return s &&
      (s.status === SubscriptionStatus.TRIAL_ACTIVE ||
        s.status === SubscriptionStatus.ACTIVE) &&
      !!s.expiresAt &&
      s.expiresAt > now
      ? s
      : null;
  }
  async profile(
    userId: string,
    businessId?: string | null,
    branchId?: string | null,
    membershipId?: string | null,
  ) {
    const user = await this.users.findOneByOrFail({ id: userId });
    const memberships = await this.memberships.find({
      where: { userId, isActive: true },
      relations: { business: true },
    });
    const subscription = businessId
      ? await this.subscriptions.findOne({
          where: { businessId },
          relations: { plan: true },
          order: { createdAt: 'DESC' },
        })
      : null;
    const isPlatformAdmin = user.platformRole === 'PLATFORM_ADMIN';
    const [roles, permissionRows] = isPlatformAdmin
      ? await Promise.all([
          this.db.query(
            `SELECT id,code,name FROM roles
             WHERE business_id IS NULL AND code='PLATFORM_ADMIN' AND is_active=true`,
          ),
          this.db.query(
            `SELECT DISTINCT p.code
             FROM roles r
             JOIN role_permissions rp ON rp.role_id=r.id
             JOIN permissions p ON p.id=rp.permission_id
             WHERE r.business_id IS NULL AND r.code='PLATFORM_ADMIN'
               AND r.is_active=true AND p.is_active=true AND p.scope='PLATFORM'
             ORDER BY p.code`,
          ),
        ])
      : businessId && membershipId
        ? await Promise.all([
            this.db.query(
              `SELECT DISTINCT r.id,r.code,r.name
               FROM user_roles ur
               JOIN roles r ON r.id=ur.role_id AND r.business_id=$2 AND r.is_active=true
               WHERE ur.business_user_id=$1 AND ur.is_active=true AND ur.revoked_at IS NULL
                 AND (ur.branch_id IS NULL OR ur.branch_id=$3)
               ORDER BY r.name`,
              [membershipId, businessId, branchId],
            ),
            this.db.query(
              `SELECT DISTINCT p.code
               FROM user_roles ur
               JOIN roles r ON r.id=ur.role_id AND r.business_id=$2 AND r.is_active=true
               JOIN role_permissions rp ON rp.role_id=r.id
               JOIN permissions p ON p.id=rp.permission_id AND p.is_active=true
               WHERE ur.business_user_id=$1 AND ur.is_active=true AND ur.revoked_at IS NULL
                 AND (ur.branch_id IS NULL OR ur.branch_id=$3)
               ORDER BY p.code`,
              [membershipId, businessId, branchId],
            ),
          ])
        : [[], []];
    const branches = businessId && membershipId
      ? await this.db.query(
          `SELECT br.id,br.code,br.name,(br.id=bu.default_branch_id) "isDefault"
           FROM business_users bu JOIN branches br ON br.business_id=bu.business_id
           WHERE bu.id=$1 AND bu.business_id=$2 AND br.status='ACTIVE' AND br.deleted_at IS NULL
             AND (bu.is_owner=true OR EXISTS(
               SELECT 1 FROM user_roles ur JOIN roles r ON r.id=ur.role_id
               WHERE ur.business_user_id=bu.id AND ur.is_active=true AND ur.revoked_at IS NULL
                 AND r.code='OWNER' AND r.is_active=true
             ) OR EXISTS(
               SELECT 1 FROM business_user_branches bub
               WHERE bub.business_user_id=bu.id AND bub.branch_id=br.id AND bub.is_active=true
             )) ORDER BY "isDefault" DESC,br.name`,
          [membershipId, businessId],
        )
      : [];
    return {
      user: {
        id: user.id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        platformRole: user.platformRole,
      },
      memberships: memberships.map((m) => ({
        id: m.id,
        businessId: m.businessId,
        businessName: m.business.name,
        isOwner: m.isOwner,
        defaultBranchId: m.defaultBranchId,
      })),
      roles,
      permissions: permissionRows.map((row: { code: string }) => row.code),
      branches,
      currentBranchId: branchId ?? null,
      subscription,
    };
  }
  async changePassword(userId: string, dto: ChangePasswordDto) {
    const user = await this.users
      .createQueryBuilder('u')
      .addSelect('u.passwordHash')
      .where('u.id=:id', { id: userId })
      .getOneOrFail();
    if (
      !user.passwordHash ||
      !(await argon2.verify(user.passwordHash, dto.currentPassword))
    )
      throw new UnauthorizedException('Current password is incorrect');
    if (await argon2.verify(user.passwordHash, dto.newPassword))
      throw new BadRequestException('New password must be different');
    user.passwordHash = await argon2.hash(dto.newPassword);
    user.passwordChangedAt = new Date();
    await this.users.save(user);
    await this.tokens.revokeAll(user.id);
    await this.email.send(user.email, passwordChangedTemplate());
    await this.audit.record({
      userId,
      action: 'PASSWORD_CHANGED',
      entityType: 'User',
      entityId: userId,
    });
    return { success: true };
  }
  async forgotPassword(email: string, ip?: string) {
    const message = {
      success: true,
      message:
        'If the account exists, password reset instructions have been sent',
    };
    const user = await this.users.findOneBy({
      email: email.trim().toLowerCase(),
      isActive: true,
    });
    if (!user) return message;
    const raw = randomBytes(32).toString('base64url');
    await this.resets.update(
      { userId: user.id, usedAt: IsNull() },
      { usedAt: new Date() },
    );
    await this.resets.save(
      this.resets.create({
        userId: user.id,
        tokenHash: sha(raw),
        expiresAt: new Date(
          Date.now() +
            Number(process.env.PASSWORD_RESET_EXPIRES_IN_MINUTES ?? 15) * 60000,
        ),
        requestedIp: ip ?? null,
      }),
    );
    const delivered = await this.email.send(
      user.email,
      passwordResetTemplate(
        `${process.env.FRONTEND_URL}/reset-password?token=${raw}`,
        Number(process.env.PASSWORD_RESET_EXPIRES_IN_MINUTES ?? 15),
      ),
      { requireDelivery: true },
    );
    if (!delivered) {
      this.logger.warn('Password reset email delivery failed');
      // Production responses remain uniform to protect account existence.
      if (process.env.NODE_ENV !== 'production') {
        throw new ServiceUnavailableException(
          'The email service is unavailable. Please try again later.',
        );
      }
    }
    return message;
  }
  async resetPassword(dto: ResetPasswordDto) {
    const token = await this.resets.findOneBy({
      tokenHash: sha(dto.token),
      usedAt: IsNull(),
      expiresAt: MoreThan(new Date()),
    });
    if (!token) throw new BadRequestException('Invalid or expired reset token');
    await this.setOneTimePassword(token.userId, dto.newPassword);
    token.usedAt = new Date();
    await this.resets.save(token);
    await this.audit.record({
      userId: token.userId,
      action: 'PASSWORD_RESET',
      entityType: 'User',
      entityId: token.userId,
    });
  }
  async activate(dto: ActivateAccountDto) {
    const token = await this.activations.findOneBy({
      tokenHash: sha(dto.token),
      usedAt: IsNull(),
      expiresAt: MoreThan(new Date()),
    });
    if (!token)
      throw new BadRequestException('Invalid or expired activation token');
    await this.setOneTimePassword(token.userId, dto.password, true);
    token.usedAt = new Date();
    await this.activations.save(token);
    await this.audit.record({
      userId: token.userId,
      action: 'ACCOUNT_ACTIVATED',
      entityType: 'User',
      entityId: token.userId,
    });
    return { success: true };
  }
  private async setOneTimePassword(
    userId: string,
    password: string,
    verify = false,
  ) {
    const user = await this.users.findOneByOrFail({ id: userId });
    user.passwordHash = await argon2.hash(password);
    user.passwordChangedAt = new Date();
    if (verify) user.emailVerifiedAt = new Date();
    await this.users.save(user);
    await this.tokens.revokeAll(user.id);
    await this.email.send(user.email, passwordChangedTemplate());
  }
}
