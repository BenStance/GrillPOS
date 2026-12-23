import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryColumn,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from 'typeorm';
export enum SettingKey {
  DEFAULT_CURRENCY = 'DEFAULT_CURRENCY',
  BUSINESS_TIMEZONE = 'BUSINESS_TIMEZONE',
  PRICE_INCLUDES_TAX = 'PRICE_INCLUDES_TAX',
  ALLOW_NEGATIVE_STOCK = 'ALLOW_NEGATIVE_STOCK',
  DEFAULT_TAX_RATE_ID = 'DEFAULT_TAX_RATE_ID',
  DEFAULT_PRICE_LIST_ID = 'DEFAULT_PRICE_LIST_ID',
  RECEIPT_HEADER = 'RECEIPT_HEADER',
  RECEIPT_FOOTER = 'RECEIPT_FOOTER',
  LOW_STOCK_WARNING_ENABLED = 'LOW_STOCK_WARNING_ENABLED',
}
@Entity('business_settings')
@Unique(['businessId', 'settingKey'])
export class BusinessSetting {
  @PrimaryGeneratedColumn('uuid') id!: string;
  @Column({ name: 'business_id', type: 'uuid' }) businessId!: string;
  @Column({ name: 'setting_key', length: 100 }) settingKey!: SettingKey;
  @Column({ name: 'setting_value', type: 'jsonb' }) settingValue!: unknown;
  @Column({ type: 'text', nullable: true }) description!: string | null;
  @Column({ name: 'is_sensitive', default: false }) isSensitive!: boolean;
  @Column({ name: 'updated_by', type: 'uuid', nullable: true }) updatedBy!:
    string | null;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
@Entity('branch_settings')
@Unique(['branchId', 'settingKey'])
export class BranchSetting extends BusinessSetting {
  @Column({ name: 'branch_id', type: 'uuid' }) branchId!: string;
}
@Entity('currencies')
export class Currency {
  @PrimaryColumn({ type: 'varchar', length: 3 }) code!: string;
  @Column({ length: 100 }) name!: string;
  @Column({ length: 10 }) symbol!: string;
  @Column({ name: 'decimal_places', default: 2 }) decimalPlaces!: number;
  @Column({ name: 'is_active', default: true }) isActive!: boolean;
}
