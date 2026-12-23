import {
  ConflictException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { InventoryPostingService } from '../inventory/inventory-posting.service.js';
import { AuditService } from '../audit/audit.service.js';
import { AccountingService } from '../accounting/accounting.service.js';
import { NumberSequencesService } from '../number-sequences/number-sequences.service.js';
import type { AuthUser } from '../../common/interfaces/auth-user.interface.js';
import type {
  CreatePoDto,
  CreatePurchaseReturnDto,
  CreateReceiptDto,
  CreateSupplierInvoiceDto,
  ListDto,
  PurchaseLineDto,
  UpdatePoDto,
} from './purchasing.dto.js';
@Injectable()
export class PurchasingService {
  constructor(
    private db: DataSource,
    private inventory: InventoryPostingService,
    private audit: AuditService,
    private accounting: AccountingService,
    private numbers: NumberSequencesService,
  ) {}
  assertRequestedBranch(user: AuthUser, branchId: string) {
    if (!user.isBusinessOwner && user.branchId !== branchId)
      throw new UnprocessableEntityException(
        'Select an assigned branch before continuing',
      );
  }
  async assertDocumentAccess(
    table: string,
    businessId: string,
    id: string,
    user: AuthUser,
  ) {
    const allowed = new Set([
      'purchase_orders',
      'goods_receipts',
      'supplier_invoices',
      'purchase_returns',
    ]);
    if (!allowed.has(table)) throw new NotFoundException('Document not found');
    const [document] = await this.db.query(
      `SELECT branch_id FROM ${table} WHERE id=$1 AND business_id=$2`,
      [id, businessId],
    );
    if (!document) throw new NotFoundException('Document not found');
    this.assertRequestedBranch(user, document.branch_id);
  }
  async factor(
    m: EntityManager,
    b: string,
    p: string,
    u: string,
    purchase = true,
  ) {
    const [r] = await m.query(
      `SELECT p.base_unit_id,c.conversion_factor,c.is_purchase_unit FROM products p LEFT JOIN product_unit_conversions c ON c.product_id=p.id AND c.from_unit_id=$3 AND c.to_unit_id=p.base_unit_id AND c.business_id=$1 AND c.is_active WHERE p.id=$2 AND p.business_id=$1 AND p.is_active AND p.deleted_at IS NULL`,
      [b, p, u],
    );
    if (
      !r ||
      (!(r.base_unit_id === u) &&
        (!r.conversion_factor || (purchase && !r.is_purchase_unit)))
    )
      throw new UnprocessableEntityException('Invalid Product unit');
    return r.base_unit_id === u ? '1' : r.conversion_factor;
  }
  async totals<T extends PurchaseLineDto>(
    m: EntityManager,
    b: string,
    lines: T[],
  ) {
    const out = [];
    for (const l of lines) {
      const f = await this.factor(m, b, l.productId, l.unitId);
      const [t] = await m.query(
        `SELECT round($1::numeric*$2::numeric,4) base_quantity,round(greatest(0,$1::numeric*$3::numeric-$4::numeric),2) net,round(greatest(0,$1::numeric*$3::numeric-$4::numeric)*$5::numeric/100,2) tax,round(greatest(0,$1::numeric*$3::numeric-$4::numeric)*(1+$5::numeric/100),2) line_total`,
        [l.quantity, f, l.unitCost, l.discountAmount ?? 0, l.taxRate ?? 0],
      );
      out.push({
        ...l,
        baseQuantity: t.base_quantity,
        net: t.net,
        taxAmount: t.tax,
        lineTotal: t.line_total,
      });
    }
    return out;
  }
  async list(table: string, b: string, q: ListDto) {
    const allowed = new Set(['purchase_orders', 'goods_receipts']);
    if (!allowed.has(table))
      throw new NotFoundException('Document collection not found');
    const p: unknown[] = [b];
    const clauses = ['d.business_id=$1'];
    if (q.branchId) {
      p.push(q.branchId);
      clauses.push(`d.branch_id=$${p.length}`);
    }
    if (q.supplierId) {
      p.push(q.supplierId);
      clauses.push(`d.supplier_id=$${p.length}`);
    }
    if (q.status) {
      p.push(q.status);
      clauses.push(`d.status::text=$${p.length}`);
    }
    if (q.search?.trim()) {
      p.push(`%${q.search.trim()}%`);
      const referenceColumn =
        table === 'purchase_orders'
          ? 'supplier_reference'
          : 'supplier_delivery_number';
      clauses.push(
        `(d.document_number ILIKE $${p.length} OR coalesce(d.${referenceColumn},'') ILIKE $${p.length} OR s.name ILIKE $${p.length})`,
      );
    }
    const where = clauses.join(' AND ');
    const [{ total }] = await this.db.query(
      `SELECT count(*)::int total FROM ${table} d JOIN suppliers s ON s.id=d.supplier_id WHERE ${where}`,
      p,
    );
    p.push(q.limit, (q.page - 1) * q.limit);
    const data = await this.db.query(
      `SELECT d.*,s.name supplier_name,br.name branch_name FROM ${table} d JOIN suppliers s ON s.id=d.supplier_id JOIN branches br ON br.id=d.branch_id WHERE ${where} ORDER BY d.created_at DESC LIMIT $${p.length - 1} OFFSET $${p.length}`,
      p,
    );
    return { data, total, page: q.page, limit: q.limit };
  }
  async get(
    table: string,
    b: string,
    id: string,
    lineTable: string,
    fk: string,
  ) {
    const allowed = new Set([
      'purchase_orders',
      'goods_receipts',
      'supplier_invoices',
      'purchase_returns',
    ]);
    const lineAllowed = new Set([
      'purchase_order_lines',
      'goods_receipt_lines',
      'supplier_invoice_lines',
      'purchase_return_lines',
    ]);
    if (!allowed.has(table) || !lineAllowed.has(lineTable))
      throw new NotFoundException('Document not found');
    const [r] = await this.db.query(
      `SELECT d.*,s.name supplier_name,br.name branch_name FROM ${table} d JOIN suppliers s ON s.id=d.supplier_id JOIN branches br ON br.id=d.branch_id WHERE d.id=$1 AND d.business_id=$2`,
      [id, b],
    );
    if (!r) throw new NotFoundException('Document not found');
    r.lines = await this.db.query(
      `SELECT l.*,p.name product_name,u.name unit_name,u.symbol unit_symbol FROM ${lineTable} l JOIN products p ON p.id=l.product_id JOIN units_of_measure u ON u.id=l.unit_id WHERE l.${fk}=$1 ORDER BY l.created_at`,
      [id],
    );
    return r;
  }
  async createPo(b: string, u: string, d: CreatePoDto) {
    return this.db.transaction(async (m) => {
      const [s] = await m.query(
        `SELECT id FROM suppliers WHERE id=$1 AND business_id=$2 AND is_active AND deleted_at IS NULL`,
        [d.supplierId, b],
      );
      const [br] = await m.query(
        `SELECT id FROM branches WHERE id=$1 AND business_id=$2 AND status='ACTIVE'`,
        [d.branchId, b],
      );
      if (!s || !br)
        throw new UnprocessableEntityException(
          'Active Supplier or Branch not found',
        );
      for (const l of d.lines) {
        const [x] = await m.query(
          `SELECT id FROM supplier_products WHERE supplier_id=$1 AND business_id=$2 AND product_id=$3 AND purchase_unit_id=$4 AND is_active`,
          [d.supplierId, b, l.productId, l.unitId],
        );
        if (!x)
          throw new UnprocessableEntityException(
            'Product is not linked to Supplier',
          );
      }
      const lines = await this.totals(m, b, d.lines);
      const [sum] = await m.query(
        `SELECT round(sum(x.net),2) subtotal,round(sum(x.tax),2) tax FROM jsonb_to_recordset($1::jsonb) x(net numeric,tax numeric)`,
        [JSON.stringify(lines.map((x) => ({ net: x.net, tax: x.taxAmount })))],
      );
      const documentNumber = await this.numbers.nextIfConfigured(m, b, d.branchId, 'PURCHASE_ORDER') ?? d.documentNumber;
      const [po] = await m.query(
        `INSERT INTO purchase_orders(business_id,branch_id,supplier_id,document_number,order_date,expected_date,currency_code,subtotal,tax_amount,total_amount,supplier_reference,notes,created_by) VALUES($1,$2,$3,upper($4),$5,$6,upper($7),$8,$9,$8::numeric+$9::numeric,$10,$11,$12) RETURNING *`,
        [
          b,
          d.branchId,
          d.supplierId,
          documentNumber,
          d.orderDate,
          d.expectedDate,
          d.currencyCode,
          sum.subtotal ?? 0,
          sum.tax ?? 0,
          d.supplierReference,
          d.notes,
          u,
        ],
      );
      for (const l of lines)
        await m.query(
          `INSERT INTO purchase_order_lines(purchase_order_id,product_id,unit_id,ordered_quantity,base_quantity,unit_cost,discount_amount,tax_rate,tax_amount,line_total) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
          [
            po.id,
            l.productId,
            l.unitId,
            l.quantity,
            l.baseQuantity,
            l.unitCost,
            l.discountAmount ?? 0,
            l.taxRate ?? 0,
            l.taxAmount,
            l.lineTotal,
          ],
        );
      po.lines = await m.query(
        `SELECT * FROM purchase_order_lines WHERE purchase_order_id=$1 ORDER BY created_at`,
        [po.id],
      );
      return po;
    });
  }
  async updatePo(b: string, u: string, id: string, d: UpdatePoDto) {
    return this.db.transaction(async (m) => {
      const [existing] = await m.query(
        `SELECT * FROM purchase_orders WHERE id=$1 AND business_id=$2 FOR UPDATE`,
        [id, b],
      );
      if (!existing) throw new NotFoundException('Purchase Order not found');
      if (existing.status !== 'DRAFT')
        throw new ConflictException(
          'Only a DRAFT Purchase Order may be edited',
        );
      if (
        new Date(existing.updated_at).getTime() !==
        new Date(d.expectedUpdatedAt).getTime()
      )
        throw new ConflictException(
          'Purchase Order was changed by another user',
        );
      const [supplier] = await m.query(
        `SELECT id FROM suppliers WHERE id=$1 AND business_id=$2 AND is_active AND deleted_at IS NULL`,
        [d.supplierId, b],
      );
      const [branch] = await m.query(
        `SELECT id FROM branches WHERE id=$1 AND business_id=$2 AND status='ACTIVE'`,
        [d.branchId, b],
      );
      if (!supplier || !branch)
        throw new UnprocessableEntityException(
          'Active Supplier or Branch not found',
        );
      for (const line of d.lines) {
        const [linked] = await m.query(
          `SELECT id FROM supplier_products WHERE supplier_id=$1 AND business_id=$2 AND product_id=$3 AND purchase_unit_id=$4 AND is_active`,
          [d.supplierId, b, line.productId, line.unitId],
        );
        if (!linked)
          throw new UnprocessableEntityException(
            'Product is not linked to Supplier',
          );
      }
      const lines = await this.totals(m, b, d.lines);
      const subtotal = lines.reduce((sum, line) => sum + Number(line.net), 0);
      const tax = lines.reduce((sum, line) => sum + Number(line.taxAmount), 0);
      await m.query(
        `DELETE FROM purchase_order_lines WHERE purchase_order_id=$1`,
        [id],
      );
      const [po] = await m.query(
        `UPDATE purchase_orders SET branch_id=$3,supplier_id=$4,document_number=upper($5),order_date=$6,expected_date=$7,currency_code=upper($8),subtotal=$9,tax_amount=$10,total_amount=$9::numeric+$10::numeric,supplier_reference=$11,notes=$12,updated_by=$13,updated_at=now() WHERE id=$1 AND business_id=$2 RETURNING *`,
        [
          id,
          b,
          d.branchId,
          d.supplierId,
          d.documentNumber,
          d.orderDate,
          d.expectedDate,
          d.currencyCode,
          subtotal,
          tax,
          d.supplierReference,
          d.notes,
          u,
        ],
      );
      for (const line of lines)
        await m.query(
          `INSERT INTO purchase_order_lines(purchase_order_id,product_id,unit_id,ordered_quantity,base_quantity,unit_cost,discount_amount,tax_rate,tax_amount,line_total) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
          [
            id,
            line.productId,
            line.unitId,
            line.quantity,
            line.baseQuantity,
            line.unitCost,
            line.discountAmount ?? 0,
            line.taxRate ?? 0,
            line.taxAmount,
            line.lineTotal,
          ],
        );
      po.lines = await m.query(
        `SELECT * FROM purchase_order_lines WHERE purchase_order_id=$1 ORDER BY created_at`,
        [id],
      );
      return po;
    });
  }
  async openPo(b: string, id: string) {
    const [r] = await this.db.query(
      `UPDATE purchase_orders SET status='OPEN',updated_at=now() WHERE id=$1 AND business_id=$2 AND status='DRAFT' RETURNING *`,
      [id, b],
    );
    if (!r)
      throw new ConflictException('Only a DRAFT Purchase Order may be opened');
    return r;
  }
  async cancelPo(b: string, id: string) {
    const [r] = await this.db.query(
      `UPDATE purchase_orders SET status='CANCELLED',updated_at=now() WHERE id=$1 AND business_id=$2 AND status IN('DRAFT','OPEN') RETURNING *`,
      [id, b],
    );
    if (!r) throw new ConflictException('Purchase Order cannot be cancelled');
    return r;
  }
  async createReceipt(b: string, u: string, d: CreateReceiptDto) {
    return this.db.transaction(async (m) => {
      const [loc] = await m.query(
        `SELECT id FROM stock_locations WHERE id=$1 AND business_id=$2 AND branch_id=$3 AND status='ACTIVE' AND allow_receiving`,
        [d.stockLocationId, b, d.branchId],
      );
      if (!loc)
        throw new UnprocessableEntityException(
          'Stock Location does not allow receiving',
        );
      if (d.purchaseOrderId) {
        const [po] = await m.query(
          `SELECT id FROM purchase_orders WHERE id=$1 AND business_id=$2 AND branch_id=$3 AND supplier_id=$4 AND status IN('OPEN','PARTIALLY_RECEIVED')`,
          [d.purchaseOrderId, b, d.branchId, d.supplierId],
        );
        if (!po)
          throw new UnprocessableEntityException(
            'Purchase Order cannot be received',
          );
        for (const line of d.lines) {
          if (!line.purchaseOrderLineId)
            throw new UnprocessableEntityException(
              'Purchase Order line reference is required',
            );
          const [source] = await m.query(
            `SELECT ordered_quantity,received_quantity FROM purchase_order_lines WHERE id=$1 AND purchase_order_id=$2 AND product_id=$3 AND unit_id=$4`,
            [
              line.purchaseOrderLineId,
              d.purchaseOrderId,
              line.productId,
              line.unitId,
            ],
          );
          if (
            !source ||
            Number(source.received_quantity) + Number(line.quantity) >
              Number(source.ordered_quantity)
          )
            throw new UnprocessableEntityException(
              'Receipt line exceeds the matching Purchase Order quantity',
            );
        }
      }
      const lines = await this.totals(m, b, d.lines);
      const documentNumber = await this.numbers.nextIfConfigured(m, b, d.branchId, 'GOODS_RECEIPT') ?? d.documentNumber;
      const [gr] = await m.query(
        `INSERT INTO goods_receipts(business_id,branch_id,supplier_id,purchase_order_id,stock_location_id,document_number,supplier_delivery_number,receipt_date,notes,received_by) VALUES($1,$2,$3,$4,$5,upper($6),$7,$8,$9,$10) RETURNING *`,
        [
          b,
          d.branchId,
          d.supplierId,
          d.purchaseOrderId,
          d.stockLocationId,
          documentNumber,
          d.supplierDeliveryNumber,
          d.receiptDate,
          d.notes,
          u,
        ],
      );
      for (const l of lines)
        await m.query(
          `INSERT INTO goods_receipt_lines(goods_receipt_id,purchase_order_line_id,product_id,unit_id,received_quantity,base_quantity,unit_cost,tax_rate,tax_amount,line_total,batch_number,expiry_date) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
          [
            gr.id,
            l.purchaseOrderLineId,
            l.productId,
            l.unitId,
            l.quantity,
            l.baseQuantity,
            l.unitCost,
            l.taxRate ?? 0,
            l.taxAmount,
            l.lineTotal,
            l.batchNumber,
            l.expiryDate,
          ],
        );
      gr.lines = await m.query(
        `SELECT * FROM goods_receipt_lines WHERE goods_receipt_id=$1 ORDER BY created_at`,
        [gr.id],
      );
      return gr;
    });
  }
  async postReceipt(b: string, u: string, id: string) {
    const posted = await this.inventory.transaction(async (m) => {
      const [gr] = await m.query(
        `SELECT * FROM goods_receipts WHERE id=$1 AND business_id=$2 FOR UPDATE`,
        [id, b],
      );
      if (!gr) throw new NotFoundException('Goods Receipt not found');
      if (gr.status === 'POSTED') return gr;
      if (gr.status !== 'DRAFT')
        throw new ConflictException('Only a DRAFT Goods Receipt may be posted');
      const lines = await m.query(
        `SELECT * FROM goods_receipt_lines WHERE goods_receipt_id=$1 ORDER BY product_id,id FOR UPDATE`,
        [id],
      );
      for (const l of lines) {
        if (l.purchase_order_line_id) {
          const [pol] = await m.query(
            `SELECT * FROM purchase_order_lines WHERE id=$1 FOR UPDATE`,
            [l.purchase_order_line_id],
          );
          if (
            !pol ||
            Number(pol.received_quantity) + Number(l.received_quantity) >
              Number(pol.ordered_quantity)
          )
            throw new UnprocessableEntityException(
              'Receipt exceeds Purchase Order quantity',
            );
        }
        await this.inventory.post(m, {
          businessId: b,
          branchId: gr.branch_id,
          stockLocationId: gr.stock_location_id,
          productId: l.product_id,
          entryType: 'PURCHASE_RECEIPT',
          documentType: 'GOODS_RECEIPT',
          documentId: id,
          documentLineId: l.id,
          documentNumber: gr.document_number,
          postingDate: gr.receipt_date,
          quantity: l.base_quantity,
          unitCost: l.unit_cost,
          userId: u,
          batchNumber: l.batch_number,
          expiryDate: l.expiry_date,
        });
        if (l.purchase_order_line_id)
          await m.query(
            `UPDATE purchase_order_lines SET received_quantity=received_quantity+$2,updated_at=now() WHERE id=$1`,
            [l.purchase_order_line_id, l.received_quantity],
          );
        await m.query(
          `UPDATE supplier_products SET latest_unit_cost=$4,updated_at=now() WHERE business_id=$1 AND supplier_id=$2 AND product_id=$3 AND is_active`,
          [b, gr.supplier_id, l.product_id, l.unit_cost],
        );
      }
      if (gr.purchase_order_id)
        await m.query(
          `UPDATE purchase_orders po SET status=CASE WHEN NOT EXISTS(SELECT 1 FROM purchase_order_lines l WHERE l.purchase_order_id=po.id AND l.received_quantity<l.ordered_quantity) THEN 'RECEIVED'::purchase_order_status ELSE 'PARTIALLY_RECEIVED'::purchase_order_status END,updated_at=now() WHERE id=$1`,
          [gr.purchase_order_id],
        );
      const [r] = await m.query(
        `UPDATE goods_receipts SET status='POSTED',posted_by=$2,posted_at=now(),updated_at=now() WHERE id=$1 RETURNING *`,
        [id, u],
      );
      await this.audit.record(
        {
          businessId: b,
          branchId: gr.branch_id,
          userId: u,
          action: 'GOODS_RECEIPT_POSTED',
          module: 'PURCHASING',
          entityType: 'GoodsReceipt',
          entityId: id,
          entityReference: gr.document_number,
          eventCategory: 'TRANSACTION',
          metadata: {
            purchaseOrderId: gr.purchase_order_id,
            lineCount: lines.length,
          },
        },
        m,
      );
      return r;
    });
    const [total] = await this.db.query(
      `SELECT coalesce(sum(base_quantity * unit_cost),0)::numeric amount FROM goods_receipt_lines WHERE goods_receipt_id=$1`,
      [id],
    );
    await this.accounting.postOperational(b, posted.branch_id, u, {
      sourceModule: 'PURCHASING',
      sourceDocumentType: 'GOODS_RECEIPT',
      sourceDocumentId: posted.id,
      sourceDocumentNumber: posted.document_number,
      postingDate: posted.receipt_date,
      description: `Inventory received: ${posted.document_number}`,
      debitAccountNumber: '1200',
      creditAccountNumber: '2110',
      amount: Number(total.amount),
    });
    return posted;
  }

  invoices(b: string, q: ListDto) {
    return this.listDocuments('supplier_invoices', b, q);
  }
  returns(b: string, q: ListDto) {
    return this.listDocuments('purchase_returns', b, q);
  }
  private async listDocuments(
    table: 'supplier_invoices' | 'purchase_returns',
    b: string,
    q: ListDto,
  ) {
    const p: unknown[] = [b];
    const clauses = ['d.business_id=$1'];
    if (q.branchId) {
      p.push(q.branchId);
      clauses.push(`d.branch_id=$${p.length}`);
    }
    if (q.supplierId) {
      p.push(q.supplierId);
      clauses.push(`d.supplier_id=$${p.length}`);
    }
    if (q.status) {
      p.push(q.status);
      clauses.push(`d.status::text=$${p.length}`);
    }
    if (q.search?.trim()) {
      p.push(`%${q.search.trim()}%`);
      clauses.push(
        `(d.document_number ILIKE $${p.length} OR s.name ILIKE $${p.length})`,
      );
    }
    const where = clauses.join(' AND ');
    const [{ total }] = await this.db.query(
      `SELECT count(*)::int total FROM ${table} d JOIN suppliers s ON s.id=d.supplier_id WHERE ${where}`,
      p,
    );
    p.push(q.limit, (q.page - 1) * q.limit);
    const data = await this.db.query(
      `SELECT d.*,s.name supplier_name,br.name branch_name FROM ${table} d JOIN suppliers s ON s.id=d.supplier_id JOIN branches br ON br.id=d.branch_id WHERE ${where} ORDER BY d.created_at DESC LIMIT $${p.length - 1} OFFSET $${p.length}`,
      p,
    );
    return { data, total, page: q.page, limit: q.limit };
  }
  invoice(b: string, id: string) {
    return this.get(
      'supplier_invoices',
      b,
      id,
      'supplier_invoice_lines',
      'supplier_invoice_id',
    );
  }
  purchaseReturn(b: string, id: string) {
    return this.get(
      'purchase_returns',
      b,
      id,
      'purchase_return_lines',
      'purchase_return_id',
    );
  }
  async createInvoice(b: string, u: string, d: CreateSupplierInvoiceDto) {
    return this.db.transaction(async (m) => {
      const [supplier] = await m.query(
        `SELECT id FROM suppliers WHERE id=$1 AND business_id=$2 AND is_active AND deleted_at IS NULL`,
        [d.supplierId, b],
      );
      const [branch] = await m.query(
        `SELECT id FROM branches WHERE id=$1 AND business_id=$2 AND status='ACTIVE'`,
        [d.branchId, b],
      );
      if (!supplier || !branch)
        throw new UnprocessableEntityException(
          'Active Supplier or Branch not found',
        );
      if (d.goodsReceiptId) {
        const [receipt] = await m.query(
          `SELECT id,purchase_order_id FROM goods_receipts WHERE id=$1 AND business_id=$2 AND branch_id=$3 AND supplier_id=$4 AND status='POSTED'`,
          [d.goodsReceiptId, b, d.branchId, d.supplierId],
        );
        if (!receipt)
          throw new UnprocessableEntityException(
            'A posted matching Goods Receipt is required',
          );
        if (
          d.purchaseOrderId &&
          receipt.purchase_order_id !== d.purchaseOrderId
        )
          throw new UnprocessableEntityException(
            'Invoice Purchase Order does not match its Goods Receipt',
          );
      }
      const lines = await this.totals(m, b, d.lines);
      const total = lines.reduce(
        (sum, line) => sum + Number(line.lineTotal),
        0,
      );
      const documentNumber = await this.numbers.nextIfConfigured(m, b, d.branchId, 'SUPPLIER_INVOICE') ?? d.documentNumber;
      const [invoice] = await m.query(
        `INSERT INTO supplier_invoices(business_id,branch_id,supplier_id,purchase_order_id,goods_receipt_id,document_number,invoice_date,due_date,original_amount,created_by) VALUES($1,$2,$3,$4,$5,upper($6),$7,$8,$9,$10) RETURNING *`,
        [
          b,
          d.branchId,
          d.supplierId,
          d.purchaseOrderId,
          d.goodsReceiptId,
          documentNumber,
          d.invoiceDate,
          d.dueDate,
          total,
          u,
        ],
      );
      for (const line of lines) {
        let receiptLineId: string | null = null;
        if (line.goodsReceiptLineId && d.goodsReceiptId) {
          const [receiptLine] = await m.query(
            `SELECT id,received_quantity FROM goods_receipt_lines WHERE id=$1 AND goods_receipt_id=$2 AND product_id=$3 AND unit_id=$4`,
            [
              line.goodsReceiptLineId,
              d.goodsReceiptId,
              line.productId,
              line.unitId,
            ],
          );
          if (
            !receiptLine ||
            Number(line.quantity) > Number(receiptLine.received_quantity)
          )
            throw new UnprocessableEntityException(
              'Invoice quantity exceeds receipt quantity',
            );
          const [{ invoiced }] = await m.query(
            `SELECT coalesce(sum(l.quantity),0) invoiced FROM supplier_invoice_lines l JOIN supplier_invoices i ON i.id=l.supplier_invoice_id WHERE i.business_id=$1 AND l.goods_receipt_line_id=$2 AND i.status IN('DRAFT','POSTED')`,
            [b, receiptLine.id],
          );
          if (
            Number(invoiced) + Number(line.quantity) >
            Number(receiptLine.received_quantity)
          )
            throw new UnprocessableEntityException(
              'Cumulative invoice quantity exceeds receipt quantity',
            );
          receiptLineId = receiptLine.id;
        }
        const [product] = await m.query(
          `SELECT name FROM products WHERE id=$1 AND business_id=$2`,
          [line.productId, b],
        );
        await m.query(
          `INSERT INTO supplier_invoice_lines(supplier_invoice_id,goods_receipt_line_id,product_id,description,quantity,unit_id,unit_cost,tax_rate,tax_amount,line_total) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
          [
            invoice.id,
            receiptLineId,
            line.productId,
            product?.name ?? 'Product',
            line.quantity,
            line.unitId,
            line.unitCost,
            line.taxRate ?? 0,
            line.taxAmount,
            line.lineTotal,
          ],
        );
      }
      invoice.lines = await m.query(
        `SELECT * FROM supplier_invoice_lines WHERE supplier_invoice_id=$1`,
        [invoice.id],
      );
      return invoice;
    });
  }
  async postInvoice(b: string, u: string, id: string) {
    const posted = await this.db.transaction(async (m) => {
      let [invoice] = await m.query(
        `SELECT * FROM supplier_invoices WHERE id=$1 AND business_id=$2 FOR UPDATE`,
        [id, b],
      );
      if (!invoice) throw new NotFoundException('Supplier Invoice not found');
      if (
        invoice.status === 'POSTED' ||
        invoice.ap_posting_status === 'POSTED'
      ) {
        if (invoice.status !== 'POSTED')
          [invoice] = await m.query(
            `UPDATE supplier_invoices SET status='POSTED',updated_at=now() WHERE id=$1 RETURNING *`,
            [id],
          );
        return invoice;
      }
      if (invoice.status !== 'DRAFT')
        throw new ConflictException(
          'Only a DRAFT Supplier Invoice may be posted',
        );
      const [ledger] = await m.query(
        `INSERT INTO supplier_ledger_entries(business_id,branch_id,supplier_id,entry_type,document_type,document_id,document_number,posting_date,due_date,original_amount,remaining_amount,currency_code,created_by) VALUES($1,$2,$3,'INVOICE','SUPPLIER_INVOICE',$4,$5,$6,$7,$8,$8,'TZS',$9) RETURNING *`,
        [
          b,
          invoice.branch_id,
          invoice.supplier_id,
          id,
          invoice.document_number,
          invoice.invoice_date,
          invoice.due_date,
          invoice.original_amount,
          u,
        ],
      );
      const [posted] = await m.query(
        `UPDATE supplier_invoices SET status='POSTED',ap_posting_status='POSTED',outstanding_amount=original_amount,supplier_ledger_entry_id=$2,updated_at=now() WHERE id=$1 RETURNING *`,
        [id, ledger.id],
      );
      await this.audit.record(
        {
          businessId: b,
          branchId: invoice.branch_id,
          userId: u,
          action: 'SUPPLIER_INVOICE_POSTED',
          module: 'PURCHASING',
          entityType: 'SupplierInvoice',
          entityId: id,
          entityReference: invoice.document_number,
          eventCategory: 'TRANSACTION',
        },
        m,
      );
      return posted;
    });
    await this.accounting.postSupplierInvoice(b, posted.branch_id, u, posted);
    return posted;
  }
  async createReturn(b: string, u: string, d: CreatePurchaseReturnDto) {
    return this.db.transaction(async (m) => {
      const [receipt] = await m.query(
        `SELECT * FROM goods_receipts WHERE id=$1 AND business_id=$2 AND branch_id=$3 AND supplier_id=$4 AND stock_location_id=$5 AND status='POSTED'`,
        [d.goodsReceiptId, b, d.branchId, d.supplierId, d.stockLocationId],
      );
      if (!receipt)
        throw new UnprocessableEntityException(
          'A posted matching Goods Receipt is required',
        );
      const lines: Array<Record<string, unknown>> = [];
      for (const requested of d.lines) {
        const [source] = await m.query(
          `SELECT * FROM goods_receipt_lines WHERE id=$1 AND goods_receipt_id=$2`,
          [requested.goodsReceiptLineId, d.goodsReceiptId],
        );
        if (
          !source ||
          Number(requested.quantity) > Number(source.received_quantity)
        )
          throw new UnprocessableEntityException(
            'Return quantity exceeds received quantity',
          );
        const ratio =
          Number(source.base_quantity) / Number(source.received_quantity);
        const base = requested.quantity * ratio;
        const net = requested.quantity * Number(source.unit_cost);
        const tax = (net * Number(source.tax_rate)) / 100;
        lines.push({
          ...source,
          returnQuantity: requested.quantity,
          baseQuantity: base,
          taxAmount: tax,
          lineTotal: net + tax,
        });
      }
      const subtotal = lines.reduce(
        (sum, line) => sum + Number(line.lineTotal) - Number(line.taxAmount),
        0,
      );
      const tax = lines.reduce((sum, line) => sum + Number(line.taxAmount), 0);
      const documentNumber = await this.numbers.nextIfConfigured(m, b, d.branchId, 'PURCHASE_RETURN') ?? d.documentNumber;
      const [ret] = await m.query(
        `INSERT INTO purchase_returns(business_id,branch_id,supplier_id,goods_receipt_id,stock_location_id,document_number,return_date,reason,notes,subtotal,tax_amount,total_amount,created_by) VALUES($1,$2,$3,$4,$5,upper($6),$7,$8,$9,$10,$11,$10::numeric+$11::numeric,$12) RETURNING *`,
        [
          b,
          d.branchId,
          d.supplierId,
          d.goodsReceiptId,
          d.stockLocationId,
          documentNumber,
          d.returnDate,
          d.reason,
          d.notes,
          subtotal,
          tax,
          u,
        ],
      );
      for (const line of lines)
        await m.query(
          `INSERT INTO purchase_return_lines(purchase_return_id,goods_receipt_line_id,product_id,unit_id,return_quantity,base_quantity,unit_cost,tax_rate,tax_amount,line_total) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
          [
            ret.id,
            line.id,
            line.product_id,
            line.unit_id,
            line.returnQuantity,
            line.baseQuantity,
            line.unit_cost,
            line.tax_rate,
            line.taxAmount,
            line.lineTotal,
          ],
        );
      ret.lines = await m.query(
        `SELECT * FROM purchase_return_lines WHERE purchase_return_id=$1`,
        [ret.id],
      );
      return ret;
    });
  }
  async postReturn(b: string, u: string, id: string) {
    const posted = await this.inventory.transaction(async (m) => {
      const [ret] = await m.query(
        `SELECT * FROM purchase_returns WHERE id=$1 AND business_id=$2 FOR UPDATE`,
        [id, b],
      );
      if (!ret) throw new NotFoundException('Purchase Return not found');
      if (ret.status === 'POSTED') return ret;
      if (ret.status !== 'DRAFT')
        throw new ConflictException(
          'Only a DRAFT Purchase Return may be posted',
        );
      const lines = await m.query(
        `SELECT l.*,g.received_quantity FROM purchase_return_lines l JOIN goods_receipt_lines g ON g.id=l.goods_receipt_line_id WHERE l.purchase_return_id=$1 ORDER BY l.product_id,l.id FOR UPDATE`,
        [id],
      );
      for (const line of lines) {
        const [{ returned }] = await m.query(
          `SELECT coalesce(sum(prl.return_quantity),0) returned FROM purchase_return_lines prl JOIN purchase_returns pr ON pr.id=prl.purchase_return_id WHERE pr.business_id=$1 AND pr.status='POSTED' AND prl.goods_receipt_line_id=$2`,
          [b, line.goods_receipt_line_id],
        );
        if (
          Number(returned) + Number(line.return_quantity) >
          Number(line.received_quantity)
        )
          throw new UnprocessableEntityException(
            'Cumulative return quantity exceeds received quantity',
          );
        await this.inventory.post(m, {
          businessId: b,
          branchId: ret.branch_id,
          stockLocationId: ret.stock_location_id,
          productId: line.product_id,
          entryType: 'PURCHASE_RETURN',
          documentType: 'PURCHASE_RETURN',
          documentId: id,
          documentLineId: line.id,
          documentNumber: ret.document_number,
          postingDate: ret.return_date,
          quantity: String(-Number(line.base_quantity)),
          unitCost: line.unit_cost,
          userId: u,
        });
      }
      const [posted] = await m.query(
        `UPDATE purchase_returns SET status='POSTED',posted_by=$2,posted_at=now(),updated_at=now() WHERE id=$1 RETURNING *`,
        [id, u],
      );
      await this.audit.record(
        {
          businessId: b,
          branchId: ret.branch_id,
          userId: u,
          action: 'PURCHASE_RETURN_POSTED',
          module: 'PURCHASING',
          entityType: 'PurchaseReturn',
          entityId: id,
          entityReference: ret.document_number,
          eventCategory: 'TRANSACTION',
        },
        m,
      );
      return posted;
    });
    const [value] = await this.db.query(`SELECT coalesce(sum(abs(total_cost)),0)::numeric amount FROM inventory_ledger_entries WHERE business_id=$1 AND document_type='PURCHASE_RETURN' AND document_id=$2`, [b, id]);
    await this.accounting.postOperational(b, posted.branch_id, u, {
      sourceModule: 'PURCHASING_RETURN', sourceDocumentType: 'PURCHASE_RETURN', sourceDocumentId: id,
      sourceDocumentNumber: posted.document_number, postingDate: posted.return_date,
      description: `Inventory returned to supplier: ${posted.document_number}`,
      debitAccountNumber: '5300', creditAccountNumber: '1200', amount: Number(value.amount),
    });
    return posted;
  }
  async cancelReturn(b: string, u: string, id: string) {
    const [ret] = await this.db.query(
      `UPDATE purchase_returns SET status='CANCELLED',cancelled_by=$3,cancelled_at=now(),updated_at=now() WHERE id=$1 AND business_id=$2 AND status='DRAFT' RETURNING *`,
      [id, b, u],
    );
    if (!ret)
      throw new ConflictException(
        'Only a DRAFT Purchase Return may be cancelled',
      );
    return ret;
  }
}
