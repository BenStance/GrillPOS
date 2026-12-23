import {
  IsArray,
  IsBoolean,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
} from 'class-validator';
export class RoleDto {
  @IsString() @Length(1, 100) name!: string;
  @Matches(/^[A-Za-z0-9_ -]+$/) code!: string;
  @IsOptional() @IsString() description?: string;
  @IsArray() @IsUUID('4', { each: true }) permissionIds!: string[];
}
export class RoleStatusDto {
  @IsBoolean() isActive!: boolean;
}
export class UpdateRoleDto {
  @IsOptional() @IsString() @Length(1, 100) name?: string;
  @IsOptional() @IsString() description?: string;
}
export class RolePermissionsDto {
  @IsArray() @IsUUID('4', { each: true }) permissionIds!: string[];
}
