import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuditService } from '../audit/audit.service.js';
import { Branch } from '../branches/entities/branch.entity.js';
import type { SettingItemDto } from './dto/settings.dto.js';
import {
  BranchSetting,
  BusinessSetting,
  Currency,
  SettingKey,
} from './entities/settings.entities.js';
const defaults: Record<SettingKey, unknown> = {
  [SettingKey.DEFAULT_CURRENCY]: 'TZS',
  [SettingKey.BUSINESS_TIMEZONE]: 'Africa/Dar_es_Salaam',
  [SettingKey.PRICE_INCLUDES_TAX]: true,
  [SettingKey.ALLOW_NEGATIVE_STOCK]: false,
  [SettingKey.DEFAULT_TAX_RATE_ID]: null,
  [SettingKey.DEFAULT_PRICE_LIST_ID]: null,
  [SettingKey.RECEIPT_HEADER]: '',
  [SettingKey.RECEIPT_FOOTER]: '',
  [SettingKey.LOW_STOCK_WARNING_ENABLED]: true,
};
const branchKeys = new Set([
  SettingKey.PRICE_INCLUDES_TAX,
  SettingKey.ALLOW_NEGATIVE_STOCK,
  SettingKey.DEFAULT_TAX_RATE_ID,
  SettingKey.DEFAULT_PRICE_LIST_ID,
  SettingKey.RECEIPT_HEADER,
  SettingKey.RECEIPT_FOOTER,
  SettingKey.LOW_STOCK_WARNING_ENABLED,
]);
@Injectable()
export class SettingsService {
  constructor(
    @InjectRepository(BusinessSetting)
    private business: Repository<BusinessSetting>,
    @InjectRepository(BranchSetting) private branch: Repository<BranchSetting>,
    @InjectRepository(Currency) private currencies: Repository<Currency>,
    @InjectRepository(Branch) private branches: Repository<Branch>,
    private audit: AuditService,
  ) {}
  async resolved(businessId: string, branchId?: string | null) {
    const businessRows = await this.business.findBy({
      businessId,
      isSensitive: false,
    });
    const branchRows = branchId
      ? await this.branch.findBy({ businessId, branchId, isSensitive: false })
      : [];
    return {
      ...defaults,
      ...Object.fromEntries(
        businessRows.map((x) => [x.settingKey, x.settingValue]),
      ),
      ...Object.fromEntries(
        branchRows.map((x) => [x.settingKey, x.settingValue]),
      ),
    };
  }
  async updateBusiness(
    userId: string,
    businessId: string,
    items: SettingItemDto[],
  ) {
    this.validate(items, false);
    for (const x of items)
      await this.business.upsert(
        {
          businessId,
          settingKey: x.key,
          settingValue: x.value as never,
          updatedBy: userId,
          isSensitive: false,
        },
        ['businessId', 'settingKey'],
      );
    await this.audit.record({
      businessId,
      userId,
      action: 'BUSINESS_SETTINGS_CHANGED',
      entityType: 'BusinessSetting',
    });
    return this.resolved(businessId);
  }
  async updateBranch(
    userId: string,
    businessId: string,
    branchId: string,
    items: SettingItemDto[],
  ) {
    if (!(await this.branches.existsBy({ id: branchId, businessId })))
      throw new NotFoundException('Branch not found');
    this.validate(items, true);
    for (const x of items)
      await this.branch.upsert(
        {
          businessId,
          branchId,
          settingKey: x.key,
          settingValue: x.value as never,
          updatedBy: userId,
          isSensitive: false,
        },
        ['branchId', 'settingKey'],
      );
    await this.audit.record({
      businessId,
      branchId,
      userId,
      action: 'BRANCH_SETTINGS_CHANGED',
      entityType: 'BranchSetting',
    });
    return this.resolved(businessId, branchId);
  }
  listCurrencies() {
    return this.currencies.findBy({ isActive: true });
  }
  private validate(items: SettingItemDto[], branch: boolean) {
    for (const x of items) {
      if (branch && !branchKeys.has(x.key))
        throw new BadRequestException(
          `${x.key} cannot be overridden by a Branch`,
        );
      if (
        [
          SettingKey.PRICE_INCLUDES_TAX,
          SettingKey.ALLOW_NEGATIVE_STOCK,
          SettingKey.LOW_STOCK_WARNING_ENABLED,
        ].includes(x.key) &&
        typeof x.value !== 'boolean'
      )
        throw new BadRequestException(`${x.key} must be boolean`);
      if (
        [
          SettingKey.DEFAULT_CURRENCY,
          SettingKey.BUSINESS_TIMEZONE,
          SettingKey.RECEIPT_HEADER,
          SettingKey.RECEIPT_FOOTER,
        ].includes(x.key) &&
        typeof x.value !== 'string'
      )
        throw new BadRequestException(`${x.key} must be text`);
    }
  }
}
