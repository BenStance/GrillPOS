import {
  ConflictException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import { NumberSequencesService } from '../number-sequences/number-sequences.service.js';
export interface GroupInput {
  code?: string;
  name: string;
  description?: string;
  priceListId?: string;
  defaultDiscountPercentage?: number;
  allowCredit?: boolean;
  defaultCreditLimit?: number;
}
@Injectable()
export class CustomerGroupsService {
  constructor(private db: DataSource, private numbers: NumberSequencesService) {}
  async list(b: string) {
    return this.db.query(
      `SELECT * FROM customer_groups WHERE business_id=$1 ORDER BY is_default DESC,name`,
      [b],
    );
  }
  async get(b: string, id: string) {
    const [r] = await this.db.query(
      `SELECT * FROM customer_groups WHERE business_id=$1 AND id=$2`,
      [b, id],
    );
    if (!r) throw new NotFoundException('Customer Group not found');
    return r;
  }
  async validate(b: string, d: GroupInput) {
    if (
      (d.defaultDiscountPercentage ?? 0) < 0 ||
      (d.defaultDiscountPercentage ?? 0) > 100
    )
      throw new UnprocessableEntityException(
        'Discount must be between 0 and 100',
      );
    if (d.priceListId) {
      const [x] = await this.db.query(
        `SELECT id FROM price_lists WHERE id=$1 AND business_id=$2`,
        [d.priceListId, b],
      );
      if (!x)
        throw new UnprocessableEntityException(
          'Price List does not belong to this Business',
        );
    }
  }
  async create(b: string, d: GroupInput) {
    await this.validate(b, d);
    try {
      const [r] = await this.db.transaction(async (m) => {
        const code = await this.numbers.nextIfConfigured(m, b, null, 'CUSTOMER_GROUP') ?? d.code;
        if (!code) throw new UnprocessableEntityException('Group code is required when no number series is configured');
        return m.query(
        `INSERT INTO customer_groups(business_id,code,name,description,price_list_id,default_discount_percentage,allow_credit,default_credit_limit) VALUES($1,upper($2),$3,$4,$5,$6,$7,$8) RETURNING *`,
        [
          b,
          code,
          d.name,
          d.description,
          d.priceListId,
          d.defaultDiscountPercentage ?? 0,
          d.allowCredit ?? false,
          d.defaultCreditLimit ?? 0,
        ],
        );
      });
      return r;
    } catch (e: any) {
      if (e.code === '23505')
        throw new ConflictException('Customer Group code already exists');
      throw e;
    }
  }
  async update(b: string, id: string, d: GroupInput) {
    const old = await this.get(b, id);
    await this.validate(b, d);
    const [r] = await this.db.query(
      `UPDATE customer_groups SET code=upper($3),name=$4,description=$5,price_list_id=$6,default_discount_percentage=$7,allow_credit=$8,default_credit_limit=$9,updated_at=now() WHERE id=$1 AND business_id=$2 RETURNING *`,
      [
        id,
        b,
        d.code ?? old.code,
        d.name,
        d.description,
        d.priceListId,
        d.defaultDiscountPercentage ?? 0,
        d.allowCredit ?? false,
        d.defaultCreditLimit ?? 0,
      ],
    );
    return r;
  }
  async status(b: string, id: string, v: boolean) {
    const g = await this.get(b, id);
    if (g.is_default && !v)
      throw new UnprocessableEntityException(
        'Select a replacement default first',
      );
    const [r] = await this.db.query(
      `UPDATE customer_groups SET is_active=$3,updated_at=now() WHERE id=$1 AND business_id=$2 RETURNING *`,
      [id, b, v],
    );
    return r;
  }
  async setDefault(b: string, id: string) {
    return this.db.transaction(async (m) => {
      const [r] = await m.query(
        `SELECT * FROM customer_groups WHERE id=$1 AND business_id=$2 AND is_active FOR UPDATE`,
        [id, b],
      );
      if (!r) throw new NotFoundException('Active Customer Group not found');
      await m.query(
        `UPDATE customer_groups SET is_default=false,updated_at=now() WHERE business_id=$1 AND is_default`,
        [b],
      );
      const [s] = await m.query(
        `UPDATE customer_groups SET is_default=true,updated_at=now() WHERE id=$1 RETURNING *`,
        [id],
      );
      return s;
    });
  }
}
