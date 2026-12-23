import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  IsEnum,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  ValidateNested,
} from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto.js';
import { PartialType } from '@nestjs/swagger';
import { BusinessStatus } from '../entities/business.entity.js';
export class BusinessDto {
  @IsString() @Length(1, 200) name!: string;
  @IsOptional() @IsString() legalName?: string;
  @Matches(/^[A-Za-z0-9_-]+$/) code!: string;
  @IsOptional() @IsString() registrationNumber?: string;
  @IsOptional() @IsString() tin?: string;
  @IsOptional() @IsString() vrn?: string;
  @IsOptional() @IsEmail() email?: string;
  @IsOptional() @IsString() phone?: string;
  @IsOptional() @IsString() address?: string;
  @IsOptional() @IsString() city?: string;
  @IsOptional() @IsString() region?: string;
  @IsOptional() @Matches(/^[A-Z]{3}$/) currencyCode?: string;
  @IsOptional() @IsString() timezone?: string;
}
export class PlatformBusinessUpdateDto extends PartialType(BusinessDto) {}
export class OwnerDto {
  @IsString() firstName!: string;
  @IsString() lastName!: string;
  @IsEmail() email!: string;
  @IsOptional() @IsString() phone?: string;
}
export class FirstBranchDto {
  @Matches(/^[A-Za-z0-9_-]+$/) code!: string;
  @IsString() name!: string;
  @IsOptional() @IsString() address?: string;
}
export class OnboardSubscriptionDto {
  @IsUUID() planId!: string;
  @IsBoolean() startTrial!: boolean;
}
export class OnboardDto {
  @ValidateNested() @Type(() => BusinessDto) business!: BusinessDto;
  @ValidateNested() @Type(() => OwnerDto) owner!: OwnerDto;
  @ValidateNested() @Type(() => FirstBranchDto) branch!: FirstBranchDto;
  @ValidateNested()
  @Type(() => OnboardSubscriptionDto)
  subscription!: OnboardSubscriptionDto;
  @IsOptional() @IsBoolean() createDefaultLocations?: boolean;
}
export class BusinessStatusDto {
  @IsEnum(BusinessStatus) status!: BusinessStatus;
}
export class BusinessQueryDto extends PaginationQueryDto {
  @IsOptional() @IsEnum(BusinessStatus) status?: BusinessStatus;
}
export class InviteMemberDto extends OwnerDto {}
export class MembershipStatusDto {
  @IsBoolean() isActive!: boolean;
}
export class PublicRegistrationBusinessDto {
  @IsString() @Length(2, 200) name!: string;
  @IsOptional() @IsString() registrationNumber?: string;
  @IsOptional() @IsString() tinNumber?: string;
  @IsString() @Length(5, 30) phone!: string;
  @IsEmail() email!: string;
  @IsString() @Length(2, 500) address!: string;
  @IsString() @Length(2, 2) country!: string;
}
export class PublicRegistrationOwnerDto {
  @IsString() @Length(1, 100) firstName!: string;
  @IsString() @Length(1, 100) lastName!: string;
  @IsEmail() email!: string;
  @IsString() @Length(5, 30) phone!: string;
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z\d]).{10,}$/)
  password!: string;
}
export class PublicRegistrationSubscriptionDto {
  @IsUUID() planId!: string;
  @IsIn(['MONTHLY', 'ANNUAL']) billingCycle!: 'MONTHLY' | 'ANNUAL';
}
export class PublicBusinessRegistrationDto {
  @ValidateNested()
  @Type(() => PublicRegistrationBusinessDto)
  business!: PublicRegistrationBusinessDto;
  @ValidateNested()
  @Type(() => PublicRegistrationOwnerDto)
  owner!: PublicRegistrationOwnerDto;
  @ValidateNested()
  @Type(() => PublicRegistrationSubscriptionDto)
  subscription!: PublicRegistrationSubscriptionDto;
}
export class RejectionDto {
  @IsString() @Length(5, 1000) reason!: string;
}
