import { Type } from 'class-transformer';
import {
  IsArray,
  ArrayMaxSize,
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  ValidateNested,
} from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto.js';

export class UserQueryDto extends PaginationQueryDto {
  @IsOptional() @IsIn(['ACTIVE', 'INACTIVE']) status?: 'ACTIVE' | 'INACTIVE';
}

export class UpdateUserDto {
  @IsString() @Length(1, 100) firstName!: string;
  @IsString() @Length(1, 100) lastName!: string;
  @IsOptional() @IsString() @Length(5, 30) phone?: string | null;
}
export class StatusDto {
  @IsBoolean() isActive!: boolean;
}
export class BranchesDto {
  @IsArray() @ArrayMaxSize(100) @IsUUID('4', { each: true }) branchIds!: string[];
  @IsUUID() defaultBranchId!: string;
}
export class AssignmentDto {
  @IsUUID() roleId!: string;
  @IsOptional() @IsUUID() branchId?: string | null;
}
export class RolesDto {
  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => AssignmentDto)
  assignments!: AssignmentDto[];
}
