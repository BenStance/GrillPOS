import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import { InventoryPostingService } from '../inventory/inventory-posting.service.js';
import { AuditService } from '../audit/audit.service.js';
import { ApprovalsService } from '../approvals/approvals.service.js';
import { AccountingService } from '../accounting/accounting.service.js';
import { NumberSequencesService } from '../number-sequences/number-sequences.service.js';
import type { AuthUser } from '../../common/interfaces/auth-user.interface.js';
@Injectable()
export class ControlledConsumptionService {
  constructor(
    private db: DataSource,
    private inventory: InventoryPostingService,
    private audit: AuditService,
    private approvals: ApprovalsService,
    private accounting: AccountingService,
    private numbers: NumberSequencesService,
  ) {}
  reasons(b: string, includeInactive = false) {
    return this.db.query(
      `SELECT * FROM controlled_consumption_reasons
       WHERE business_id=$1 AND ($2::boolean=true OR is_active=true)
       ORDER BY is_active DESC,name`,
      [b, includeInactive],
    );
  }
  private async nextDocumentNumber(
    m: any,
    businessId: string,
    branchId: string,
  ) {
    let number = await this.numbers.nextIfConfigured(m, businessId, branchId, 'CONTROLLED_CONSUMPTION');
    if (!number) {
      await m.query(
        `INSERT INTO number_sequences(business_id,branch_id,document_type,prefix,padding)
         VALUES($1,NULL,'CONTROLLED_CONSUMPTION','LSS-',6) ON CONFLICT DO NOTHING`,
        [businessId],
      );
      number = await this.numbers.nextIfConfigured(m, businessId, branchId, 'CONTROLLED_CONSUMPTION');
    }
    if (!number) throw new ConflictException('Controlled consumption sequence is not configured');
    return number;
  }
  createReason(b: string, u: AuthUser, d: any) {
    if (!d.code || !d.name || !d.consumptionType)
      throw new BadRequestException('Reason code, name and type are required');
    return this.db.query(
      `INSERT INTO controlled_consumption_reasons(business_id,code,name,consumption_type,description,default_approval_required,requires_notes,requires_attachment,requires_recipient,maximum_quantity_without_approval,maximum_value_without_approval) VALUES($1,$2,$3,$4::controlled_consumption_type,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
      [
        b,
        d.code,
        d.name,
        d.consumptionType,
        d.description ?? null,
        d.defaultApprovalRequired !== false,
        d.requiresNotes !== false,
        d.requiresAttachment === true,
        d.requiresRecipient === true,
        d.maximumQuantityWithoutApproval ?? null,
        d.maximumValueWithoutApproval ?? null,
      ],
    );
  }
  async updateReason(b: string, id: string, d: any) {
    const r = await this.db.query(
      `UPDATE controlled_consumption_reasons SET name=coalesce($3,name),description=coalesce($4,description),default_approval_required=coalesce($5,default_approval_required),requires_notes=coalesce($6,requires_notes),requires_recipient=coalesce($7,requires_recipient),updated_at=now() WHERE business_id=$1 AND id=$2 RETURNING *`,
      [
        b,
        id,
        d.name ?? null,
        d.description ?? null,
        d.defaultApprovalRequired ?? null,
        d.requiresNotes ?? null,
        d.requiresRecipient ?? null,
      ],
    );
    if (!r[0]) throw new NotFoundException('Consumption reason not found');
    return r[0];
  }
  status(b: string, id: string, active: boolean) {
    return this.db
      .query(
        `UPDATE controlled_consumption_reasons SET is_active=$3,updated_at=now() WHERE business_id=$1 AND id=$2 RETURNING *`,
        [b, id, active],
      )
      .then((r) => {
        if (!r[0]) throw new NotFoundException('Consumption reason not found');
        return r[0];
      });
  }
  async list(b: string, branch: string | null) {
    return this.db.query(
      `SELECT c.*,r.code reason_code,r.name reason_name FROM controlled_consumptions c JOIN controlled_consumption_reasons r ON r.id=c.reason_id WHERE c.business_id=$1 AND($2::uuid IS NULL OR c.branch_id=$2) ORDER BY c.transaction_date DESC LIMIT 100`,
      [b, branch],
    );
  }
  async detail(b: string, id: string) {
    const [c] = await this.db.query(
      `SELECT c.*,r.code reason_code,r.name reason_name FROM controlled_consumptions c JOIN controlled_consumption_reasons r ON r.id=c.reason_id WHERE c.business_id=$1 AND c.id=$2`,
      [b, id],
    );
    if (!c) throw new NotFoundException('Controlled consumption not found');
    c.lines = await this.db.query(
      `SELECT * FROM controlled_consumption_lines WHERE controlled_consumption_id=$1 ORDER BY created_at`,
      [id],
    );
    return c;
  }
  async update(b: string, id: string, d: any) {
    const r = await this.db.query(
      `UPDATE controlled_consumptions SET notes=coalesce($3,notes),recipient_type=coalesce($4::controlled_recipient_type,recipient_type),event_reference=coalesce($5,event_reference),updated_at=now(),version=version+1 WHERE business_id=$1 AND id=$2 AND status IN('DRAFT','RETURNED') RETURNING *`,
      [
        b,
        id,
        d.notes ?? null,
        d.recipientType ?? null,
        d.eventReference ?? null,
      ],
    );
    if (!r[0])
      throw new ConflictException(
        'Only draft or returned documents can be edited',
      );
    return this.detail(b, id);
  }
  async create(b: string, branch: string, u: AuthUser, d: any) {
    if (
      !d.stockLocationId ||
      !d.reasonId ||
      !Array.isArray(d.lines) ||
      !d.lines.length
    )
      throw new BadRequestException('Location, reason and lines are required');
    return this.db.transaction(async (m) => {
      const [reason] = await m.query(
        `SELECT * FROM controlled_consumption_reasons WHERE business_id=$1 AND id=$2 AND is_active=true`,
        [b, d.reasonId],
      );
      if (!reason) throw new BadRequestException('Invalid consumption reason');
      const documentNumber = await this.nextDocumentNumber(m, b, branch);
      const [c] = await m.query(
        `INSERT INTO controlled_consumptions(business_id,branch_id,stock_location_id,document_number,consumption_type,reason_id,recipient_type,recipient_user_id,customer_group_id,event_reference,notes,created_by) VALUES($1,$2,$3,$4,$5::controlled_consumption_type,$6,$7::controlled_recipient_type,$8,$9,$10,$11,$12) RETURNING *`,
        [
          b,
          branch,
          d.stockLocationId,
          documentNumber,
          d.consumptionType ?? reason.consumption_type,
          d.reasonId,
          d.recipientType ?? 'NONE',
          d.recipientUserId ?? null,
          d.customerGroupId ?? null,
          d.eventReference ?? null,
          d.notes ?? null,
          u.sub,
        ],
      );
      let tq = '0',
        tc = '0';
      for (const line of d.lines) {
        if (Number(line.quantity) <= 0)
          throw new BadRequestException('Line quantity must be positive');
        const [p] = await m.query(
          `SELECT p.*,coalesce((SELECT conversion_factor FROM product_unit_conversions x WHERE x.product_id=p.id AND x.from_unit_id=$2 AND x.to_unit_id=p.base_unit_id AND x.is_active=true LIMIT 1),CASE WHEN p.base_unit_id=$2 THEN 1 ELSE NULL END) factor FROM products p WHERE p.business_id=$1 AND p.id=$3 AND p.deleted_at IS NULL`,
          [b, line.unitId, line.productId],
        );
        if (!p || p.factor === null)
          throw new BadRequestException('Invalid product or unit conversion');
        const base = (Number(line.quantity) * Number(p.factor)).toFixed(4);
        const [bal] = await m.query(
          `SELECT average_unit_cost FROM inventory_balances WHERE business_id=$1 AND branch_id=$2 AND stock_location_id=$3 AND product_id=$4`,
          [b, branch, d.stockLocationId, line.productId],
        );
        const cost = Number(bal?.average_unit_cost ?? p.standard_cost ?? 0);
        const total = (Number(base) * cost).toFixed(2);
        await m.query(
          `INSERT INTO controlled_consumption_lines(controlled_consumption_id,product_id,unit_id,quantity,base_quantity,unit_cost,total_cost,batch_number,expiry_date,notes) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
          [
            c.id,
            line.productId,
            line.unitId,
            line.quantity,
            base,
            cost,
            total,
            line.batchNumber ?? null,
            line.expiryDate ?? null,
            line.notes ?? null,
          ],
        );
        tq = (Number(tq) + Number(base)).toFixed(4);
        tc = (Number(tc) + Number(total)).toFixed(2);
      }
      await m.query(
        `UPDATE controlled_consumptions SET total_quantity=$2,total_cost=$3,updated_at=now() WHERE id=$1`,
        [c.id, tq, tc],
      );
      await this.audit.record(
        {
          businessId: b,
          branchId: branch,
          userId: u.sub,
          action: 'CONTROLLED_CONSUMPTION_CREATED',
          module: 'CONTROLLED_CONSUMPTION',
          entityType: 'controlled_consumption',
          entityId: c.id,
          eventCategory: 'TRANSACTION',
          newValues: {
            documentNumber: c.document_number,
            totalQuantity: tq,
            totalCost: tc,
          },
        },
        m,
      );
      return this.detailWithManager(m, b, c.id);
    });
  }
  private async detailWithManager(m: any, b: string, id: string) {
    const [c] = await m.query(
      `SELECT * FROM controlled_consumptions WHERE business_id=$1 AND id=$2`,
      [b, id],
    );
    c.lines = await m.query(
      `SELECT * FROM controlled_consumption_lines WHERE controlled_consumption_id=$1`,
      [id],
    );
    return c;
  }
  async submit(b: string, branch: string, u: AuthUser, id: string) {
    const c = await this.detail(b, id);
    if (c.status !== 'DRAFT' && c.status !== 'RETURNED')
      throw new ConflictException(
        'Only draft or returned documents can be submitted',
      );
    const a = await this.approvals.submit(
      b,
      u,
      'CONTROLLED_CONSUMPTION',
      id,
      branch,
      {
        documentNumber: c.document_number,
        reason: c.reason_name,
        totalCost: c.total_cost,
        totalQuantity: c.total_quantity,
      },
      c.total_cost,
      c.total_quantity,
    );
    if (a.required)
      await this.db.query(
        `UPDATE controlled_consumptions SET status='PENDING_APPROVAL',approval_status='PENDING',approval_request_id=$2,submitted_by=$3,updated_at=now() WHERE business_id=$1 AND id=$4`,
        [b, a.request.id, u.sub, id],
      );
    else
      await this.db.query(
        `UPDATE controlled_consumptions SET status='APPROVED',approval_status='NOT_REQUIRED',submitted_by=$2,updated_at=now() WHERE business_id=$1 AND id=$3`,
        [b, u.sub, id],
      );
    await this.audit.record({
      businessId: b,
      branchId: branch,
      userId: u.sub,
      action: 'CONTROLLED_CONSUMPTION_SUBMITTED',
      module: 'CONTROLLED_CONSUMPTION',
      entityType: 'controlled_consumption',
      entityId: id,
      eventCategory: 'TRANSACTION',
    });
    return this.detail(b, id);
  }
  async post(b: string, branch: string, u: AuthUser, id: string) {
    const posted = await this.inventory.transaction(async (m) => {
      const [c] = await m.query(
        `SELECT * FROM controlled_consumptions WHERE business_id=$1 AND branch_id=$2 AND id=$3 FOR UPDATE`,
        [b, branch, id],
      );
      if (!c) throw new NotFoundException('Controlled consumption not found');
      if (c.status === 'POSTED') return c;
      if (!['APPROVED'].includes(c.status))
        throw new ConflictException(
          'Consumption requires approval before posting',
        );
      const lines = await m.query(
        `SELECT * FROM controlled_consumption_lines WHERE controlled_consumption_id=$1 ORDER BY product_id FOR UPDATE`,
        [id],
      );
      for (const l of lines)
        await this.inventory.post(m, {
          businessId: b,
          branchId: branch,
          stockLocationId: c.stock_location_id,
          productId: l.product_id,
          entryType: 'CONTROLLED_CONSUMPTION',
          documentType: 'CONTROLLED_CONSUMPTION',
          documentId: id,
          documentLineId: l.id,
          documentNumber: c.document_number,
          postingDate: c.transaction_date,
          quantity: (-Number(l.base_quantity)).toFixed(4),
          unitCost: l.unit_cost,
          userId: u.sub,
          batchNumber: l.batch_number,
          expiryDate: l.expiry_date,
        });
      await m.query(
        `UPDATE controlled_consumptions SET status='POSTED',posted_by=$2,posted_at=now(),updated_at=now() WHERE id=$1`,
        [id, u.sub],
      );
      await this.audit.record(
        {
          businessId: b,
          branchId: branch,
          userId: u.sub,
          action: 'CONTROLLED_CONSUMPTION_POSTED',
          module: 'CONTROLLED_CONSUMPTION',
          entityType: 'controlled_consumption',
          entityId: id,
          eventCategory: 'TRANSACTION',
          newValues: { status: 'POSTED' },
        },
        m,
      );
      return this.detailWithManager(m, b, id);
    });
    const amount = (posted.lines ?? []).reduce(
      (sum: number, line: any) =>
        sum + Number(line.base_quantity ?? 0) * Number(line.unit_cost ?? 0),
      0,
    );
    await this.accounting.postOperational(b, branch, u.sub, {
      sourceModule: 'CONTROLLED_CONSUMPTION',
      sourceDocumentType: 'CONTROLLED_CONSUMPTION',
      sourceDocumentId: posted.id,
      sourceDocumentNumber: posted.document_number,
      postingDate: posted.transaction_date,
      description: `Inventory loss: ${posted.document_number}`,
      debitAccountNumber: '6700',
      creditAccountNumber: '1200',
      amount,
    });
    return posted;
  }
  async cancel(b: string, u: AuthUser, id: string) {
    const r = await this.db.query(
      `UPDATE controlled_consumptions SET status='CANCELLED',updated_at=now() WHERE business_id=$1 AND id=$2 AND status NOT IN('POSTED','CANCELLED') RETURNING *`,
      [b, id],
    );
    if (!r[0])
      throw new ConflictException('Only unposted consumption may be cancelled');
    await this.audit.record({
      businessId: b,
      userId: u.sub,
      action: 'CONTROLLED_CONSUMPTION_CANCELLED',
      module: 'CONTROLLED_CONSUMPTION',
      entityType: 'controlled_consumption',
      entityId: id,
      eventCategory: 'TRANSACTION',
    });
    return r[0];
  }
}
