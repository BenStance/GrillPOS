import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { AuditService } from '../audit/audit.service.js';
import { NumberSequencesService } from '../number-sequences/number-sequences.service.js';
import type { TaxRateDto } from './dto/tax-rate.dto.js';
import { TaxRate } from './entities/tax-rate.entity.js';
@Injectable()
export class TaxRatesService {
  constructor(
    private db: DataSource,
    @InjectRepository(TaxRate) private repo: Repository<TaxRate>,
    private audit: AuditService,
    private numbers: NumberSequencesService,
  ) {}
  list(b: string) {
    return this.repo.find({ where: { businessId: b }, order: { name: 'ASC' } });
  }
  async get(b: string, id: string) {
    const r = await this.repo.findOneBy({ businessId: b, id });
    if (!r) throw new NotFoundException('Tax rate not found');
    return r;
  }
  async save(user: string, b: string, dto: TaxRateDto, id?: string) {
    const rate = Number(dto.rate);
    if (rate < 0 || rate > 100)
      throw new BadRequestException('Tax rate must be between 0 and 100');
    if (
      dto.effectiveFrom &&
      dto.effectiveTo &&
      dto.effectiveFrom >= dto.effectiveTo
    )
      throw new BadRequestException('Effective start must precede end');
    const row = await this.db.transaction(async (m) => {
      const existing = id ? await m.getRepository(TaxRate).findOneByOrFail({ businessId: b, id }) : null;
      const code = (id ? dto.code ?? existing!.code : await this.numbers.nextIfConfigured(m, b, null, 'TAX_RATE') ?? dto.code)?.toUpperCase();
      if (!code) throw new BadRequestException('Tax code is required when no number series is configured');
      const duplicate = await m.getRepository(TaxRate).findOneBy({ businessId: b, code });
      if (duplicate && duplicate.id !== id) throw new ConflictException('Tax code already exists');
      if (dto.isDefault)
        await m
          .getRepository(TaxRate)
          .update({ businessId: b, isDefault: true }, { isDefault: false });
      const entity = existing ?? m.getRepository(TaxRate).create({ businessId: b, createdBy: user });
      Object.assign(entity, {
        ...dto,
        code,
        rate: String(dto.rate),
        updatedBy: user,
      });
      return m.getRepository(TaxRate).save(entity);
    });
    await this.audit.record({
      businessId: b,
      userId: user,
      action: id ? 'TAX_RATE_UPDATED' : 'TAX_RATE_CREATED',
      entityType: 'TaxRate',
      entityId: row.id,
    });
    return row;
  }
  async status(b: string, id: string, isActive: boolean) {
    const r = await this.get(b, id);
    if (r.isDefault && !isActive)
      throw new BadRequestException('Default tax rate cannot be inactive');
    r.isActive = isActive;
    return this.repo.save(r);
  }
  async setDefault(user: string, b: string, id: string) {
    const r = await this.get(b, id);
    if (!r.isActive)
      throw new BadRequestException('Default tax rate must be active');
    await this.db.transaction(async (m) => {
      await m
        .getRepository(TaxRate)
        .update({ businessId: b, isDefault: true }, { isDefault: false });
      await m
        .getRepository(TaxRate)
        .update({ businessId: b, id }, { isDefault: true });
    });
    await this.audit.record({
      businessId: b,
      userId: user,
      action: 'DEFAULT_TAX_RATE_CHANGED',
      entityType: 'TaxRate',
      entityId: id,
    });
    return this.get(b, id);
  }
}
