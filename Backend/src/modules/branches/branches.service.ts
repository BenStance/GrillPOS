import {
  ConflictException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, ILike, Repository } from 'typeorm';
import { AuditService } from '../audit/audit.service.js';
import { StockLocationsService } from '../stock-locations/stock-locations.service.js';
import { NumberSequencesService } from '../number-sequences/number-sequences.service.js';
import { SubscriptionsService } from '../subscriptions/subscriptions.service.js';
import type {
  BranchQueryDto,
  CreateBranchDto,
  UpdateBranchDto,
} from './dto/branch.dto.js';
import { Branch, BranchStatus } from './entities/branch.entity.js';
@Injectable()
export class BranchesService {
  constructor(
    private db: DataSource,
    @InjectRepository(Branch) private branches: Repository<Branch>,
    private subs: SubscriptionsService,
    private locations: StockLocationsService,
    private audit: AuditService,
    private numbers: NumberSequencesService,
  ) {}
  async create(userId: string, businessId: string, dto: CreateBranchDto) {
    const row = await this.db.transaction(async (m) => {
      await this.subs.assertBranchCapacity(m, businessId);
      const repo = m.getRepository(Branch);
      const code = (await this.numbers.nextIfConfigured(m, businessId, null, 'BRANCH') ?? dto.code)?.toUpperCase();
      if (!code) throw new UnprocessableEntityException('Branch code is required when no number series is configured');
      if (await repo.exists({ where: { businessId, code }, withDeleted: true }))
        throw new ConflictException('Branch code already exists');
      const count = await repo.countBy({
        businessId,
        status: BranchStatus.ACTIVE,
      });
      const branch = await repo.save(
        repo.create({ ...dto, businessId, code, isMainBranch: count === 0 }),
      );
      if (dto.createDefaultLocations !== false)
        await this.locations.createDefaults(m, businessId, branch.id);
      return branch;
    });
    await this.audit.record({
      businessId,
      branchId: row.id,
      userId,
      action: 'BRANCH_CREATED',
      entityType: 'Branch',
      entityId: row.id,
    });
    return row;
  }
  list(businessId: string, q: BranchQueryDto) {
    return this.branches.findAndCount({
      where: {
        businessId,
        ...(q.status ? { status: q.status } : {}),
        ...(q.search ? { name: ILike(`%${q.search}%`) } : {}),
      },
      take: q.limit,
      skip: (q.page - 1) * q.limit,
      order: { name: q.sortOrder },
    });
  }
  async get(businessId: string, id: string) {
    const b = await this.branches.findOneBy({ businessId, id });
    if (!b) throw new NotFoundException('Branch not found');
    return b;
  }
  async update(
    userId: string,
    businessId: string,
    id: string,
    dto: UpdateBranchDto,
  ) {
    await this.get(businessId, id);
    const { createDefaultLocations: _, ...fields } = dto;
    await this.branches.update(
      { businessId, id },
      { ...fields, ...(dto.code ? { code: dto.code.toUpperCase() } : {}) },
    );
    await this.audit.record({
      businessId,
      branchId: id,
      userId,
      action: 'BRANCH_UPDATED',
      entityType: 'Branch',
      entityId: id,
    });
    return this.get(businessId, id);
  }
  async status(
    userId: string,
    businessId: string,
    id: string,
    status: BranchStatus,
  ) {
    const branch = await this.db.transaction(async (m) => {
      await m.query('SELECT id FROM businesses WHERE id=$1 FOR UPDATE', [businessId]);
      const repo = m.getRepository(Branch);
      const branch = await repo.findOneBy({ businessId, id });
      if (!branch) throw new NotFoundException('Branch not found');
      if (branch.status === status) return branch;
      if (status === BranchStatus.ACTIVE) {
        await this.subs.assertBranchCapacity(m, businessId);
      } else {
        if (branch.isMainBranch)
          throw new UnprocessableEntityException('Set another main Branch first');
        if ((await repo.countBy({ businessId, status: BranchStatus.ACTIVE })) <= 1)
          throw new UnprocessableEntityException('The only active Branch cannot be deactivated');
      }
      branch.status = status;
      return repo.save(branch);
    });
    await this.audit.record({
      businessId,
      branchId: id,
      userId,
      action: status === BranchStatus.ACTIVE ? 'BRANCH_ACTIVATED' : 'BRANCH_DEACTIVATED',
      entityType: 'Branch',
      entityId: id,
    });
    return branch;
  }
  async setMain(userId: string, businessId: string, id: string) {
    const branch = await this.get(businessId, id);
    if (branch.status !== BranchStatus.ACTIVE)
      throw new UnprocessableEntityException('Main Branch must be active');
    await this.db.transaction(async (m) => {
      await m
        .getRepository(Branch)
        .update({ businessId, isMainBranch: true }, { isMainBranch: false });
      await m
        .getRepository(Branch)
        .update({ businessId, id }, { isMainBranch: true });
    });
    await this.audit.record({
      businessId,
      branchId: id,
      userId,
      action: 'MAIN_BRANCH_CHANGED',
      entityType: 'Branch',
      entityId: id,
    });
    return this.get(businessId, id);
  }
  async remove(businessId: string, id: string) {
    const branch = await this.get(businessId, id);
    if (branch.isMainBranch)
      throw new UnprocessableEntityException('Set another main Branch first');
    if (
      (await this.branches.countBy({
        businessId,
        status: BranchStatus.ACTIVE,
      })) <= 1
    )
      throw new UnprocessableEntityException(
        'The only active Branch cannot be deleted',
      );
    await this.branches.softDelete({ businessId, id });
  }
}
