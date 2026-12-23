import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import * as argon2 from 'argon2';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { IsNull, Repository } from 'typeorm';
import type { AuthUser } from '../../../common/interfaces/auth-user.interface.js';
import { RefreshToken } from '../entities/security-token.entities.js';
import type { User } from '../entities/user.entity.js';
const sha = (v: string) => createHash('sha256').update(v).digest('hex');
@Injectable()
export class TokenService {
  constructor(
    private jwt: JwtService,
    @InjectRepository(RefreshToken) private tokens: Repository<RefreshToken>,
  ) {}
  access(user: User, context: Partial<AuthUser> = {}) {
    return this.jwt.signAsync(
      {
        sub: user.id,
        email: user.email,
        platformRole: user.platformRole,
        businessId: null,
        branchId: null,
        membershipId: null,
        tokenType: 'access',
        ...context,
      },
      {
        secret: process.env.JWT_ACCESS_SECRET!,
        expiresIn: (process.env.JWT_ACCESS_EXPIRES_IN ?? '15m') as never,
      },
    );
  }
  mfa(userId: string, challengeId: string) {
    return this.jwt.signAsync(
      { sub: userId, challengeId, tokenType: 'mfa' },
      {
        secret: process.env.JWT_MFA_SECRET!,
        expiresIn: (process.env.JWT_MFA_EXPIRES_IN ?? '10m') as never,
      },
    );
  }
  verifyMfa(token: string) {
    return this.jwt.verifyAsync<{
      sub: string;
      challengeId: string;
      tokenType: string;
    }>(token, { secret: process.env.JWT_MFA_SECRET! });
  }
  async createRefresh(
    userId: string,
    ip?: string,
    agent?: string,
    familyId: string = randomUUID(),
  ) {
    const raw = randomBytes(48).toString('base64url');
    const entity = await this.tokens.save(
      this.tokens.create({
        userId,
        tokenFamilyId: familyId,
        lookupHash: sha(raw),
        tokenHash: await argon2.hash(raw),
        expiresAt: new Date(Date.now() + 7 * 86400000),
        createdIp: ip ?? null,
        userAgent: agent ?? null,
      }),
    );
    return { raw, entity };
  }
  async rotate(raw: string, user: User, ip?: string, agent?: string) {
    const token = await this.tokens
      .createQueryBuilder('t')
      .addSelect(['t.lookupHash', 't.tokenHash'])
      .where('t.lookupHash=:hash', { hash: sha(raw) })
      .getOne();
    if (!token || !(await argon2.verify(token.tokenHash, raw)))
      throw new UnauthorizedException('Invalid refresh token');
    if (token.revokedAt) {
      await this.tokens.update(
        { tokenFamilyId: token.tokenFamilyId, revokedAt: IsNull() },
        { revokedAt: new Date() },
      );
      throw new UnauthorizedException('Refresh token reuse detected');
    }
    if (token.expiresAt <= new Date())
      throw new UnauthorizedException('Refresh token expired');
    const replacement = await this.createRefresh(
      user.id,
      ip,
      agent,
      token.tokenFamilyId,
    );
    token.revokedAt = new Date();
    token.replacedByTokenId = replacement.entity.id;
    await this.tokens.save(token);
    return {
      accessToken: await this.access(user),
      refreshToken: replacement.raw,
      accessTokenExpiresIn: 900,
    };
  }
  async revoke(raw: string, userId: string) {
    const t = await this.tokens
      .createQueryBuilder('t')
      .addSelect('t.lookupHash')
      .where('t.lookupHash=:hash', { hash: sha(raw) })
      .andWhere('t.userId=:userId', { userId })
      .getOne();
    if (t && !t.revokedAt) {
      t.revokedAt = new Date();
      await this.tokens.save(t);
    }
  }
  revokeAll(userId: string) {
    return this.tokens.update(
      { userId, revokedAt: IsNull() },
      { revokedAt: new Date() },
    );
  }
}
