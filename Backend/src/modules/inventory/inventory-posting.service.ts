import { Injectable, UnprocessableEntityException } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import { DataSource } from 'typeorm';
export interface StockPosting {
  businessId: string;
  branchId: string;
  stockLocationId: string;
  productId: string;
  entryType: string;
  documentType: string;
  documentId: string;
  documentLineId: string;
  documentNumber: string;
  postingDate: Date;
  quantity: string;
  unitCost: string;
  userId: string;
  batchNumber?: string;
  expiryDate?: string;
}
@Injectable()
export class InventoryPostingService {
  constructor(private db: DataSource) {}
  transaction<T>(fn: (m: EntityManager) => Promise<T>) {
    return this.db.transaction('SERIALIZABLE', fn);
  }
  async post(m: EntityManager, p: StockPosting) {
    const existing = await m.query(
      `SELECT * FROM inventory_ledger_entries WHERE document_type=$1 AND document_id=$2 AND document_line_id=$3 AND entry_type=$4::inventory_entry_type AND stock_location_id=$5`,
      [
        p.documentType,
        p.documentId,
        p.documentLineId,
        p.entryType,
        p.stockLocationId,
      ],
    );
    if (existing[0]) return existing[0];
    const [scope] = await m.query(
      `SELECT l.allow_negative_stock,p.allow_negative_stock AS product_negative,p.track_inventory FROM stock_locations l JOIN products p ON p.id=$4 AND p.business_id=$1 WHERE l.id=$2 AND l.business_id=$1 AND l.branch_id=$3 AND l.status='ACTIVE' AND p.deleted_at IS NULL`,
      [p.businessId, p.stockLocationId, p.branchId, p.productId],
    );
    if (!scope || !scope.track_inventory)
      throw new UnprocessableEntityException(
        'Invalid stock location or inventory Product',
      );
    await m.query(
      `INSERT INTO inventory_balances(business_id,branch_id,stock_location_id,product_id) VALUES($1,$2,$3,$4) ON CONFLICT(business_id,stock_location_id,product_id) DO NOTHING`,
      [p.businessId, p.branchId, p.stockLocationId, p.productId],
    );
    const [balance] = await m.query(
      `SELECT * FROM inventory_balances WHERE business_id=$1 AND stock_location_id=$2 AND product_id=$3 FOR UPDATE`,
      [p.businessId, p.stockLocationId, p.productId],
    );
    const [calc] = await m.query(
      `SELECT ($1::numeric+$2::numeric) new_qty, CASE WHEN $2::numeric>0 AND ($1::numeric+$2::numeric)>0 THEN (($1::numeric*$3::numeric)+($2::numeric*$4::numeric))/($1::numeric+$2::numeric) ELSE $3::numeric END new_cost`,
      [
        balance.quantity_on_hand,
        p.quantity,
        balance.average_unit_cost,
        p.unitCost,
      ],
    );
    if (
      Number(calc.new_qty) < 0 &&
      !(scope.allow_negative_stock && scope.product_negative)
    )
      throw new UnprocessableEntityException('Insufficient stock');
    const [entry] = await m.query(
      `INSERT INTO inventory_ledger_entries(business_id,branch_id,stock_location_id,product_id,entry_type,document_type,document_id,document_line_id,document_number,posting_date,quantity,unit_cost,total_cost,batch_number,expiry_date,created_by) VALUES($1,$2,$3,$4,$5::inventory_entry_type,$6,$7,$8,$9,$10,$11,$12,round($11::numeric*$12::numeric,2),$13,$14,$15) RETURNING *`,
      [
        p.businessId,
        p.branchId,
        p.stockLocationId,
        p.productId,
        p.entryType,
        p.documentType,
        p.documentId,
        p.documentLineId,
        p.documentNumber,
        p.postingDate,
        p.quantity,
        p.unitCost,
        p.batchNumber,
        p.expiryDate,
        p.userId,
      ],
    );
    await m.query(
      `UPDATE inventory_balances SET quantity_on_hand=$2,available_quantity=$2-reserved_quantity,average_unit_cost=round($3,2),inventory_value=round($2*$3,2),updated_at=now() WHERE id=$1`,
      [balance.id, calc.new_qty, calc.new_cost],
    );
    return entry;
  }
}
