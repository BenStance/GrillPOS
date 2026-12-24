import {
  ConflictException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import type {
  DiscountDto,
  OpenTabDto,
  OrderLineDto,
  PaymentDto,
  SalesQueryDto,
  TransferTableDto,
  TransferWaiterDto,
  UpdateOrderLineDto,
  UpdateTabDto,
} from './sales.dto.js';
import { AuditService } from '../audit/audit.service.js';
import { NumberSequencesService } from '../number-sequences/number-sequences.service.js';
@Injectable()
export class SalesService {
  constructor(
    private db: DataSource,
    private audit: AuditService,
    private numbers: NumberSequencesService,
  ) {}
  async next(m: EntityManager, b: string, branch: string, type: string) {
    const number = await this.numbers.nextIfConfigured(m, b, branch, type);
    if (!number)
      throw new UnprocessableEntityException(
        `${type} number sequence is not configured`,
      );
    return number;
  }
  async tab(b: string, id: string, full = false) {
    const [t] = await this.db.query(
      `SELECT * FROM sales_tabs WHERE id=$1 AND business_id=$2`,
      [id, b],
    );
    if (!t) throw new NotFoundException('Sales Tab not found');
    if (full) {
      t.orders = await this.db.query(
        `SELECT * FROM sales_orders WHERE sales_tab_id=$1 ORDER BY created_at`,
        [id],
      );
      t.lines = await this.db.query(
        `SELECT l.* FROM sales_order_lines l JOIN sales_orders o ON o.id=l.sales_order_id WHERE o.sales_tab_id=$1 ORDER BY l.created_at`,
        [id],
      );
      t.discounts = await this.db.query(
        `SELECT * FROM sales_discounts WHERE sales_tab_id=$1 ORDER BY created_at`,
        [id],
      );
      t.payments = await this.db.query(
        `SELECT op.*,pm.name payment_method_name FROM order_payments op JOIN payment_methods pm ON pm.id=op.payment_method_id WHERE op.sales_tab_id=$1 ORDER BY received_at`,
        [id],
      );
      t.tickets = await this.db.query(
        `SELECT * FROM order_tickets WHERE sales_tab_id=$1 ORDER BY sent_at`,
        [id],
      );
    }
    return t;
  }
  list(b: string, branch: string, q: SalesQueryDto) {
    return this.db.query(
      `SELECT st.*,t.code table_code,t.name table_name FROM sales_tabs st LEFT JOIN service_tables t ON t.id=st.service_table_id WHERE st.business_id=$1 AND st.branch_id=$2 AND($3::text IS NULL OR st.status::text=$3)AND($4::uuid IS NULL OR st.service_table_id=$4)AND($5::uuid IS NULL OR st.waiter_id=$5)ORDER BY st.opened_at DESC LIMIT $6 OFFSET $7`,
      [
        b,
        branch,
        q.status ?? null,
        q.serviceTableId ?? null,
        q.waiterId ?? null,
        q.limit,
        (q.page - 1) * q.limit,
      ],
    );
  }
  async openTab(b: string, branch: string, u: string, d: OpenTabDto) {
    return this.db.transaction(async (m) => {
      if (d.tabType === 'DINE_IN' && !d.serviceTableId)
        throw new UnprocessableEntityException(
          'Dine-in Tab requires a Service Table',
        );
      if (d.tabType === 'TAKEAWAY' && d.serviceTableId)
        throw new UnprocessableEntityException(
          'Takeaway Tab cannot use a Service Table',
        );
      if (d.serviceTableId) {
        const [t] = await m.query(
          `SELECT id FROM service_tables WHERE id=$1 AND business_id=$2 AND branch_id=$3 AND operational_status='ACTIVE' AND deleted_at IS NULL FOR UPDATE`,
          [d.serviceTableId, b, branch],
        );
        if (!t)
          throw new UnprocessableEntityException(
            'Available Service Table not found',
          );
        const [busy] = await m.query(
          `SELECT id FROM sales_tabs WHERE service_table_id=$1 AND status IN('OPEN','PARTIALLY_PAID','PAID')`,
          [d.serviceTableId],
        );
        if (busy) throw new ConflictException('Service Table is occupied');
      }
      let group = d.customerGroupId;
      if (!group) {
        group = (
          await m.query(
            `SELECT id FROM customer_groups WHERE business_id=$1 AND is_default AND is_active`,
            [b],
          )
        )[0]?.id;
      }
      const [g] = await m.query(
        `SELECT id FROM customer_groups WHERE id=$1 AND business_id=$2 AND is_active`,
        [group, b],
      );
      if (!g)
        throw new UnprocessableEntityException(
          'Active Customer Group not found',
        );
      if (d.waiterId) {
        const [w] = await m.query(
          `SELECT u.id FROM users u JOIN business_users bu ON bu.user_id=u.id WHERE u.id=$1 AND bu.business_id=$2 AND bu.status='ACTIVE'`,
          [d.waiterId, b],
        );
        if (!w)
          throw new UnprocessableEntityException(
            'Waiter does not belong to this Business',
          );
      }
      const n = await this.next(m, b, branch, 'SALES_TAB');
      return (
        await m.query(
          `INSERT INTO sales_tabs(business_id,branch_id,service_table_id,customer_group_id,tab_number,tab_name,tab_type,waiter_id,opened_by,notes)VALUES($1,$2,$3,$4,$5,$6,$7::sales_tab_type,$8,$9,$10)RETURNING *`,
          [
            b,
            branch,
            d.serviceTableId,
            group,
            n,
            d.tabName,
            d.tabType,
            d.waiterId,
            u,
            d.notes,
          ],
        )
      )[0];
    });
  }
  async updateTab(b: string, id: string, d: UpdateTabDto) {
    const [r] = await this.db.query(
      `UPDATE sales_tabs SET tab_name=$3,notes=$4,version=version+1,updated_at=now()WHERE id=$1 AND business_id=$2 AND status='OPEN'AND version=$5 RETURNING *`,
      [id, b, d.tabName, d.notes, d.version],
    );
    if (!r) throw new ConflictException('Tab changed or is not OPEN');
    return r;
  }
  async transferTable(b: string, id: string, d: TransferTableDto) {
    return this.db.transaction(async (m) => {
      const [t] = await m.query(
        `SELECT * FROM sales_tabs WHERE id=$1 AND business_id=$2 AND status IN('OPEN','PARTIALLY_PAID','PAID')AND version=$3 FOR UPDATE`,
        [id, b, d.version],
      );
      if (!t) throw new ConflictException('Tab changed or is not active');
      const [target] = await m.query(
        `SELECT id FROM service_tables WHERE id=$1 AND business_id=$2 AND branch_id=$3 AND operational_status='ACTIVE'FOR UPDATE`,
        [d.targetTableId, b, t.branch_id],
      );
      if (!target)
        throw new UnprocessableEntityException('Target Table is unavailable');
      const [busy] = await m.query(
        `SELECT id FROM sales_tabs WHERE service_table_id=$1 AND status IN('OPEN','PARTIALLY_PAID','PAID')AND id<>$2`,
        [d.targetTableId, id],
      );
      if (busy) throw new ConflictException('Target Table is occupied');
      return (
        await m.query(
          `UPDATE sales_tabs SET service_table_id=$2,tab_type='DINE_IN',version=version+1,updated_at=now()WHERE id=$1 RETURNING *`,
          [id, d.targetTableId],
        )
      )[0];
    });
  }
  async transferWaiter(b: string, id: string, d: TransferWaiterDto) {
    const [w] = await this.db.query(
      `SELECT u.id FROM users u JOIN business_users bu ON bu.user_id=u.id WHERE u.id=$1 AND bu.business_id=$2 AND bu.status='ACTIVE'`,
      [d.waiterId, b],
    );
    if (!w)
      throw new UnprocessableEntityException(
        'Waiter does not belong to this Business',
      );
    const [r] = await this.db.query(
      `UPDATE sales_tabs SET waiter_id=$3,version=version+1,updated_at=now()WHERE id=$1 AND business_id=$2 AND status IN('OPEN','PARTIALLY_PAID','PAID')AND version=$4 RETURNING *`,
      [id, b, d.waiterId, d.version],
    );
    if (!r) throw new ConflictException('Tab changed or is not active');
    return r;
  }
  async cancelTab(b: string, id: string) {
    const [r] = await this.db.query(
      `UPDATE sales_tabs st SET status='CANCELLED',closed_at=now(),version=version+1,updated_at=now()WHERE id=$1 AND business_id=$2 AND status='OPEN'AND NOT EXISTS(SELECT 1 FROM sales_orders o JOIN sales_order_lines l ON l.sales_order_id=o.id WHERE o.sales_tab_id=st.id AND l.line_status NOT IN('VOIDED','CANCELLED','DRAFT'))RETURNING *`,
      [id, b],
    );
    if (!r) throw new ConflictException('Tab contains active confirmed items');
    return r;
  }
  async createOrder(b: string, tab: string, u: string, notes?: string) {
    return this.db.transaction(async (m) => {
      const [t] = await m.query(
        `SELECT * FROM sales_tabs WHERE id=$1 AND business_id=$2 AND status='OPEN'FOR UPDATE`,
        [tab, b],
      );
      if (!t) throw new ConflictException('OPEN Tab not found');
      const n = await this.next(m, b, t.branch_id, 'SALES_ORDER');
      return (
        await m.query(
          `INSERT INTO sales_orders(business_id,branch_id,sales_tab_id,order_number,ordered_by,notes)VALUES($1,$2,$3,$4,$5,$6)RETURNING *`,
          [b, t.branch_id, tab, n, u, notes],
        )
      )[0];
    });
  }
  async order(b: string, id: string) {
    const [o] = await this.db.query(
      `SELECT * FROM sales_orders WHERE id=$1 AND business_id=$2`,
      [id, b],
    );
    if (!o) throw new NotFoundException('Sales Order not found');
    o.lines = await this.db.query(
      `SELECT * FROM sales_order_lines WHERE sales_order_id=$1 ORDER BY created_at`,
      [id],
    );
    return o;
  }
  async addLine(b: string, id: string, d: OrderLineDto) {
    const [o] = await this.db.query(
      `SELECT * FROM sales_orders WHERE id=$1 AND business_id=$2 AND status='DRAFT'`,
      [id, b],
    );
    if (!o) throw new ConflictException('DRAFT Order not found');
    const [mi] = await this.db.query(
      `SELECT mi.*,p.base_unit_id,p.name product_name FROM menu_items mi JOIN products p ON p.id=mi.product_id AND p.business_id=$1 AND p.is_active JOIN menus mn ON mn.id=mi.menu_id AND mn.is_active LEFT JOIN menu_branches mb ON mb.menu_id=mn.id AND mb.branch_id=$3 AND mb.is_active WHERE mi.id=$2 AND mi.business_id=$1 AND mi.is_active AND mi.is_available AND(mb.id IS NOT NULL)AND(mn.starts_at IS NULL OR mn.starts_at<=now())AND(mn.ends_at IS NULL OR mn.ends_at>now())`,
      [b, d.menuItemId, o.branch_id],
    );
    if (!mi)
      throw new UnprocessableEntityException(
        'Menu Item is unavailable for this Branch',
      );
    return (
      await this.db.query(
        `INSERT INTO sales_order_lines(business_id,sales_order_id,menu_item_id,product_id,preparation_station_id,description,unit_id,quantity,notes)VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)RETURNING *`,
        [
          b,
          id,
          d.menuItemId,
          mi.product_id,
          mi.preparation_station_id,
          mi.display_name || mi.product_name,
          mi.base_unit_id,
          d.quantity,
          d.notes,
        ],
      )
    )[0];
  }
  async updateLine(b: string, o: string, id: string, d: UpdateOrderLineDto) {
    const [r] = await this.db.query(
      `UPDATE sales_order_lines l SET quantity=$4,notes=$5,updated_at=now()FROM sales_orders so WHERE l.id=$1 AND l.sales_order_id=$2 AND l.business_id=$3 AND so.id=l.sales_order_id AND so.status='DRAFT'AND l.line_status='DRAFT'RETURNING l.*`,
      [id, o, b, d.quantity, d.notes],
    );
    if (!r) throw new ConflictException('Only a DRAFT Line may be updated');
    return r;
  }
  async deleteLine(b: string, o: string, id: string) {
    const r = await this.db.query(
      `DELETE FROM sales_order_lines l USING sales_orders so WHERE l.id=$1 AND l.sales_order_id=$2 AND l.business_id=$3 AND so.id=l.sales_order_id AND so.status='DRAFT'AND l.line_status='DRAFT'RETURNING l.id`,
      [id, o, b],
    );
    if (!r[0]) throw new ConflictException('Only a DRAFT Line may be removed');
    return { deleted: true };
  }
  async recalcTab(m: EntityManager, tab: string) {
    await m.query(
      `UPDATE sales_tabs t SET subtotal=x.subtotal,discount_amount=x.discount,tax_amount=x.tax,total_amount=x.total,amount_paid=p.paid,balance_due=greatest(0,x.total-p.paid),status=CASE WHEN t.status IN('CLOSED','CANCELLED')THEN t.status WHEN p.paid>=x.total AND x.total>0 THEN 'PAID'::sales_tab_status WHEN p.paid>0 THEN 'PARTIALLY_PAID'::sales_tab_status ELSE 'OPEN'::sales_tab_status END,version=version+1,updated_at=now()FROM(SELECT coalesce(sum(l.gross_amount)FILTER(WHERE l.line_status NOT IN('VOIDED','CANCELLED')),0)subtotal,coalesce(sum(l.discount_amount)FILTER(WHERE l.line_status NOT IN('VOIDED','CANCELLED')),0)discount,coalesce(sum(l.tax_amount)FILTER(WHERE l.line_status NOT IN('VOIDED','CANCELLED')),0)tax,coalesce(sum(l.line_total)FILTER(WHERE l.line_status NOT IN('VOIDED','CANCELLED')),0)-coalesce((SELECT sum(d.discount_amount)FROM sales_discounts d WHERE d.sales_tab_id=$1 AND d.sales_order_line_id IS NULL AND d.voided_at IS NULL),0)total FROM sales_order_lines l JOIN sales_orders o ON o.id=l.sales_order_id WHERE o.sales_tab_id=$1)x CROSS JOIN(SELECT coalesce(sum(amount)FILTER(WHERE status='COMPLETED'),0)paid FROM order_payments WHERE sales_tab_id=$1)p WHERE t.id=$1`,
      [tab],
    );
  }
  async confirm(b: string, id: string, u: string) {
    return this.db.transaction('SERIALIZABLE', async (m) => {
      const [o] = await m.query(
        `SELECT o.*,t.customer_group_id FROM sales_orders o JOIN sales_tabs t ON t.id=o.sales_tab_id WHERE o.id=$1 AND o.business_id=$2 FOR UPDATE`,
        [id, b],
      );
      if (!o) throw new NotFoundException('Order not found');
      if (o.status === 'CONFIRMED' || o.status === 'SENT') return o;
      if (o.status !== 'DRAFT')
        throw new ConflictException('Only a DRAFT Order may be confirmed');
      const lines = await m.query(
        `SELECT l.*,mi.menu_id,p.tax_rate_id,p.track_inventory FROM sales_order_lines l JOIN menu_items mi ON mi.id=l.menu_item_id JOIN products p ON p.id=l.product_id WHERE l.sales_order_id=$1 ORDER BY l.product_id,l.id FOR UPDATE OF l`,
        [id],
      );
      if (!lines.length)
        throw new UnprocessableEntityException('Order has no Lines');
      for (const l of lines) {
        const [price] = await m.query(
          `SELECT pp.selling_price,pp.tax_inclusive,CASE WHEN pp.branch_id IS NULL THEN 'BUSINESS_PRICE'ELSE'BRANCH_PRICE'END source,coalesce(tr.rate,0)tax_rate FROM product_prices pp LEFT JOIN tax_rates tr ON tr.id=(SELECT tax_rate_id FROM products WHERE id=$2)WHERE pp.business_id=$1 AND pp.product_id=$2 AND pp.unit_id=ltrim($3::text)::uuid AND pp.is_active AND(pp.branch_id=$4 OR pp.branch_id IS NULL)AND(pp.starts_at IS NULL OR pp.starts_at<=now())AND(pp.ends_at IS NULL OR pp.ends_at>now())AND pp.price_list_id=coalesce((SELECT price_list_id FROM customer_groups WHERE id=$5),(SELECT id FROM price_lists WHERE business_id=$1 AND is_default AND is_active))ORDER BY pp.branch_id NULLS LAST LIMIT 1`,
          [b, l.product_id, l.unit_id, o.branch_id, o.customer_group_id],
        );
        if (!price)
          throw new UnprocessableEntityException(
            `No effective price for ${l.description}`,
          );
        await m.query(
          `UPDATE sales_order_lines SET unit_price=$2,gross_amount=round(quantity*$2::numeric,2),tax_rate=$3,tax_inclusive=$4,price_source=$5,taxable_amount=CASE WHEN $4 THEN round((quantity*$2::numeric-discount_amount)*100/(100+$3::numeric),2)ELSE round(quantity*$2::numeric-discount_amount,2)END,tax_amount=CASE WHEN $4 THEN round((quantity*$2::numeric-discount_amount)*$3::numeric/(100+$3::numeric),2)ELSE round((quantity*$2::numeric-discount_amount)*$3::numeric/100,2)END,line_total=CASE WHEN $4 THEN round(quantity*$2::numeric-discount_amount,2)ELSE round((quantity*$2::numeric-discount_amount)*(1+$3::numeric/100),2)END,line_status='CONFIRMED',updated_at=now()WHERE id=$1`,
          [
            l.id,
            price.selling_price,
            price.tax_rate,
            price.tax_inclusive,
            price.source,
          ],
        );
        // Explicitly linked serving sizes reserve liquid volume instead of a sealed unit.
        const [pour] = await m.query(
          `SELECT ps.product_id,ps.base_volume_ml,coalesce(st.stock_location_id,pb.preferred_stock_location_id) stock_location_id
           FROM beverage_pour_sizes ps JOIN beverage_product_configs c ON c.product_id=ps.product_id AND c.business_id=ps.business_id AND c.is_active AND c.control_type='POUR_CONTROLLED'
           LEFT JOIN preparation_stations st ON st.id=$3 AND st.branch_id=$4
           LEFT JOIN product_branches pb ON pb.product_id=ps.product_id AND pb.branch_id=$4
           WHERE ps.business_id=$1 AND ps.menu_item_id=$2 AND ps.is_active AND NOT EXISTS(SELECT 1 FROM recipes WHERE menu_item_id=$2 AND is_active) ORDER BY ps.created_at,ps.id LIMIT 1`,
          [b, l.menu_item_id, l.preparation_station_id, o.branch_id],
        );
        if (pour) {
          if (!pour.stock_location_id)
            throw new UnprocessableEntityException(
              `No beverage stock location for ${l.description}`,
            );
          await m.query(
            `SELECT id FROM beverage_product_configs WHERE business_id=$1 AND product_id=$2 FOR UPDATE`,
            [b, pour.product_id],
          );
          const volume = Number(l.quantity) * Number(pour.base_volume_ml);
          const [balance] = await m.query(
            `SELECT coalesce((SELECT sum(expected_remaining_volume_ml) FROM open_beverage_containers WHERE business_id=$1 AND branch_id=$2 AND product_id=$3 AND stock_location_id=$4 AND status='OPEN'),0) - coalesce((SELECT sum(volume_ml) FROM beverage_volume_reservations WHERE product_id=$3 AND stock_location_id=$4 AND status='ACTIVE'),0) available`,
            [b, o.branch_id, pour.product_id, pour.stock_location_id],
          );
          if (Number(balance.available) < volume)
            throw new UnprocessableEntityException(
              `Insufficient open beverage volume for ${l.description}. Open a container first.`,
            );
          await m.query(
            `INSERT INTO beverage_volume_reservations(sales_order_line_id,product_id,stock_location_id,volume_ml) VALUES($1,$2,$3,$4)`,
            [l.id, pour.product_id, pour.stock_location_id, volume],
          );
          continue;
        }
        const reqs = await m.query(
          `SELECT coalesce(ing.product_id,l.product_id)product_id,coalesce(ps.stock_location_id,pb.preferred_stock_location_id)stock_location_id,round(CASE WHEN ing.id IS NULL THEN l.quantity ELSE l.quantity*ing.base_quantity*(1+ing.wastage_percentage/100)/rc.output_quantity END,4)qty FROM sales_order_lines l LEFT JOIN recipes rc ON rc.menu_item_id=l.menu_item_id AND rc.is_active LEFT JOIN recipe_ingredients ing ON ing.recipe_id=rc.id LEFT JOIN preparation_stations ps ON ps.id=l.preparation_station_id LEFT JOIN product_branches pb ON pb.product_id=coalesce(ing.product_id,l.product_id)AND pb.branch_id=$2 WHERE l.id=$1 ORDER BY coalesce(ps.stock_location_id,pb.preferred_stock_location_id),coalesce(ing.product_id,l.product_id)`,
          [l.id, o.branch_id],
        );
        for (const r of reqs) {
          if (!r.stock_location_id)
            throw new UnprocessableEntityException(
              `No stock location for ${l.description}`,
            );
          await m.query(
            `INSERT INTO inventory_balances(business_id,branch_id,stock_location_id,product_id)VALUES($1,$2,$3,$4)ON CONFLICT DO NOTHING`,
            [b, o.branch_id, r.stock_location_id, r.product_id],
          );
          const [bal] = await m.query(
            `SELECT * FROM inventory_balances WHERE business_id=$1 AND stock_location_id=$2 AND product_id=$3 FOR UPDATE`,
            [b, r.stock_location_id, r.product_id],
          );
          const [enough] = await m.query(
            `SELECT $1::numeric >= $2::numeric ok`,
            [bal.available_quantity, r.qty],
          );
          if (!enough.ok)
            throw new UnprocessableEntityException(
              `Insufficient available stock for ${l.description}`,
            );
          await m.query(
            `INSERT INTO sales_inventory_reservations(business_id,branch_id,sales_tab_id,sales_order_line_id,product_id,stock_location_id,quantity)VALUES($1,$2,$3,$4,$5,$6,$7)ON CONFLICT DO NOTHING`,
            [
              b,
              o.branch_id,
              o.sales_tab_id,
              l.id,
              r.product_id,
              r.stock_location_id,
              r.qty,
            ],
          );
          await m.query(
            `UPDATE inventory_balances SET reserved_quantity=reserved_quantity+$2,available_quantity=quantity_on_hand-(reserved_quantity+$2),updated_at=now()WHERE id=$1`,
            [bal.id, r.qty],
          );
        }
      }
      await m.query(
        `UPDATE sales_orders SET status='CONFIRMED',confirmed_by=$2,confirmed_at=now(),version=version+1,updated_at=now()WHERE id=$1`,
        [id, u],
      );
      await this.audit.record(
        {
          businessId: b,
          branchId: o.branch_id,
          userId: u,
          action: 'SALES_ORDER_CONFIRMED',
          module: 'SALES',
          entityType: 'SalesOrder',
          entityId: id,
          entityReference: o.order_number,
          eventCategory: 'TRANSACTION',
        },
        m,
      );
      await this.recalcTab(m, o.sales_tab_id);
      return (await m.query(`SELECT * FROM sales_orders WHERE id=$1`, [id]))[0];
    });
  }
  async send(b: string, id: string) {
    return this.db.transaction(async (m) => {
      const [o] = await m.query(
        `SELECT * FROM sales_orders WHERE id=$1 AND business_id=$2 FOR UPDATE`,
        [id, b],
      );
      if (!o) throw new NotFoundException('Order not found');
      if (o.status === 'SENT')
        return m.query(`SELECT * FROM order_tickets WHERE sales_order_id=$1`, [
          id,
        ]);
      if (o.status !== 'CONFIRMED')
        throw new ConflictException('Only a CONFIRMED Order may be sent');
      const stations = await m.query(
        `SELECT DISTINCT preparation_station_id FROM sales_order_lines WHERE sales_order_id=$1 AND line_status='CONFIRMED'`,
        [id],
      );
      for (const s of stations) {
        if (!s.preparation_station_id)
          throw new UnprocessableEntityException(
            'All confirmed Lines require a Preparation Station',
          );
        const n = await this.next(m, b, o.branch_id, 'ORDER_TICKET');
        const [t] = await m.query(
          `INSERT INTO order_tickets(business_id,branch_id,sales_tab_id,sales_order_id,preparation_station_id,ticket_number)VALUES($1,$2,$3,$4,$5,$6)ON CONFLICT(sales_order_id,preparation_station_id)DO UPDATE SET updated_at=order_tickets.updated_at RETURNING *`,
          [b, o.branch_id, o.sales_tab_id, id, s.preparation_station_id, n],
        );
        await m.query(
          `INSERT INTO order_ticket_lines(order_ticket_id,sales_order_line_id,product_id,description,quantity,notes)SELECT $1,id,product_id,description,quantity,notes FROM sales_order_lines WHERE sales_order_id=$2 AND preparation_station_id=$3 AND line_status='CONFIRMED'ON CONFLICT DO NOTHING`,
          [t.id, id, s.preparation_station_id],
        );
      }
      await m.query(
        `UPDATE sales_order_lines SET line_status='SENT',updated_at=now()
         WHERE sales_order_id=$1 AND line_status='CONFIRMED'`,
        [id],
      );
      await m.query(
        `UPDATE sales_orders SET status='SENT',version=version+1,updated_at=now()
         WHERE id=$1`,
        [id],
      );
      await this.audit.record(
        {
          businessId: b,
          branchId: o.branch_id,
          action: 'SALES_ORDER_SENT',
          module: 'SALES',
          entityType: 'SalesOrder',
          entityId: id,
          entityReference: o.order_number,
          eventCategory: 'TRANSACTION',
        },
        m,
      );
      return m.query(`SELECT * FROM order_tickets WHERE sales_order_id=$1`, [
        id,
      ]);
    });
  }

  async cancelOrder(b: string, id: string) {
    return this.db.transaction(async (m) => {
      const [o] = await m.query(
        `SELECT * FROM sales_orders WHERE id=$1 AND business_id=$2 FOR UPDATE`,
        [id, b],
      );
      if (!o) throw new NotFoundException('Order not found');
      if (o.status !== 'DRAFT')
        throw new ConflictException(
          'Confirmed Orders must be voided line by line',
        );
      await m.query(
        `UPDATE sales_order_lines SET line_status='CANCELLED'
         WHERE sales_order_id=$1`,
        [id],
      );
      await m.query(
        `UPDATE sales_orders SET status='CANCELLED',updated_at=now()
         WHERE id=$1`,
        [id],
      );
      return { status: 'CANCELLED' };
    });
  }

  async releaseLine(m: EntityManager, b: string, id: string) {
    await m.query(
      `UPDATE beverage_volume_reservations r SET status='RELEASED',released_at=now() FROM sales_order_lines l WHERE r.sales_order_line_id=l.id AND l.business_id=$1 AND l.id=$2 AND r.status='ACTIVE'`,
      [b, id],
    );
    const rows = await m.query(
      `SELECT r.*,ib.id balance_id FROM sales_inventory_reservations r JOIN inventory_balances ib ON ib.business_id=r.business_id AND ib.stock_location_id=r.stock_location_id AND ib.product_id=r.product_id WHERE r.sales_order_line_id=$1 AND r.business_id=$2 AND r.status='ACTIVE' ORDER BY r.stock_location_id,r.product_id FOR UPDATE OF r,ib`,
      [id, b],
    );
    for (const r of rows) {
      await m.query(
        `UPDATE inventory_balances SET reserved_quantity=greatest(0,reserved_quantity-$2),available_quantity=quantity_on_hand-greatest(0,reserved_quantity-$2),updated_at=now() WHERE id=$1`,
        [r.balance_id, r.quantity],
      );
      await m.query(
        `UPDATE sales_inventory_reservations SET status='RELEASED',released_at=now() WHERE id=$1`,
        [r.id],
      );
    }
  }

  async voidLine(b: string, id: string) {
    return this.db.transaction(async (m) => {
      const [l] = await m.query(
        `SELECT l.*,o.sales_tab_id FROM sales_order_lines l JOIN sales_orders o ON o.id=l.sales_order_id WHERE l.id=$1 AND l.business_id=$2 FOR UPDATE OF l`,
        [id, b],
      );
      if (!l) throw new NotFoundException('Order Line not found');
      if (['VOIDED', 'CANCELLED'].includes(l.line_status)) return l;
      if (['READY', 'SERVED'].includes(l.line_status))
        throw new ConflictException(
          'Prepared or served Line cannot be voided in Phase One',
        );
      await this.releaseLine(m, b, id);
      const [r] = await m.query(
        `UPDATE sales_order_lines SET line_status='VOIDED',updated_at=now() WHERE id=$1 RETURNING *`,
        [id],
      );
      await m.query(
        `UPDATE order_ticket_lines SET status='CANCELLED',updated_at=now() WHERE sales_order_line_id=$1 AND status IN('PENDING','PREPARING')`,
        [id],
      );
      await this.recalcTab(m, l.sales_tab_id);
      return r;
    });
  }

  async discount(
    b: string,
    tab: string,
    line: string | null,
    u: string,
    d: DiscountDto,
  ) {
    return this.db.transaction(async (m) => {
      const [t] = await m.query(
        `SELECT * FROM sales_tabs WHERE id=$1 AND business_id=$2 AND status IN('OPEN','PARTIALLY_PAID') FOR UPDATE`,
        [tab, b],
      );
      if (!t) throw new ConflictException('Open unpaid Tab not found');
      let base = t.total_amount;
      if (line) {
        const [l] = await m.query(
          `SELECT * FROM sales_order_lines WHERE id=$1 AND business_id=$2 AND line_status NOT IN('VOIDED','CANCELLED') FOR UPDATE`,
          [line, b],
        );
        if (!l) throw new NotFoundException('Order Line not found');
        base = l.gross_amount;
      }
      const [x] = await m.query(
        `SELECT CASE WHEN $1='PERCENTAGE' THEN round($2::numeric*$3::numeric/100,2) ELSE round($3::numeric,2) END amount`,
        [d.discountType, base, d.discountValue],
      );
      const [ok] = await m.query(
        `SELECT $1::numeric BETWEEN 0 AND $2::numeric ok`,
        [x.amount, base],
      );
      if (!ok.ok)
        throw new UnprocessableEntityException(
          'Discount exceeds applicable amount',
        );
      const [r] = await m.query(
        `INSERT INTO sales_discounts(business_id,sales_tab_id,sales_order_line_id,discount_type,discount_value,discount_amount,reason,applied_by,authorized_by) VALUES($1,$2,$3,$4::sales_discount_type,$5,$6,$7,$8,$9) RETURNING *`,
        [
          b,
          tab,
          line,
          d.discountType,
          d.discountValue,
          x.amount,
          d.reason,
          u,
          d.authorizedBy,
        ],
      );
      if (line)
        await m.query(
          `UPDATE sales_order_lines SET discount_amount=$2,taxable_amount=CASE WHEN tax_inclusive THEN round((gross_amount-$2::numeric)*100/(100+tax_rate),2) ELSE gross_amount-$2::numeric END,tax_amount=CASE WHEN tax_inclusive THEN round((gross_amount-$2::numeric)*tax_rate/(100+tax_rate),2) ELSE round((gross_amount-$2::numeric)*tax_rate/100,2) END,line_total=CASE WHEN tax_inclusive THEN gross_amount-$2::numeric ELSE round((gross_amount-$2::numeric)*(1+tax_rate/100),2) END,updated_at=now() WHERE id=$1`,
          [line, x.amount],
        );
      await this.recalcTab(m, tab);
      return r;
    });
  }
  async lineDiscount(b: string, line: string, u: string, d: DiscountDto) {
    const [r] = await this.db.query(
      `SELECT o.sales_tab_id FROM sales_order_lines l JOIN sales_orders o ON o.id=l.sales_order_id WHERE l.id=$1 AND l.business_id=$2`,
      [line, b],
    );
    if (!r) throw new NotFoundException('Order Line not found');
    return this.discount(b, r.sales_tab_id, line, u, d);
  }

  async removeDiscount(b: string, id: string) {
    return this.db.transaction(async (m) => {
      const [d] = await m.query(
        `SELECT d.*,t.status FROM sales_discounts d JOIN sales_tabs t ON t.id=d.sales_tab_id WHERE d.id=$1 AND d.business_id=$2 AND d.voided_at IS NULL FOR UPDATE OF d`,
        [id, b],
      );
      if (!d) throw new NotFoundException('Active Discount not found');
      if (['PAID', 'CLOSED', 'CANCELLED'].includes(d.status))
        throw new ConflictException('Discount cannot be removed from this Tab');
      await m.query(`UPDATE sales_discounts SET voided_at=now() WHERE id=$1`, [
        id,
      ]);
      if (d.sales_order_line_id)
        await m.query(
          `UPDATE sales_order_lines SET discount_amount=0,taxable_amount=CASE WHEN tax_inclusive THEN round(gross_amount*100/(100+tax_rate),2) ELSE gross_amount END,tax_amount=CASE WHEN tax_inclusive THEN round(gross_amount*tax_rate/(100+tax_rate),2) ELSE round(gross_amount*tax_rate/100,2) END,line_total=CASE WHEN tax_inclusive THEN gross_amount ELSE round(gross_amount*(1+tax_rate/100),2) END WHERE id=$1`,
          [d.sales_order_line_id],
        );
      await this.recalcTab(m, d.sales_tab_id);
      return { voided: true };
    });
  }

  payments(b: string, tab: string) {
    return this.db.query(
      `SELECT op.*,pm.code payment_method_code,pm.name payment_method_name FROM order_payments op JOIN payment_methods pm ON pm.id=op.payment_method_id WHERE op.business_id=$1 AND op.sales_tab_id=$2 ORDER BY received_at`,
      [b, tab],
    );
  }

  async pay(b: string, branch: string, tab: string, u: string, d: PaymentDto) {
    return this.db.transaction('SERIALIZABLE', async (m) => {
      if (d.idempotencyKey) {
        const [old] = await m.query(
          `SELECT * FROM order_payments WHERE business_id=$1 AND idempotency_key=$2`,
          [b, d.idempotencyKey],
        );
        if (old) return old;
      }
      const [t] = await m.query(
        `SELECT * FROM sales_tabs WHERE id=$1 AND business_id=$2 AND branch_id=$3 AND status IN('OPEN','PARTIALLY_PAID') FOR UPDATE`,
        [tab, b, branch],
      );
      if (!t) throw new ConflictException('Payable Tab not found');
      const [s] = await m.query(
        `SELECT * FROM cashier_shifts WHERE business_id=$1 AND branch_id=$2 AND user_id=$3 AND status='OPEN' FOR UPDATE`,
        [b, branch, u],
      );
      if (!s) throw new ConflictException('Cashier requires an OPEN Shift');
      const [pm] = await m.query(
        `SELECT * FROM payment_methods WHERE id=$1 AND is_active AND (business_id IS NULL OR business_id=$2)`,
        [d.paymentMethodId, b],
      );
      if (!pm)
        throw new UnprocessableEntityException(
          'Active Payment Method not found',
        );
      if (pm.requires_reference && !d.paymentReference)
        throw new UnprocessableEntityException('Payment reference is required');
      const [calc] = await m.query(
        `SELECT CASE WHEN $1 THEN least($2::numeric,$3::numeric) ELSE $2::numeric END applied,CASE WHEN $1 THEN greatest(0,coalesce($4::numeric,$2::numeric)-$3::numeric) ELSE 0 END change,($2::numeric<=$3::numeric OR $1)ok`,
        [pm.is_cash, d.amount, t.balance_due, d.tenderedAmount],
      );
      if (!calc.ok)
        throw new UnprocessableEntityException('Payment exceeds balance due');
      if (pm.is_cash && d.tenderedAmount !== undefined) {
        const [valid] = await m.query(`SELECT $1::numeric >= $2::numeric ok`, [
          d.tenderedAmount,
          calc.applied,
        ]);
        if (!valid.ok)
          throw new UnprocessableEntityException(
            'Tendered amount is insufficient',
          );
      }
      const [p] = await m.query(
        `INSERT INTO order_payments(business_id,branch_id,sales_tab_id,cashier_shift_id,payment_method_id,amount,tendered_amount,change_amount,payment_reference,received_by,idempotency_key) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
        [
          b,
          branch,
          tab,
          s.id,
          d.paymentMethodId,
          calc.applied,
          d.tenderedAmount,
          calc.change,
          d.paymentReference,
          u,
          d.idempotencyKey,
        ],
      );
      await this.recalcTab(m, tab);
      await this.audit.record(
        {
          businessId: b,
          branchId: branch,
          userId: u,
          action: 'SALES_PAYMENT_RECORDED',
          module: 'SALES',
          entityType: 'OrderPayment',
          entityId: p.id,
          eventCategory: 'TRANSACTION',
          metadata: { amount: p.amount, paymentMethodId: d.paymentMethodId },
        },
        m,
      );
      return p;
    });
  }

  async reversePayment(b: string, id: string, u: string, reason: string) {
    return this.db.transaction(async (m) => {
      const [p] = await m.query(
        `SELECT op.*,t.status tab_status,s.status shift_status FROM order_payments op JOIN sales_tabs t ON t.id=op.sales_tab_id JOIN cashier_shifts s ON s.id=op.cashier_shift_id WHERE op.id=$1 AND op.business_id=$2 FOR UPDATE OF op,t,s`,
        [id, b],
      );
      if (!p) throw new NotFoundException('Payment not found');
      if (p.status === 'REVERSED') return p;
      if (p.tab_status === 'CLOSED' || p.shift_status !== 'OPEN')
        throw new ConflictException('Payment cannot be reversed');
      const [r] = await m.query(
        `UPDATE order_payments SET status='REVERSED',reversed_by=$2,reversed_at=now(),reversal_reason=$3 WHERE id=$1 RETURNING *`,
        [id, u, reason],
      );
      await this.recalcTab(m, p.sales_tab_id);
      await this.audit.record(
        {
          businessId: b,
          branchId: p.branch_id,
          userId: u,
          action: 'SALES_PAYMENT_REVERSED',
          module: 'SALES',
          entityType: 'OrderPayment',
          entityId: id,
          eventCategory: 'TRANSACTION',
          severity: 'WARNING',
          reason,
        },
        m,
      );
      return r;
    });
  }

  async closeTab(b: string, id: string, u: string) {
    return this.db.transaction('SERIALIZABLE', async (m) => {
      const [t] = await m.query(
        `SELECT * FROM sales_tabs WHERE id=$1 AND business_id=$2 FOR UPDATE`,
        [id, b],
      );
      if (!t) throw new NotFoundException('Tab not found');
      if (t.status === 'CLOSED')
        return (
          await m.query(`SELECT * FROM receipts WHERE sales_tab_id=$1`, [id])
        )[0];
      const [zero] = await m.query(`SELECT $1::numeric=0 ok`, [t.balance_due]);
      if (t.status !== 'PAID' || !zero.ok)
        throw new ConflictException('Tab must be fully paid before closing');
      const liquidReservations = await m.query(
        `SELECT r.* FROM beverage_volume_reservations r JOIN sales_order_lines l ON l.id=r.sales_order_line_id JOIN sales_orders o ON o.id=l.sales_order_id WHERE o.sales_tab_id=$1 AND o.business_id=$2 AND r.status='ACTIVE' ORDER BY r.product_id,r.stock_location_id,r.id FOR UPDATE OF r`,
        [id, b],
      );
      for (const reservation of liquidReservations) {
        await m.query(
          `SELECT id FROM beverage_product_configs WHERE business_id=$1 AND product_id=$2 FOR UPDATE`,
          [b, reservation.product_id],
        );
        const bottles = await m.query(
          `SELECT * FROM open_beverage_containers WHERE business_id=$1 AND branch_id=$2 AND product_id=$3 AND stock_location_id=$4 AND status='OPEN' ORDER BY opened_at,id FOR UPDATE`,
          [
            b,
            t.branch_id,
            reservation.product_id,
            reservation.stock_location_id,
          ],
        );
        let remaining = Number(reservation.volume_ml);
        for (const bottle of bottles) {
          if (remaining <= 0.000001) break;
          const take = Math.min(
            remaining,
            Number(bottle.expected_remaining_volume_ml),
          );
          if (take <= 0) continue;
          const next = Math.max(
            0,
            Number(bottle.expected_remaining_volume_ml) - take,
          );
          await m.query(
            `UPDATE open_beverage_containers SET expected_remaining_volume_ml=$2,remaining_cost=round($2::numeric*unit_cost_per_ml,2),status=CASE WHEN $2::numeric<=0.000001 THEN 'EMPTY'::open_container_status ELSE status END,closed_at=CASE WHEN $2::numeric<=0.000001 THEN now() ELSE closed_at END,closed_by=CASE WHEN $2::numeric<=0.000001 THEN $3 ELSE closed_by END,version=version+1,updated_at=now() WHERE id=$1`,
            [bottle.id, next, u],
          );
          await m.query(
            `INSERT INTO beverage_consumption_entries(business_id,branch_id,stock_location_id,open_container_id,product_id,consumption_type,source_type,source_id,source_line_id,expected_volume_ml,actual_volume_ml,cost_amount,created_by) VALUES($1,$2,$3,$4,$5,'SALE','SALES_TAB',$6,$7,$8,$8,round($8::numeric*$9::numeric,2),$10)`,
            [
              b,
              t.branch_id,
              reservation.stock_location_id,
              bottle.id,
              reservation.product_id,
              id,
              reservation.sales_order_line_id,
              take,
              bottle.unit_cost_per_ml,
              u,
            ],
          );
          remaining -= take;
        }
        if (remaining > 0.000001)
          throw new ConflictException(
            'Insufficient open beverage volume to close tab',
          );
        await m.query(
          `UPDATE beverage_volume_reservations SET status='CONSUMED',consumed_at=now() WHERE id=$1`,
          [reservation.id],
        );
      }
      const reservations = await m.query(
        `SELECT r.*,ib.id balance_id,ib.average_unit_cost FROM sales_inventory_reservations r JOIN inventory_balances ib ON ib.business_id=r.business_id AND ib.stock_location_id=r.stock_location_id AND ib.product_id=r.product_id WHERE r.sales_tab_id=$1 AND r.status='ACTIVE' ORDER BY r.stock_location_id,r.product_id FOR UPDATE OF r,ib`,
        [id],
      );
      for (const r of reservations) {
        await m.query(
          `INSERT INTO inventory_ledger_entries(business_id,branch_id,stock_location_id,product_id,entry_type,document_type,document_id,document_line_id,document_number,posting_date,quantity,unit_cost,total_cost,created_by) VALUES($1,$2,$3,$4,'SALE_CONSUMPTION','SALES_TAB',$5,$6,$7,now(),-($8::numeric),$9,round(-($8::numeric)*$9::numeric,2),$10) ON CONFLICT DO NOTHING`,
          [
            b,
            t.branch_id,
            r.stock_location_id,
            r.product_id,
            id,
            r.id,
            t.tab_number,
            r.quantity,
            r.average_unit_cost,
            u,
          ],
        );
        await m.query(
          `UPDATE inventory_balances SET
             quantity_on_hand=quantity_on_hand-$2::numeric,
             reserved_quantity=greatest(0,reserved_quantity-$2::numeric),
             available_quantity=(quantity_on_hand-$2::numeric)-greatest(0,reserved_quantity-$2::numeric),
             inventory_value=round((quantity_on_hand-$2::numeric)*average_unit_cost,2),
             updated_at=now() WHERE id=$1`,
          [r.balance_id, r.quantity],
        );
        await m.query(
          `UPDATE sales_inventory_reservations SET status='CONSUMED',consumed_at=now() WHERE id=$1`,
          [r.id],
        );
      }
      const [old] = await m.query(
        `SELECT * FROM receipts WHERE sales_tab_id=$1`,
        [id],
      );
      if (old) return old;
      const n = await this.next(m, b, t.branch_id, 'SALES_RECEIPT');
      const [tot] = await m.query(
        `SELECT coalesce(sum(taxable_amount)FILTER(WHERE line_status NOT IN('VOIDED','CANCELLED')),0)taxable FROM sales_order_lines l JOIN sales_orders o ON o.id=l.sales_order_id WHERE o.sales_tab_id=$1`,
        [id],
      );
      const [ch] = await m.query(
        `SELECT coalesce(sum(change_amount)FILTER(WHERE status='COMPLETED'),0)change FROM order_payments WHERE sales_tab_id=$1`,
        [id],
      );
      const [receipt] = await m.query(
        `INSERT INTO receipts(business_id,branch_id,sales_tab_id,receipt_number,issued_by,subtotal,discount_amount,taxable_amount,tax_amount,total_amount,amount_paid,change_amount) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING *`,
        [
          b,
          t.branch_id,
          id,
          n,
          u,
          t.subtotal,
          t.discount_amount,
          tot.taxable,
          t.tax_amount,
          t.total_amount,
          t.amount_paid,
          ch.change,
        ],
      );
      await m.query(
        `INSERT INTO receipt_lines(receipt_id,product_id,description,quantity,unit_price,discount_amount,tax_rate,tax_amount,line_total) SELECT $1,l.product_id,l.description,l.quantity,l.unit_price,l.discount_amount,l.tax_rate,l.tax_amount,l.line_total FROM sales_order_lines l JOIN sales_orders o ON o.id=l.sales_order_id WHERE o.sales_tab_id=$2 AND l.line_status NOT IN('VOIDED','CANCELLED')`,
        [receipt.id, id],
      );
      await m.query(
        `INSERT INTO receipt_payments(receipt_id,payment_method_name,amount,payment_reference) SELECT $1,pm.name,op.amount,op.payment_reference FROM order_payments op JOIN payment_methods pm ON pm.id=op.payment_method_id WHERE op.sales_tab_id=$2 AND op.status='COMPLETED'`,
        [receipt.id, id],
      );
      await m.query(
        `UPDATE sales_tabs SET status='CLOSED',closed_by=$2,closed_at=now(),version=version+1,updated_at=now() WHERE id=$1`,
        [id, u],
      );
      await this.audit.record(
        {
          businessId: b,
          branchId: t.branch_id,
          userId: u,
          action: 'SALES_TAB_CLOSED',
          module: 'SALES',
          entityType: 'SalesTab',
          entityId: id,
          entityReference: t.tab_number,
          eventCategory: 'TRANSACTION',
          metadata: { receiptId: receipt.id, total: t.total_amount },
        },
        m,
      );
      await this.audit.record(
        {
          businessId: b,
          branchId: t.branch_id,
          userId: u,
          action: 'SALES_RECEIPT_GENERATED',
          module: 'SALES',
          entityType: 'Receipt',
          entityId: receipt.id,
          entityReference: receipt.receipt_number,
          eventCategory: 'TRANSACTION',
        },
        m,
      );
      return receipt;
    });
  }
}
