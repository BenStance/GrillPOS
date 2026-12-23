import {
  ConflictException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, ILike, Repository } from 'typeorm';
import { AuditService } from '../audit/audit.service.js';
import { Branch, BranchStatus } from '../branches/entities/branch.entity.js';
import { NumberSequencesService } from '../number-sequences/number-sequences.service.js';
import type {
  CreateStockLocationDto,
  StockLocationQueryDto,
  UpdateStockLocationDto,
} from './dto/stock-location.dto.js';
import {
  LocationStatus,
  LocationType,
  StockLocation,
} from './entities/stock-location.entity.js';
@Injectable()
export class StockLocationsService {
  constructor(
    private db: DataSource,
    @InjectRepository(StockLocation)
    private locations: Repository<StockLocation>,
    @InjectRepository(Branch) private branches: Repository<Branch>,
    private audit: AuditService,
    private numbers: NumberSequencesService,
  ) {}
  defaultRows(businessId: string, branchId: string) {
    return [
      {
        businessId,
        branchId,
        code: 'MAIN',
        name: 'Main Store',
        locationType: LocationType.MAIN_STORE,
        isDefault: true,
        allowReceiving: true,
        allowSales: false,
        allowNegativeStock: false,
      },
      {
        businessId,
        branchId,
        code: 'BAR',
        name: 'Bar',
        locationType: LocationType.BAR,
        isDefault: false,
        allowReceiving: false,
        allowSales: true,
        allowNegativeStock: false,
      },
      {
        businessId,
        branchId,
        code: 'KITCHEN',
        name: 'Kitchen',
        locationType: LocationType.KITCHEN,
        isDefault: false,
        allowReceiving: false,
        allowSales: true,
        allowNegativeStock: false,
      },
      {
        businessId,
        branchId,
        code: 'GRILL',
        name: 'Grill',
        locationType: LocationType.GRILL,
        isDefault: false,
        allowReceiving: false,
        allowSales: true,
        allowNegativeStock: false,
      },
    ];
  }
  async createDefaults(manager: any, businessId: string, branchId: string) {
    return manager
      .getRepository(StockLocation)
      .save(this.defaultRows(businessId, branchId));
  }
  async create(
    userId: string,
    businessId: string,
    branchId: string,
    dto: CreateStockLocationDto,
  ) {
    const branch = await this.branches.findOneBy({
      id: branchId,
      businessId,
      status: BranchStatus.ACTIVE,
    });
    if (!branch) throw new NotFoundException('Active Branch not found');
    return this.db
      .transaction(async (m) => {
        const code = (await this.numbers.nextIfConfigured(m, businessId, branchId, 'STOCK_LOCATION') ?? dto.code)?.toUpperCase();
        if (!code) throw new UnprocessableEntityException('Location code is required when no number series is configured');
        if (
          await m
            .getRepository(StockLocation)
            .existsBy({ businessId, branchId, code })
        )
          throw new ConflictException('Location code already exists');
        if (dto.isDefault)
          await m
            .getRepository(StockLocation)
            .update(
              { businessId, branchId, isDefault: true },
              { isDefault: false },
            );
        const row = await m
          .getRepository(StockLocation)
          .save(
            m
              .getRepository(StockLocation)
              .create({ ...dto, code, businessId, branchId }),
          );
        return row;
      })
      .then(async (row) => {
        await this.audit.record({
          businessId,
          branchId,
          userId,
          action: 'STOCK_LOCATION_CREATED',
          entityType: 'StockLocation',
          entityId: row.id,
        });
        return row;
      });
  }
  list(businessId: string, branchId: string, q: StockLocationQueryDto) {
    return this.locations.findAndCount({
      where: {
        businessId,
        branchId,
        ...(q.locationType ? { locationType: q.locationType } : {}),
        ...(q.status ? { status: q.status } : {}),
        ...(q.allowReceiving === undefined
          ? {}
          : { allowReceiving: q.allowReceiving }),
        ...(q.allowSales === undefined ? {} : { allowSales: q.allowSales }),
        ...(q.search ? { name: ILike(`%${q.search}%`) } : {}),
      },
      take: q.limit,
      skip: (q.page - 1) * q.limit,
      order: { name: q.sortOrder },
    });
  }
  async get(businessId: string, id: string) {
    const r = await this.locations.findOneBy({ businessId, id });
    if (!r) throw new NotFoundException('Stock Location not found');
    return r;
  }
  async update(
    userId: string,
    businessId: string,
    id: string,
    dto: UpdateStockLocationDto,
  ) {
    const old = await this.get(businessId, id);
    return this.db
      .transaction(async (m) => {
        if (dto.isDefault)
          await m
            .getRepository(StockLocation)
            .update(
              { businessId, branchId: old.branchId, isDefault: true },
              { isDefault: false },
            );
        await m
          .getRepository(StockLocation)
          .update({ id, businessId }, { ...dto });
        return m
          .getRepository(StockLocation)
          .findOneByOrFail({ id, businessId });
      })
      .then(async (row) => {
        await this.audit.record({
          businessId,
          branchId: row.branchId,
          userId,
          action: 'STOCK_LOCATION_UPDATED',
          entityType: 'StockLocation',
          entityId: id,
        });
        return row;
      });
  }
  async setStatus(
    userId: string,
    businessId: string,
    id: string,
    status: LocationStatus,
  ) {
    const r = await this.get(businessId, id);
    if (r.isDefault && status === LocationStatus.INACTIVE)
      throw new UnprocessableEntityException(
        'Select a replacement default location first',
      );
    r.status = status;
    await this.locations.save(r);
    await this.audit.record({
      businessId,
      branchId: r.branchId,
      userId,
      action: 'STOCK_LOCATION_DEACTIVATED',
      entityType: 'StockLocation',
      entityId: id,
    });
    return r;
  }
  async setDefault(userId: string, businessId: string, id: string) {
    const r = await this.get(businessId, id);
    if (r.status !== LocationStatus.ACTIVE)
      throw new UnprocessableEntityException('Default location must be active');
    await this.db.transaction(async (m) => {
      await m
        .getRepository(StockLocation)
        .update(
          { businessId, branchId: r.branchId, isDefault: true },
          { isDefault: false },
        );
      await m
        .getRepository(StockLocation)
        .update({ id, businessId }, { isDefault: true });
    });
    await this.audit.record({
      businessId,
      branchId: r.branchId,
      userId,
      action: 'DEFAULT_STOCK_LOCATION_CHANGED',
      entityType: 'StockLocation',
      entityId: id,
    });
    return this.get(businessId, id);
  }
  async remove(businessId: string, id: string) {
    const r = await this.get(businessId, id);
    if (r.isDefault)
      throw new UnprocessableEntityException(
        'Default location cannot be deleted',
      );
    await this.locations.softDelete({ businessId, id });
  }
}
