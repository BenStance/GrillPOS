import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, IsNull, QueryRunner, Repository } from 'typeorm';
import { Branch } from '../branches/entities/branch.entity.js';
import type { NumberSequenceDto } from './dto/number-sequence.dto.js';
import { NumberSequence } from './entities/number-sequence.entity.js';
const types = new Set([
  'BRANCH',
  'STOCK_LOCATION',
  'PRODUCT_CATEGORY',
  'UNIT_OF_MEASURE',
  'TAX_RATE',
  'SERVICE_TABLE',
  'EXPENSE_CATEGORY',
  'MENU_CATEGORY',
  'RECIPE',
  'PRODUCT',
  'PRICE_LIST',
  'SUPPLIER',
  'CUSTOMER_GROUP',
  'MENU',
  'PREPARATION_STATION',
  'PURCHASE_ORDER',
  'GOODS_RECEIPT',
  'SUPPLIER_INVOICE',
  'PURCHASE_RETURN',
  'SUPPLIER_CREDIT_NOTE',
  'SUPPLIER_PAYMENT',
  'STOCK_REQUISITION',
  'STOCK_TRANSFER',
  'STOCK_ADJUSTMENT',
  'STOCK_COUNT',
  'SALES_ORDER',
  'SALES_RECEIPT',
  'EXPENSE',
  'CASHIER_SHIFT',
  'SALES_TAB',
  'ORDER_TICKET',
  'CONTROLLED_CONSUMPTION',
  'PAYMENT_RECONCILIATION',
  'FINANCIAL_TRANSACTION',
]);
const businessWideTypes = new Set(['BRANCH', 'PRODUCT_CATEGORY', 'UNIT_OF_MEASURE', 'TAX_RATE', 'EXPENSE_CATEGORY', 'PRODUCT', 'PRICE_LIST', 'SUPPLIER', 'CUSTOMER_GROUP', 'MENU', 'MENU_CATEGORY', 'RECIPE']);
@Injectable()
export class NumberSequencesService {
  constructor(
    @InjectRepository(NumberSequence) private repo: Repository<NumberSequence>,
    @InjectRepository(Branch) private branches: Repository<Branch>,
  ) {}
  list(b: string) {
    return this.repo.find({
      where: { businessId: b },
      order: { documentType: 'ASC' },
    });
  }
  async get(b: string, id: string) {
    const r = await this.repo.findOneBy({ businessId: b, id });
    if (!r) throw new NotFoundException('Number sequence not found');
    return r;
  }
  async preview(businessId: string, documentType: string, branchId?: string) {
    const type = documentType.toUpperCase();
    if (!types.has(type)) throw new ConflictException('Unsupported document type');
    if (branchId && !(await this.branches.existsBy({ businessId, id: branchId })))
      throw new NotFoundException('Branch not found');
    const row = (branchId ? await this.repo.findOneBy({ businessId, branchId, documentType: type, isActive: true }) : null)
      ?? await this.repo.findOneBy({ businessId, branchId: IsNull(), documentType: type, isActive: true });
    if (!row) return { configured: false, preview: null, documentType: type };
    const [clock] = await this.repo.manager.query(
      `SELECT to_char(now() AT TIME ZONE coalesce(br.timezone,b.timezone),'YYYY-MM-DD') today
       FROM businesses b LEFT JOIN branches br ON br.id=$2 AND br.business_id=b.id WHERE b.id=$1`,
      [businessId, branchId ?? null],
    );
    const today: string = clock.today;
    const last = row.lastResetDate;
    const reset = row.resetPeriod !== 'NEVER' && last != null && (
      row.resetPeriod === 'DAILY' ? last !== today :
      row.resetPeriod === 'MONTHLY' ? last.slice(0, 7) !== today.slice(0, 7) :
      last.slice(0, 4) !== today.slice(0, 4)
    );
    const value = reset ? '1' : row.nextNumber;
    const formatted = `${row.prefix}${BigInt(value).toString().padStart(row.padding, '0')}${row.suffix ?? ''}`;
    return {
      configured: true,
      preview: formatted.replaceAll('{YYYY}', today.slice(0, 4)).replaceAll('{YY}', today.slice(2, 4)).replaceAll('{MM}', today.slice(5, 7)).replaceAll('{DD}', today.slice(8, 10)),
      documentType: type,
    };
  }
  async save(b: string, d: NumberSequenceDto, id?: string) {
    const doc = d.documentType.toUpperCase();
    if (!types.has(doc))
      throw new ConflictException('Unsupported document type');
    if (d.branchId && businessWideTypes.has(doc))
      throw new ConflictException('This master data series must be business-wide');
    const resetPeriod = d.resetPeriod ?? 'NEVER';
    const format = `${d.prefix}${d.suffix ?? ''}`;
    const renderedLength = format.replaceAll('{YYYY}', '2026').replaceAll('{YY}', '26').replaceAll('{MM}', '09').replaceAll('{DD}', '25').length + (d.padding ?? 6);
    const maxLength = ['BRANCH', 'STOCK_LOCATION', 'SERVICE_TABLE'].includes(doc) ? 30 : ['PRODUCT'].includes(doc) ? 100 : 50;
    if (renderedLength > maxLength)
      throw new ConflictException(`Formatted number exceeds the ${maxLength}-character code limit`);
    if (format.replaceAll('{YYYY}', '').replaceAll('{YY}', '').replaceAll('{MM}', '').replaceAll('{DD}', '').match(/[{}]/))
      throw new ConflictException('Unsupported date token in number format');
    if (resetPeriod !== 'NEVER' && !/\{YYYY\}|\{YY\}/.test(format))
      throw new ConflictException('Resetting sequences require a {YYYY} or {YY} date token');
    if (['DAILY', 'MONTHLY'].includes(resetPeriod) && !format.includes('{MM}'))
      throw new ConflictException('Monthly and daily resets require a {MM} date token');
    if (resetPeriod === 'DAILY' && !format.includes('{DD}'))
      throw new ConflictException('Daily resets require a {DD} date token');
    if (
      d.branchId &&
      !(await this.branches.existsBy({ businessId: b, id: d.branchId }))
    )
      throw new NotFoundException('Branch not found');
    const entity = id
      ? await this.get(b, id)
      : this.repo.create({ businessId: b, nextNumber: '1' });
    if (id && d.nextNumber && BigInt(d.nextNumber) < BigInt(entity.nextNumber))
      throw new ConflictException('Next number cannot move backwards');
    Object.assign(entity, {
      ...d,
      documentType: doc,
      prefix: d.prefix.toUpperCase(),
      suffix: d.suffix ?? null,
      branchId: d.branchId ?? null,
      nextNumber: d.nextNumber ?? entity.nextNumber,
    });
    try {
      return await this.repo.save(entity);
    } catch (error: any) {
      if (error?.code === '23505')
        throw new ConflictException('A sequence already exists for this document type and branch');
      throw error;
    }
  }
  async status(b: string, id: string, isActive: boolean) {
    const r = await this.get(b, id);
    r.isActive = isActive;
    return this.repo.save(r);
  }
  async generateNextNumber(input: {
    businessId: string;
    branchId?: string | null;
    documentType: string;
    queryRunner: QueryRunner;
  }) {
    const result = await this.nextIfConfigured(input.queryRunner.manager, input.businessId, input.branchId ?? null, input.documentType);
    if (!result) throw new NotFoundException('Number sequence is not configured');
    return result;
  }
  async nextIfConfigured(manager: EntityManager, businessId: string, branchId: string | null, documentType: string): Promise<string | null> {
    const q = manager.queryRunner;
    if (!q?.isTransactionActive) throw new ConflictException('Number generation requires a database transaction');
    let row = branchId
      ? await q.manager.getRepository(NumberSequence).findOne({
          where: { businessId, branchId, documentType, isActive: true },
          lock: { mode: 'pessimistic_write' },
        })
      : null;
    row ??= await q.manager.getRepository(NumberSequence).findOne({
      where: { businessId, branchId: IsNull(), documentType, isActive: true },
      lock: { mode: 'pessimistic_write' },
    });
    if (!row) return null;
    // Number-period boundaries follow the business/branch clock, not UTC.
    const [clock] = await q.manager.query(
      `SELECT to_char(now() AT TIME ZONE coalesce(br.timezone,b.timezone),'YYYY-MM-DD') today
       FROM businesses b LEFT JOIN branches br ON br.id=$2 AND br.business_id=b.id WHERE b.id=$1`,
      [businessId, branchId],
    );
    const today: string = clock.today;
    const last = row.lastResetDate;
    const reset = row.resetPeriod !== 'NEVER' && last != null && (
      row.resetPeriod === 'DAILY' ? last !== today :
      row.resetPeriod === 'MONTHLY' ? last.slice(0, 7) !== today.slice(0, 7) :
      last.slice(0, 4) !== today.slice(0, 4)
    );
    if (reset) row.nextNumber = '1';
    const value = BigInt(row.nextNumber);
    row.nextNumber = (value + BigInt(row.incrementBy)).toString();
    row.lastResetDate = today;
    await q.manager.save(row);
    const formatted = `${row.prefix}${value.toString().padStart(row.padding, '0')}${row.suffix ?? ''}`;
    return formatted.replaceAll('{YYYY}', today.slice(0, 4)).replaceAll('{YY}', today.slice(2, 4)).replaceAll('{MM}', today.slice(5, 7)).replaceAll('{DD}', today.slice(8, 10));
  }
}
