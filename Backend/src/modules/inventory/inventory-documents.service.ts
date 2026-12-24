import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import type { AuthUser } from '../../common/interfaces/auth-user.interface.js';
import { AuditService } from '../audit/audit.service.js';
import { NumberSequencesService } from '../number-sequences/number-sequences.service.js';
import { AccountingService } from '../accounting/accounting.service.js';
import { InventoryPostingService } from './inventory-posting.service.js';
import type {
  AdjustmentDto,
  CountDto,
  CountLinesDto,
  RequisitionDto,
  TransferDto,
} from './inventory.dto.js';

@Injectable()
export class InventoryDocumentsService {
  constructor(
    private db: DataSource,
    private posting: InventoryPostingService,
    private numbers: NumberSequencesService,
    private audit: AuditService,
    private accounting: AccountingService,
  ) {}
  private async number(
    m: EntityManager,
    b: string,
    branch: string,
    type: string,
  ) {
    return this.numbers.generateNextNumber({
      businessId: b,
      branchId: branch,
      documentType: type,
      queryRunner: m.queryRunner!,
    });
  }
  private async location(
    m: EntityManager,
    b: string,
    id: string,
    user?: AuthUser,
  ) {
    const [r] = await m.query(
      `SELECT l.*,br.name branch_name FROM stock_locations l JOIN branches br ON br.id=l.branch_id WHERE l.id=$1 AND l.business_id=$2 AND l.status='ACTIVE' AND l.deleted_at IS NULL AND ($3::boolean OR EXISTS(SELECT 1 FROM business_user_branches bub WHERE bub.business_user_id=$4::uuid AND bub.branch_id=l.branch_id AND bub.is_active))`,
      [id, b, user?.isBusinessOwner === true, user?.membershipId ?? null],
    );
    if (!r)
      throw new UnprocessableEntityException('Active stock location not found');
    return r;
  }
  private async documentAccess(
    table: string,
    businessId: string,
    user: AuthUser,
    id: string,
    manager: EntityManager = this.db.manager,
  ) {
    if (user.isBusinessOwner) return;
    const branchScope =
      table === 'stock_transfers'
        ? '(d.source_branch_id=bub.branch_id OR d.destination_branch_id=bub.branch_id)'
        : table === 'stock_requisitions'
          ? '(d.requesting_branch_id=bub.branch_id OR d.supplying_branch_id=bub.branch_id)'
          : 'd.branch_id=bub.branch_id';
    const [allowed] = await manager.query(
      `SELECT 1 FROM ${table} d JOIN business_user_branches bub ON bub.business_user_id=$3::uuid AND bub.is_active WHERE d.id=$1 AND d.business_id=$2 AND ${branchScope} LIMIT 1`,
      [id, businessId, user.membershipId],
    );
    if (!allowed) throw new NotFoundException('Inventory document not found');
  }
  private async lines(
    m: EntityManager,
    b: string,
    lines: Array<{ productId: string; unitId: string; quantity: number }>,
    signed = false,
  ) {
    if (!lines.length)
      throw new BadRequestException('At least one line is required');
    const seen = new Set<string>();
    const out = [];
    for (const x of lines) {
      if (
        (signed ? x.quantity === 0 : x.quantity <= 0) ||
        seen.has(`${x.productId}:${x.unitId}`)
      )
        throw new BadRequestException(
          'Lines require unique products/units and valid quantities',
        );
      seen.add(`${x.productId}:${x.unitId}`);
      const [p] = await m.query(
        `SELECT p.id,p.name,p.base_unit_id,p.standard_cost,p.track_inventory,c.conversion_factor FROM products p LEFT JOIN product_unit_conversions c ON c.product_id=p.id AND c.from_unit_id=$3 AND c.to_unit_id=p.base_unit_id AND c.is_active WHERE p.id=$2 AND p.business_id=$1 AND p.is_active AND p.deleted_at IS NULL`,
        [b, x.productId, x.unitId],
      );
      if (
        !p?.track_inventory ||
        (!(p.base_unit_id === x.unitId) && !p.conversion_factor)
      )
        throw new UnprocessableEntityException(
          'Invalid inventory product or unit',
        );
      out.push({
        ...x,
        baseQuantity:
          Number(x.quantity) *
          Number(p.base_unit_id === x.unitId ? 1 : p.conversion_factor),
        product: p,
      });
    }
    return out;
  }
  private async list(
    table: string,
    b: string,
    branch: string | null,
    page = 1,
    limit = 20,
    status?: string,
  ) {
    const values: any[] = [b, limit, (page - 1) * limit];
    let where = '';
    if (branch) {
      values.push(branch);
      const branchScope =
        table === 'stock_transfers'
          ? `(d.source_branch_id=$${values.length} OR d.destination_branch_id=$${values.length})`
          : table === 'stock_requisitions'
            ? `(d.requesting_branch_id=$${values.length} OR d.supplying_branch_id=$${values.length})`
            : `d.branch_id=$${values.length}`;
      where += ` AND ${branchScope}`;
    }
    if (status) {
      values.push(status);
      where += ` AND d.status::text=$${values.length}`;
    }
    const branchColumn =
      table === 'stock_transfers'
        ? 'source_branch_id'
        : table === 'stock_requisitions'
          ? 'requesting_branch_id'
          : 'branch_id';
    const locationJoin =
      table === 'stock_transfers'
        ? 'JOIN stock_locations sl ON sl.id=d.source_location_id JOIN stock_locations dl ON dl.id=d.destination_location_id'
        : table === 'stock_requisitions'
          ? 'JOIN stock_locations sl ON sl.id=d.supplying_location_id JOIN stock_locations dl ON dl.id=d.requesting_location_id'
          : 'JOIN stock_locations sl ON sl.id=d.stock_location_id';
    const select =
      table === 'stock_transfers'
        ? `,sl.name AS "sourceLocationName",dl.name AS "destinationLocationName"`
        : table === 'stock_requisitions'
          ? `,sl.name AS "supplyingLocationName",dl.name AS "requestingLocationName"`
          : ` ,sl.name AS "stockLocationName"`;
    const [items, count] = await Promise.all([
      this.db.query(
        `SELECT d.*,d.document_number AS "documentNumber",d.created_at AS "createdAt",d.updated_at AS "updatedAt",br.name AS "branchName"${select} FROM ${table} d JOIN branches br ON br.id=d.${branchColumn} ${locationJoin} WHERE d.business_id=$1${where} ORDER BY d.created_at DESC LIMIT $2 OFFSET $3`,
        values,
      ),
      this.db.query(
        `SELECT count(*)::int total FROM ${table} d WHERE d.business_id=$1 AND $2::int > 0 AND $3::int >= 0${where}`,
        values,
      ),
    ]);
    return { data: items, meta: { page, limit, total: count[0].total } };
  }
  adjustments(b: string, br: string | null, p = 1, l = 20, s?: string) {
    return this.list('stock_adjustments', b, br, p, l, s);
  }
  transfers(b: string, br: string | null, p = 1, l = 20, s?: string) {
    return this.list('stock_transfers', b, br, p, l, s);
  }
  counts(b: string, br: string | null, p = 1, l = 20, s?: string) {
    return this.list('stock_counts', b, br, p, l, s);
  }
  async countsForBranch(
    b: string,
    branch: string,
    user: AuthUser,
    page: number,
    limit: number,
    status?: string,
  ) {
    const [allowed] = await this.db.query(
      `SELECT 1 FROM branches br WHERE br.business_id=$1 AND br.id=$2 AND br.deleted_at IS NULL
       AND ($3::boolean OR EXISTS(SELECT 1 FROM business_user_branches bub JOIN user_roles ur ON ur.business_user_id=bub.business_user_id AND ur.is_active AND ur.revoked_at IS NULL AND (ur.branch_id IS NULL OR ur.branch_id=br.id) JOIN roles r ON r.id=ur.role_id AND r.business_id=$1 AND r.is_active JOIN role_permissions rp ON rp.role_id=r.id JOIN permissions p ON p.id=rp.permission_id AND p.code='stock_counts.view' AND p.is_active WHERE bub.business_user_id=$4 AND bub.branch_id=br.id AND bub.is_active))`,
      [b, branch, user.isBusinessOwner === true, user.membershipId],
    );
    if (!allowed)
      throw new NotFoundException('Stock count branch not accessible');
    return this.counts(b, branch, page, limit, status);
  }
  requisitions(b: string, br: string | null, p = 1, l = 20, s?: string) {
    return this.list('stock_requisitions', b, br, p, l, s);
  }
  private async detail(
    table: string,
    lineTable: string,
    fk: string,
    b: string,
    id: string,
    user: AuthUser,
  ) {
    await this.documentAccess(table, b, user, id);
    const joins =
      table === 'stock_transfers'
        ? ` JOIN stock_locations sl ON sl.id=d.source_location_id JOIN stock_locations dl ON dl.id=d.destination_location_id`
        : table === 'stock_requisitions'
          ? ` JOIN stock_locations sl ON sl.id=d.supplying_location_id JOIN stock_locations dl ON dl.id=d.requesting_location_id`
          : ` JOIN stock_locations sl ON sl.id=d.stock_location_id`;
    const locations =
      table === 'stock_transfers'
        ? `,sl.name AS "sourceLocationName",dl.name AS "destinationLocationName"`
        : table === 'stock_requisitions'
          ? `,sl.name AS "supplyingLocationName",dl.name AS "requestingLocationName"`
          : `,sl.name AS "stockLocationName"`;
    const [d] = await this.db.query(
      `SELECT d.*,d.document_number AS "documentNumber",d.created_at AS "createdAt",d.updated_at AS "updatedAt"${locations},(SELECT name FROM branches WHERE id=sl.branch_id) AS "branchName" FROM ${table} d${joins} WHERE d.business_id=$1 AND d.id=$2`,
      [b, id],
    );
    if (!d) throw new NotFoundException('Inventory document not found');
    d.lines = await this.db.query(
      `SELECT l.*,l.product_id AS "productId",l.unit_id AS "unitId",p.name AS "productName",p.sku,u.name AS "unitName",u.symbol AS "unitSymbol" FROM ${lineTable} l JOIN products p ON p.id=l.product_id JOIN units_of_measure u ON u.id=l.unit_id WHERE l.${fk}=$1 ORDER BY p.name`,
      [id],
    );
    return d;
  }
  adjustment(b: string, id: string, user: AuthUser) {
    return this.detail(
      'stock_adjustments',
      'stock_adjustment_lines',
      'stock_adjustment_id',
      b,
      id,
      user,
    );
  }
  transfer(b: string, id: string, user: AuthUser) {
    return this.detail(
      'stock_transfers',
      'stock_transfer_lines',
      'stock_transfer_id',
      b,
      id,
      user,
    );
  }
  count(b: string, id: string, user: AuthUser) {
    return this.detail(
      'stock_counts',
      'stock_count_lines',
      'stock_count_id',
      b,
      id,
      user,
    );
  }
  requisition(b: string, id: string, user: AuthUser) {
    return this.detail(
      'stock_requisitions',
      'stock_requisition_lines',
      'stock_requisition_id',
      b,
      id,
      user,
    );
  }
  async createAdjustment(b: string, u: AuthUser, d: AdjustmentDto) {
    return this.db.transaction(async (m) => {
      const loc = await this.location(m, b, d.stockLocationId, u);
      const lines = await this.lines(m, b, d.lines, true);
      const number = await this.number(m, b, loc.branch_id, 'STOCK_ADJUSTMENT');
      const [doc] = await m.query(
        `INSERT INTO stock_adjustments(business_id,branch_id,stock_location_id,document_number,document_date,reason,notes,created_by)VALUES($1,$2,$3,$4,$5,$6,$7,$8)RETURNING *`,
        [
          b,
          loc.branch_id,
          loc.id,
          number,
          d.documentDate ?? new Date(),
          d.reason,
          d.notes ?? null,
          u.sub,
        ],
      );
      for (const x of lines)
        await m.query(
          `INSERT INTO stock_adjustment_lines(stock_adjustment_id,product_id,unit_id,quantity,base_quantity,unit_cost,total_cost)VALUES($1,$2,$3,$4,$5,$6,round($5::numeric*$6::numeric,2))`,
          [
            doc.id,
            x.productId,
            x.unitId,
            x.quantity,
            x.baseQuantity,
            x.product.standard_cost,
          ],
        );
      await this.audit.record(
        {
          businessId: b,
          branchId: loc.branch_id,
          userId: u.sub,
          action: 'STOCK_ADJUSTMENT_CREATED',
          module: 'INVENTORY',
          entityType: 'StockAdjustment',
          entityId: doc.id,
          entityReference: number,
          eventCategory: 'TRANSACTION',
        },
        m,
      );
      return doc;
    });
  }
  async postAdjustment(b: string, u: AuthUser, id: string) {
    const posted = await this.posting.transaction(async (m) => {
      await this.documentAccess('stock_adjustments', b, u, id, m);
      const [d] = await m.query(
        `SELECT * FROM stock_adjustments WHERE id=$1 AND business_id=$2 FOR UPDATE`,
        [id, b],
      );
      if (!d) throw new NotFoundException('Adjustment not found');
      if (d.status === 'POSTED') return d;
      if (d.status !== 'DRAFT')
        throw new ConflictException('Only draft adjustment can be posted');
      if (!['NOT_REQUIRED', 'APPROVED'].includes(d.approval_status))
        throw new ConflictException('Adjustment approval is incomplete');
      const lines = await m.query(
        `SELECT * FROM stock_adjustment_lines WHERE stock_adjustment_id=$1`,
        [id],
      );
      for (const x of lines)
        await this.posting.post(m, {
          businessId: b,
          branchId: d.branch_id,
          stockLocationId: d.stock_location_id,
          productId: x.product_id,
          entryType:
            Number(x.base_quantity) > 0
              ? 'POSITIVE_ADJUSTMENT'
              : 'NEGATIVE_ADJUSTMENT',
          documentType: 'STOCK_ADJUSTMENT',
          documentId: id,
          documentLineId: x.id,
          documentNumber: d.document_number,
          postingDate: d.document_date,
          quantity: String(x.base_quantity),
          unitCost: String(x.unit_cost),
          userId: u.sub,
        });
      const [row] = await m.query(
        `UPDATE stock_adjustments SET status='POSTED',posted_by=$2,posted_at=now(),updated_at=now()WHERE id=$1 RETURNING *`,
        [id, u.sub],
      );
      await this.audit.record(
        {
          businessId: b,
          branchId: d.branch_id,
          userId: u.sub,
          action: 'STOCK_ADJUSTMENT_POSTED',
          module: 'INVENTORY',
          entityType: 'StockAdjustment',
          entityId: id,
          entityReference: d.document_number,
          eventCategory: 'TRANSACTION',
        },
        m,
      );
      return row;
    });
    await this.postInventoryVariance(b, u.sub, posted, 'STOCK_ADJUSTMENT');
    return posted;
  }
  async cancel(table: string, b: string, u: AuthUser, id: string) {
    await this.documentAccess(table, b, u, id);
    const [r] = await this.db.query(
      `UPDATE ${table} SET status='CANCELLED',cancelled_by=$3,cancelled_at=now(),updated_at=now()WHERE id=$1 AND business_id=$2 AND status='DRAFT' RETURNING *`,
      [id, b, u.sub],
    );
    if (!r)
      throw new ConflictException('Only a draft document can be cancelled');
    await this.audit.record({
      businessId: b,
      userId: u.sub,
      action: `${table}_CANCELLED`,
      module: 'INVENTORY',
      entityType: table,
      entityId: id,
      eventCategory: 'TRANSACTION',
    });
    return r;
  }
  async createTransfer(b: string, u: AuthUser, d: TransferDto) {
    return this.db.transaction((m) =>
      this.createTransferWithManager(m, b, u, d),
    );
  }
  private async createTransferWithManager(
    m: EntityManager,
    b: string,
    u: AuthUser,
    d: TransferDto,
  ) {
    const src = await this.location(m, b, d.sourceLocationId, u),
      dst = await this.location(m, b, d.destinationLocationId, u);
    if (src.id === dst.id)
      throw new BadRequestException('Source and destination must differ');
    const lines = await this.lines(m, b, d.lines);
    const number = await this.number(m, b, src.branch_id, 'STOCK_TRANSFER');
    const [doc] = await m.query(
      `INSERT INTO stock_transfers(business_id,source_branch_id,destination_branch_id,source_location_id,destination_location_id,document_number,transfer_date,notes,created_by)VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)RETURNING *`,
      [
        b,
        src.branch_id,
        dst.branch_id,
        src.id,
        dst.id,
        number,
        d.transferDate ?? new Date(),
        d.notes ?? null,
        u.sub,
      ],
    );
    for (const x of lines)
      await m.query(
        `INSERT INTO stock_transfer_lines(stock_transfer_id,product_id,unit_id,quantity,base_quantity)VALUES($1,$2,$3,$4,$5)`,
        [doc.id, x.productId, x.unitId, x.quantity, x.baseQuantity],
      );
    return doc;
  }
  async dispatch(b: string, u: AuthUser, id: string) {
    return this.posting.transaction(async (m) => {
      await this.documentAccess('stock_transfers', b, u, id, m);
      const [d] = await m.query(
        `SELECT * FROM stock_transfers WHERE id=$1 AND business_id=$2 FOR UPDATE`,
        [id, b],
      );
      if (!d) throw new NotFoundException('Transfer not found');
      if (d.status !== 'DRAFT')
        throw new ConflictException('Only draft transfer can be dispatched');
      const lines = await m.query(
        `SELECT l.*,coalesce(ib.average_unit_cost,p.standard_cost,0) cost FROM stock_transfer_lines l JOIN products p ON p.id=l.product_id LEFT JOIN inventory_balances ib ON ib.product_id=l.product_id AND ib.stock_location_id=$2 WHERE l.stock_transfer_id=$1`,
        [id, d.source_location_id],
      );
      for (const x of lines) {
        await this.posting.post(m, {
          businessId: b,
          branchId: d.source_branch_id,
          stockLocationId: d.source_location_id,
          productId: x.product_id,
          entryType: 'TRANSFER_OUT',
          documentType: 'STOCK_TRANSFER',
          documentId: id,
          documentLineId: x.id,
          documentNumber: d.document_number,
          postingDate: new Date(),
          quantity: String(-Number(x.base_quantity)),
          unitCost: String(x.cost),
          userId: u.sub,
        });
        await m.query(
          `UPDATE stock_transfer_lines SET unit_cost=$2 WHERE id=$1`,
          [x.id, x.cost],
        );
      }
      return (
        await m.query(
          `UPDATE stock_transfers SET status='DISPATCHED',dispatched_by=$2,dispatched_at=now(),updated_at=now()WHERE id=$1 RETURNING *`,
          [id, u.sub],
        )
      )[0];
    });
  }
  async receive(b: string, u: AuthUser, id: string) {
    return this.posting.transaction(async (m) => {
      await this.documentAccess('stock_transfers', b, u, id, m);
      const [d] = await m.query(
        `SELECT * FROM stock_transfers WHERE id=$1 AND business_id=$2 FOR UPDATE`,
        [id, b],
      );
      if (!d) throw new NotFoundException('Transfer not found');
      if (d.status !== 'DISPATCHED')
        throw new ConflictException('Only dispatched transfer can be received');
      const lines = await m.query(
        `SELECT * FROM stock_transfer_lines WHERE stock_transfer_id=$1`,
        [id],
      );
      for (const x of lines)
        await this.posting.post(m, {
          businessId: b,
          branchId: d.destination_branch_id,
          stockLocationId: d.destination_location_id,
          productId: x.product_id,
          entryType: 'TRANSFER_IN',
          documentType: 'STOCK_TRANSFER',
          documentId: id,
          documentLineId: x.id,
          documentNumber: d.document_number,
          postingDate: new Date(),
          quantity: String(x.base_quantity),
          unitCost: String(x.unit_cost),
          userId: u.sub,
        });
      const row = (
        await m.query(
          `UPDATE stock_transfers SET status='RECEIVED',received_by=$2,received_at=now(),updated_at=now()WHERE id=$1 RETURNING *`,
          [id, u.sub],
        )
      )[0];
      await m.query(
        `UPDATE stock_requisitions SET status='FULFILLED',fulfilled_by=$2,fulfilled_at=now(),updated_at=now()WHERE linked_transfer_id=$1 AND status='SUBMITTED'`,
        [id, u.sub],
      );
      return row;
    });
  }
  async createCount(b: string, u: AuthUser, d: CountDto) {
    return this.db.transaction(async (m) => {
      const loc = await this.location(m, b, d.stockLocationId, u);
      const number = await this.number(m, b, loc.branch_id, 'STOCK_COUNT');
      const [doc] = await m.query(
        `INSERT INTO stock_counts(business_id,branch_id,stock_location_id,document_number,count_date,cutoff_at,notes,created_by)VALUES($1,$2,$3,$4,$5,now(),$6,$7)RETURNING *`,
        [
          b,
          loc.branch_id,
          loc.id,
          number,
          d.countDate ?? new Date(),
          d.notes ?? null,
          u.sub,
        ],
      );
      await m.query(
        `INSERT INTO stock_count_lines(stock_count_id,product_id,unit_id,expected_quantity)SELECT $1,p.id,p.base_unit_id,coalesce(ib.quantity_on_hand,0)FROM products p LEFT JOIN inventory_balances ib ON ib.business_id=$2 AND ib.stock_location_id=$3 AND ib.branch_id=$4 AND ib.product_id=p.id WHERE p.business_id=$2 AND p.track_inventory AND p.is_active AND p.deleted_at IS NULL`,
        [doc.id, b, loc.id, loc.branch_id],
      );
      return doc;
    });
  }
  async saveCount(b: string, u: AuthUser, id: string, d: CountLinesDto) {
    return this.db.transaction(async (m) => {
      await this.documentAccess('stock_counts', b, u, id, m);
      const [doc] = await m.query(
        `SELECT * FROM stock_counts WHERE id=$1 AND business_id=$2 FOR UPDATE`,
        [id, b],
      );
      if (!doc) throw new NotFoundException('Count not found');
      if (doc.status !== 'DRAFT')
        throw new ConflictException('Posted or cancelled count is immutable');
      for (const x of d.lines) {
        const [result] = await m.query(
          `UPDATE stock_count_lines SET counted_quantity=$3,notes=$4,counted_by=$5,counted_at=now()WHERE id=$1 AND stock_count_id=$2 RETURNING id`,
          [x.lineId, id, x.countedQuantity, x.notes ?? null, u.sub],
        );
        if (!result.length) throw new BadRequestException('Invalid count line');
      }
      doc.lines = await m.query(
        `SELECT l.*,l.product_id AS "productId",l.unit_id AS "unitId",p.name AS "productName",p.sku,u.name AS "unitName",u.symbol AS "unitSymbol" FROM stock_count_lines l JOIN products p ON p.id=l.product_id JOIN units_of_measure u ON u.id=l.unit_id WHERE l.stock_count_id=$1 ORDER BY p.name`,
        [id],
      );
      return doc;
    });
  }
  async postCount(b: string, u: AuthUser, id: string) {
    const posted = await this.posting.transaction(async (m) => {
      await this.documentAccess('stock_counts', b, u, id, m);
      const [d] = await m.query(
        `SELECT * FROM stock_counts WHERE id=$1 AND business_id=$2 FOR UPDATE`,
        [id, b],
      );
      if (!d) throw new NotFoundException('Count not found');
      if (d.status === 'POSTED') return d;
      if (d.status !== 'DRAFT')
        throw new ConflictException('Only draft count can be posted');
      const lines = await m.query(
        `SELECT l.*,coalesce(ib.average_unit_cost,p.standard_cost,0) cost FROM stock_count_lines l JOIN products p ON p.id=l.product_id LEFT JOIN inventory_balances ib ON ib.product_id=l.product_id AND ib.stock_location_id=$2 WHERE l.stock_count_id=$1`,
        [id, d.stock_location_id],
      );
      if (
        lines.some((x: Record<string, unknown>) => x.counted_quantity === null)
      )
        throw new ConflictException(
          'Every item must be counted; zero must be entered explicitly',
        );
      for (const x of lines) {
        const difference =
          Number(x.counted_quantity) - Number(x.expected_quantity);
        if (difference !== 0)
          await this.posting.post(m, {
            businessId: b,
            branchId: d.branch_id,
            stockLocationId: d.stock_location_id,
            productId: x.product_id,
            entryType: difference > 0 ? 'STOCK_COUNT_GAIN' : 'STOCK_COUNT_LOSS',
            documentType: 'STOCK_COUNT',
            documentId: id,
            documentLineId: x.id,
            documentNumber: d.document_number,
            postingDate: new Date(),
            quantity: String(difference),
            unitCost: String(x.cost),
            userId: u.sub,
          });
      }
      const [[count]] = await m.query(
        `UPDATE stock_counts SET status='POSTED',posted_by=$2,posted_at=now(),updated_at=now()WHERE id=$1 RETURNING *`,
        [id, u.sub],
      );
      return count;
    });
    await this.postInventoryVariance(b, u.sub, posted, 'STOCK_COUNT');
    return posted;
  }
  private async postInventoryVariance(
    b: string,
    userId: string,
    document: any,
    type: 'STOCK_ADJUSTMENT' | 'STOCK_COUNT',
  ) {
    const [row] = await this.db.query(
      `SELECT coalesce(sum(total_cost),0)::numeric movement FROM inventory_ledger_entries WHERE business_id=$1 AND document_type=$2 AND document_id=$3`,
      [b, type, document.id],
    );
    const movement = Number(row.movement);
    if (!movement) return;
    await this.accounting.postOperational(b, document.branch_id, userId, {
      sourceModule: 'INVENTORY',
      sourceDocumentType: type,
      sourceDocumentId: document.id,
      sourceDocumentNumber: document.document_number,
      postingDate: new Date().toISOString().slice(0, 10),
      description: `${type.replace('_', ' ')}: ${document.document_number}`,
      debitAccountNumber: movement > 0 ? '1200' : '5300',
      creditAccountNumber: movement > 0 ? '5300' : '1200',
      amount: Math.abs(movement),
    });
  }
  async createRequisition(b: string, u: AuthUser, d: RequisitionDto) {
    return this.db.transaction(async (m) => {
      const req = await this.location(m, b, d.requestingLocationId, u),
        sup = await this.location(m, b, d.supplyingLocationId, u);
      if (req.id === sup.id)
        throw new BadRequestException(
          'Requesting and supplying locations must differ',
        );
      const lines = await this.lines(m, b, d.lines);
      const number = await this.number(
        m,
        b,
        req.branch_id,
        'STOCK_REQUISITION',
      );
      const [doc] = await m.query(
        `INSERT INTO stock_requisitions(business_id,requesting_branch_id,requesting_location_id,supplying_branch_id,supplying_location_id,document_number,required_date,reason,notes,created_by)VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)RETURNING *`,
        [
          b,
          req.branch_id,
          req.id,
          sup.branch_id,
          sup.id,
          number,
          d.requiredDate ?? null,
          d.reason,
          d.notes ?? null,
          u.sub,
        ],
      );
      for (const x of lines)
        await m.query(
          `INSERT INTO stock_requisition_lines(stock_requisition_id,product_id,unit_id,requested_quantity)VALUES($1,$2,$3,$4)`,
          [doc.id, x.productId, x.unitId, x.quantity],
        );
      return doc;
    });
  }
  async submitRequisition(b: string, u: AuthUser, id: string) {
    await this.documentAccess('stock_requisitions', b, u, id);
    const [r] = await this.db.query(
      `UPDATE stock_requisitions SET status='SUBMITTED',submitted_at=now(),updated_at=now()WHERE id=$1 AND business_id=$2 AND status='DRAFT' RETURNING *`,
      [id, b],
    );
    if (!r)
      throw new ConflictException('Only draft requisition can be submitted');
    return r;
  }
  async fulfilRequisition(b: string, u: AuthUser, id: string) {
    return this.db.transaction(async (m) => {
      await this.documentAccess('stock_requisitions', b, u, id, m);
      const [r] = await m.query(
        `SELECT * FROM stock_requisitions WHERE id=$1 AND business_id=$2 FOR UPDATE`,
        [id, b],
      );
      if (!r) throw new NotFoundException('Requisition not found');
      if (r.status !== 'SUBMITTED' || r.linked_transfer_id)
        throw new ConflictException(
          'Requisition is not available for fulfilment',
        );
      const lines = await m.query(
        `SELECT * FROM stock_requisition_lines WHERE stock_requisition_id=$1`,
        [id],
      );
      const transfer = await this.createTransferWithManager(m, b, u, {
        sourceLocationId: r.supplying_location_id,
        destinationLocationId: r.requesting_location_id,
        notes: `Created from requisition ${r.document_number}`,
        lines: lines.map((x: Record<string, unknown>) => ({
          productId: x.product_id,
          unitId: x.unit_id,
          quantity: Number(x.requested_quantity),
        })),
      });
      await m.query(
        `UPDATE stock_requisitions SET linked_transfer_id=$2,updated_at=now()WHERE id=$1`,
        [id, transfer.id],
      );
      return transfer;
    });
  }
}
