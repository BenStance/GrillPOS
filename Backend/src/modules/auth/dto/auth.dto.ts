import {
  IsEmail,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MinLength,
} from 'class-validator';
export const PASSWORD_PATTERN =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z\d]).{10,}$/;
export class LoginDto {
  @IsEmail() email!: string;
  @IsString() password!: string;
}
export class MfaVerifyDto {
  @IsString() challengeToken!: string;
  @Matches(/^\d{6}$/) otp!: string;
}
export class ChallengeDto {
  @IsString() challengeToken!: string;
}

export class RefreshDto {
  @IsString() @MinLength(32) refreshToken!: string;
}
export class SelectContextDto {
  @IsUUID() businessId!: string;
  @IsOptional() @IsUUID() branchId?: string;
}
export class ChangePasswordDto {
  @IsString() currentPassword!: string;
  @Matches(PASSWORD_PATTERN, {
    message:
      'newPassword must be 10+ characters and include uppercase, lowercase, number and special character',
  })
  newPassword!: string;
}
export class ForgotPasswordDto {
  @IsEmail() email!: string;
}
export class ResetPasswordDto {
  @IsString() token!: string;
  @Matches(PASSWORD_PATTERN) newPassword!: string;
}
export class ActivateAccountDto {
  @IsString() token!: string;
  @Matches(PASSWORD_PATTERN) password!: string;
}
