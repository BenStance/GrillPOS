import {
  ConflictException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import { NumberSequencesService } from '../number-sequences/number-sequences.service.js';
import type {
  CreateSupplierDto,
  SupplierProductDto,
  SupplierQueryDto,
  UpdateSupplierDto,
} from './dto/supplier.dto.js';
@Injectable()
export class SuppliersService {
  constructor(private db: DataSource, private numbers: NumberSequencesService) {}
  async list(b: string, q: SupplierQueryDto) {
    const p = [b, q.limit, (q.page - 1) * q.limit] as unknown[];
    let filter = '';
    if (q.search) {
      p.push(`%${q.search}%`);
      filter += ` AND (name ILIKE $${p.length} OR code ILIKE $${p.length})`;
    }
    if (q.isActive !== undefined) {
      p.push(q.isActive);
      filter += ` AND is_active=$${p.length}`;
    }
    const data = await this.db.query(
      `SELECT id,code,name,contact_person AS "contactPerson",phone,email,payment_terms_days AS "paymentTermsDays",is_active AS "isActive",created_at AS "createdAt",count(*) OVER()::int AS "totalCount" FROM suppliers WHERE business_id=$1 AND deleted_at IS NULL${filter} ORDER BY name LIMIT $2 OFFSET $3`,
      p,
    );
    const total = data[0]?.totalCount ?? 0;
    for (const row of data) delete row.totalCount;
    return { data, total, page: q.page, limit: q.limit };
  }
  async get(b: string, id: string) {
    const [r] = await this.db.query(
      `SELECT id,code,name,contact_person AS "contactPerson",phone,email,tin,vrn,address,city,region,payment_terms_days AS "paymentTermsDays",credit_limit AS "creditLimit",notes,is_active AS "isActive",created_at AS "createdAt",updated_at AS "updatedAt" FROM suppliers WHERE id=$1 AND business_id=$2 AND deleted_at IS NULL`,
      [id, b],
    );
    if (!r) throw new NotFoundException('Supplier not found');
    return r;
  }
  async create(b: string, u: string, d: CreateSupplierDto) {
    try {
      const [r] = await this.db.transaction(async (m) => {
        const code = (await this.numbers.nextIfConfigured(m, b, null, 'SUPPLIER') ?? d.code)?.trim();
        if (!code) throw new ConflictException('Supplier code is required when no number series is configured');
        return m.query(
        `INSERT INTO suppliers(business_id,code,name,contact_person,phone,email,tin,vrn,address,city,region,payment_terms_days,credit_limit,notes,created_by) VALUES($1,upper($2),$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15) RETURNING *`,
        [
          b,
          code,
          d.name,
          d.contactPerson,
          d.phone,
          d.email,
          d.tin,
          d.vrn,
          d.address,
          d.city,
          d.region,
          d.paymentTermsDays ?? 0,
          d.creditLimit ?? 0,
          d.notes,
          u,
        ],
        );
      });
      return r;
    } catch (e: any) {
      if (e.code === '23505')
        throw new ConflictException('Supplier code already exists');
      throw e;
    }
  }
  async update(b: string, u: string, id: string, d: UpdateSupplierDto) {
    const old = await this.get(b, id);
    const [r] = await this.db.query(
      `UPDATE suppliers SET code=upper($3),name=$4,contact_person=$5,phone=$6,email=$7,tin=$8,vrn=$9,address=$10,city=$11,region=$12,payment_terms_days=$13,credit_limit=$14,notes=$15,updated_by=$2,updated_at=now() WHERE id=$1 AND business_id=$16 RETURNING *`,
      [
        id,
        u,
        d.code ?? old.code,
        d.name,
        d.contactPerson,
        d.phone,
        d.email,
        d.tin,
        d.vrn,
        d.address,
        d.city,
        d.region,
        d.paymentTermsDays ?? 0,
        d.creditLimit ?? 0,
        d.notes,
        b,
      ],
    );
    return r;
  }
  async status(b: string, id: string, v: boolean) {
    await this.get(b, id);
    const [r] = await this.db.query(
      `UPDATE suppliers SET is_active=$3,updated_at=now() WHERE id=$1 AND business_id=$2 RETURNING *`,
      [id, b, v],
    );
    return r;
  }
  async remove(b: string, id: string) {
    await this.get(b, id);
    await this.db.query(
      `UPDATE suppliers SET deleted_at=now(),is_active=false WHERE id=$1 AND business_id=$2`,
      [id, b],
    );
    return { deleted: true };
  }
  async products(b: string, id: string) {
    await this.get(b, id);
    return this.db.query(
      `SELECT sp.*,p.name product_name,p.sku,u.name unit_name,u.symbol unit_symbol FROM supplier_products sp JOIN products p ON p.id=sp.product_id JOIN units_of_measure u ON u.id=sp.purchase_unit_id WHERE sp.business_id=$1 AND sp.supplier_id=$2 ORDER BY sp.created_at DESC`,
      [b, id],
    );
  }
  async addProduct(b: string, id: string, d: SupplierProductDto) {
    await this.get(b, id);
    const [valid] = await this.db.query(
      `SELECT p.base_unit_id, EXISTS(SELECT 1 FROM product_unit_conversions c WHERE c.business_id=$1 AND c.product_id=p.id AND c.from_unit_id=$3 AND c.is_purchase_unit AND c.is_active) converted FROM products p WHERE p.id=$2 AND p.business_id=$1 AND p.is_active AND p.deleted_at IS NULL`,
      [b, d.productId, d.purchaseUnitId],
    );
    if (
      !valid ||
      (!(valid.base_unit_id === d.purchaseUnitId) && !valid.converted)
    )
      throw new UnprocessableEntityException(
        'Product or purchase unit is invalid',
      );
    return this.db.transaction(async (m) => {
      if (d.isPreferred)
        await m.query(
          `UPDATE supplier_products SET is_preferred=false,updated_at=now() WHERE business_id=$1 AND product_id=$2 AND purchase_unit_id=$3`,
          [b, d.productId, d.purchaseUnitId],
        );
      const [r] = await m.query(
        `INSERT INTO supplier_products(business_id,supplier_id,product_id,purchase_unit_id,supplier_product_code,latest_unit_cost,minimum_order_quantity,lead_time_days,is_preferred) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
        [
          b,
          id,
          d.productId,
          d.purchaseUnitId,
          d.supplierProductCode,
          d.latestUnitCost,
          d.minimumOrderQuantity,
          d.leadTimeDays,
          d.isPreferred ?? false,
        ],
      );
      return r;
    });
  }
  async setPreferred(b: string, id: string, rid: string) {
    return this.db.transaction(async (m) => {
      const [r] = await m.query(
        `SELECT * FROM supplier_products WHERE id=$1 AND supplier_id=$2 AND business_id=$3 AND is_active FOR UPDATE`,
        [rid, id, b],
      );
      if (!r) throw new NotFoundException('Supplier product not found');
      await m.query(
        `UPDATE supplier_products SET is_preferred=false WHERE business_id=$1 AND product_id=$2 AND purchase_unit_id=$3`,
        [b, r.product_id, r.purchase_unit_id],
      );
      const [saved] = await m.query(
        `UPDATE supplier_products SET is_preferred=true,updated_at=now() WHERE id=$1 RETURNING *`,
        [rid],
      );
      return saved;
    });
  }
}
