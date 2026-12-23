import {
  ConflictException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import { NumberSequencesService } from '../number-sequences/number-sequences.service.js';
import type { TableDto, TableQueryDto } from './service-tables.dto.js';
@Injectable()
export class ServiceTablesService {
  constructor(private db: DataSource, private numbers: NumberSequencesService) {}
  async branch(b: string, id: string) {
    const [r] = await this.db.query(
      `SELECT id FROM branches WHERE id=$1 AND business_id=$2 AND status='ACTIVE'`,
      [id, b],
    );
    if (!r) throw new NotFoundException('Active Branch not found');
  }
  list(b: string, q: TableQueryDto) {
    return this.db.query(
      `SELECT t.id,t.branch_id,t.code,t.name,t.section,t.capacity,t.display_order,t.operational_status,CASE WHEN t.operational_status='ACTIVE' AND active_tab.id IS NULL THEN 'AVAILABLE' WHEN t.operational_status='ACTIVE' THEN 'OCCUPIED' ELSE t.operational_status::text END occupancy_status,active_tab.id active_tab_id,active_tab.tab_number FROM service_tables t LEFT JOIN LATERAL(SELECT id,tab_number FROM sales_tabs st WHERE st.service_table_id=t.id AND st.status IN('OPEN','PARTIALLY_PAID','PAID') LIMIT 1)active_tab ON true WHERE t.business_id=$1 AND t.branch_id=$2 AND t.deleted_at IS NULL ORDER BY t.display_order,t.code LIMIT $3 OFFSET $4`,
      [b, q.branchId, q.limit, (q.page - 1) * q.limit],
    );
  }
  async get(b: string, id: string) {
    const [r] = await this.db.query(
      `SELECT t.*,st.id active_tab_id,st.tab_number FROM service_tables t LEFT JOIN sales_tabs st ON st.service_table_id=t.id AND st.status IN('OPEN','PARTIALLY_PAID','PAID') WHERE t.id=$1 AND t.business_id=$2 AND t.deleted_at IS NULL`,
      [id, b],
    );
    if (!r) throw new NotFoundException('Service Table not found');
    return r;
  }
  async create(b: string, d: TableDto) {
    await this.branch(b, d.branchId);
    try {
      return await this.db.transaction(async (m) => {
        const code = await this.numbers.nextIfConfigured(m, b, d.branchId, 'SERVICE_TABLE') ?? d.code;
        if (!code) throw new UnprocessableEntityException('Table code is required when no number series is configured');
        return (
        await m.query(
          `INSERT INTO service_tables(business_id,branch_id,code,name,section,capacity,display_order)VALUES($1,$2,upper($3),$4,$5,$6,$7)RETURNING *`,
          [
            b,
            d.branchId,
            code,
            d.name,
            d.section,
            d.capacity,
            d.displayOrder ?? 0,
          ],
        )
      )[0];
      });
    } catch (e: any) {
      if (e.code === '23505')
        throw new ConflictException('Table code already exists in this Branch');
      throw e;
    }
  }
  async update(b: string, id: string, d: TableDto) {
    const t = await this.get(b, id);
    if (t.branch_id !== d.branchId)
      throw new UnprocessableEntityException(
        'A Service Table cannot change Branch',
      );
    const [r] = await this.db.query(
      `UPDATE service_tables SET code=upper($3),name=$4,section=$5,capacity=$6,display_order=$7,updated_at=now()WHERE id=$1 AND business_id=$2 RETURNING *`,
      [id, b, d.code ?? t.code, d.name, d.section, d.capacity, d.displayOrder ?? 0],
    );
    return r;
  }
  async status(b: string, id: string, status: string) {
    const t = await this.get(b, id);
    if (t.active_tab_id && status !== 'ACTIVE')
      throw new ConflictException('An occupied Table cannot be deactivated');
    return (
      await this.db.query(
        `UPDATE service_tables SET operational_status=$3::service_table_status,updated_at=now()WHERE id=$1 AND business_id=$2 RETURNING *`,
        [id, b, status],
      )
    )[0];
  }
}
