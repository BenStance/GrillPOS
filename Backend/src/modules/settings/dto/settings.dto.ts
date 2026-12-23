import { IsArray, IsEnum, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { SettingKey } from '../entities/settings.entities.js';
export class SettingItemDto {
  @IsEnum(SettingKey) key!: SettingKey;
  value!: unknown;
}
export class UpdateSettingsDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SettingItemDto)
  settings!: SettingItemDto[];
}
