import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Branch } from '../branches/entities/branch.entity.js';
import { BusinessUser } from '../businesses/entities/business-user.entity.js';
import { Subscription } from '../subscriptions/entities/subscription.entities.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import {
  AccountActivationToken,
  MfaChallenge,
  PasswordResetToken,
  RefreshToken,
} from './entities/security-token.entities.js';
import { User } from './entities/user.entity.js';
import { JwtStrategy } from './strategies/jwt.strategy.js';
import { TokenService } from './services/token.service.js';
@Module({
  imports: [
    TypeOrmModule.forFeature([
      User,
      MfaChallenge,
      RefreshToken,
      PasswordResetToken,
      AccountActivationToken,
      BusinessUser,
      Branch,
      Subscription,
    ]),
    PassportModule,
    JwtModule.register({}),
  ],
  controllers: [AuthController],
  providers: [AuthService, TokenService, JwtStrategy],
  exports: [AuthService, TokenService, TypeOrmModule],
})
export class AuthModule {}
