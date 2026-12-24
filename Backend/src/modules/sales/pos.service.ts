import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import type { AuthUser } from '../../common/interfaces/auth-user.interface.js';
import { AuditService } from '../audit/audit.service.js';
import type {
  PosCreateOrderDto,
  PosDiscountDto,
  PosMenuQueryDto,
  PosOrdersQueryDto,
  PosPaymentsDto,
  PosTabsQueryDto,
  PosUpdateOrderDto,
} from './pos.dto.js';
import type { OrderLineDto, UpdateOrderLineDto } from './sales.dto.js';
import { SalesService } from './sales.service.js';
import { AccountingService } from '../accounting/accounting.service.js';

@Injectable()
export class PosService {
  constructor(
    private readonly db: DataSource,
    private readonly sales: SalesService,
    private readonly audit: AuditService,
    private readonly accounting: AccountingService,
  ) {}

  private number(value: unknown) {
    const parsed = Number(value ?? 0);
    return Number.isFinite(parsed) ? parsed : 0;
  }

  private setting(
    rows: Array<{ setting_key: string; setting_value: unknown }>,
    key: string,
    fallback: unknown,
  ) {
    return (
      rows.find((row) => row.setting_key === key)?.setting_value ?? fallback
    );
  }

  async assertScope(
    user: AuthUser,
    branchId: string,
    stockLocationId?: string,
  ) {
    if (!user.businessId || !user.membershipId)
      throw new ForbiddenException('Business context required');
    const [branch] = await this.db.query(
      `SELECT br.id,br.name,br.timezone,b.currency_code,b.timezone business_timezone
       FROM branches br JOIN businesses b ON b.id=br.business_id
       JOIN business_users bu ON bu.id=$3 AND bu.business_id=br.business_id
         AND bu.user_id=$4 AND bu.is_active=true
       WHERE br.id=$1 AND br.business_id=$2 AND br.status='ACTIVE'
         AND br.deleted_at IS NULL AND (
           bu.is_owner=true OR EXISTS(
             SELECT 1 FROM user_roles ur JOIN roles r ON r.id=ur.role_id
             WHERE ur.business_user_id=bu.id AND ur.is_active=true
               AND ur.revoked_at IS NULL AND r.code='OWNER' AND r.is_active=true
           ) OR EXISTS(
             SELECT 1 FROM business_user_branches bub
             WHERE bub.business_user_id=bu.id AND bub.branch_id=br.id
               AND bub.is_active=true
           )
         ) LIMIT 1`,
      [branchId, user.businessId, user.membershipId, user.sub],
    );
    if (!branch) throw new ForbiddenException('Branch access denied');
    if (!stockLocationId) return { branch, stockLocation: null };
    const [stockLocation] = await this.db.query(
      `SELECT id,name,allow_sales,allow_negative_stock FROM stock_locations
       WHERE id=$1 AND business_id=$2 AND branch_id=$3 AND status='ACTIVE'
         AND deleted_at IS NULL`,
      [stockLocationId, user.businessId, branchId],
    );
    if (!stockLocation || !stockLocation.allow_sales)
      throw new ForbiddenException('Sales stock location is unavailable');
    return { branch, stockLocation };
  }

  private async assertOrderAccess(user: AuthUser, orderId: string) {
    const [order] = await this.db.query(
      `SELECT id,branch_id,sales_tab_id FROM sales_orders
       WHERE id=$1 AND business_id=$2`,
      [orderId, user.businessId],
    );
    if (!order) throw new NotFoundException('Order not found');
    await this.assertScope(user, order.branch_id);
    return order;
  }

  async initialize(user: AuthUser, branchId: string, stockLocationId?: string) {
    const businessId = user.businessId!;
    if (!stockLocationId) {
      const [location] = await this.db.query(
        `SELECT id FROM stock_locations WHERE business_id=$1 AND branch_id=$2
         AND status='ACTIVE' AND deleted_at IS NULL AND allow_sales=true
         ORDER BY is_default DESC,name LIMIT 1`,
        [businessId, branchId],
      );
      stockLocationId = location?.id;
    }
    if (!stockLocationId)
      throw new UnprocessableEntityException(
        'No active sales stock location is configured',
      );
    const { branch, stockLocation } = await this.assertScope(
      user,
      branchId,
      stockLocationId,
    );
    const [shiftRows, settings, paymentMethods] = await Promise.all([
      this.db.query(
        `SELECT id,status,opened_at,opening_float,shift_number FROM cashier_shifts
         WHERE business_id=$1 AND branch_id=$2 AND user_id=$3 AND status='OPEN'
         ORDER BY opened_at DESC LIMIT 1`,
        [businessId, branchId, user.sub],
      ),
      this.db.query(
        `SELECT DISTINCT ON(setting_key) setting_key,setting_value
         FROM (
           SELECT setting_key,setting_value,2 priority FROM branch_settings
           WHERE business_id=$1 AND branch_id=$2 AND is_sensitive=false
           UNION ALL
           SELECT setting_key,setting_value,1 priority FROM business_settings
           WHERE business_id=$1 AND is_sensitive=false
         ) configured ORDER BY setting_key,priority DESC`,
        [businessId, branchId],
      ),
      this.db.query(
        `SELECT code,name,is_active "isActive",is_cash "isCash",
                requires_reference "requiresReference"
         FROM payment_methods WHERE is_active=true
           AND (business_id IS NULL OR business_id=$1)
         ORDER BY is_cash DESC,name`,
        [businessId],
      ),
    ]);
    const permissions = user.permissions ?? [];
    const has = (permission: string) =>
      user.isBusinessOwner === true ||
      permissions.includes(permission) ||
      permissions.includes('*');
    return {
      branch: {
        id: branch.id,
        name: branch.name,
        currency: branch.currency_code,
        timezone: branch.timezone ?? branch.business_timezone,
      },
      stockLocation: { id: stockLocation.id, name: stockLocation.name },
      shift: shiftRows[0]
        ? {
            id: shiftRows[0].id,
            status: shiftRows[0].status,
            openedAt: shiftRows[0].opened_at,
            openingFloat: this.number(shiftRows[0].opening_float),
            shiftNumber: shiftRows[0].shift_number,
          }
        : null,
      settings: {
        pricesIncludeTax: Boolean(
          this.setting(settings, 'PRICE_INCLUDES_TAX', true),
        ),
        allowNegativeStock: Boolean(
          this.setting(
            settings,
            'ALLOW_NEGATIVE_STOCK',
            stockLocation.allow_negative_stock,
          ),
        ),
        allowOpenTabs: Boolean(this.setting(settings, 'ALLOW_OPEN_TABS', true)),
        requireTableForDineIn: Boolean(
          this.setting(settings, 'REQUIRE_TABLE_FOR_DINE_IN', true),
        ),
        receiptFooter: String(
          this.setting(settings, 'RECEIPT_FOOTER', 'Thank you'),
        ),
      },
      paymentMethods,
      permissions: {
        canCreateOrder: has('sales.orders.create'),
        requiresOrderShift: has('sales.payments.create'),
        canApplyDiscount: has('sales.discounts.apply'),
        canVoidOrder: has('sales.lines.void'),
        canProcessPayment: has('sales.payments.create'),
        canOpenTab: has('sales.tabs.manage'),
      },
    };
  }

  async menu(user: AuthUser, query: PosMenuQueryDto) {
    const businessId = user.businessId!;
    const { stockLocation } = await this.assertScope(
      user,
      query.branchId,
      query.stockLocationId,
    );
    const stockLocationId = stockLocation?.id ?? null;
    const search = query.search?.trim() || null;
    const params = [
      businessId,
      query.branchId,
      query.categoryId ?? null,
      search,
      stockLocationId,
      query.limit,
      (query.page - 1) * query.limit,
    ];
    const [categories, rows] = await Promise.all([
      this.db.query(
        `SELECT DISTINCT mc.id,mc.name,mc.display_order "displayOrder"
         FROM menu_categories mc JOIN menus m ON m.id=mc.menu_id
         JOIN menu_branches mb ON mb.menu_id=m.id AND mb.branch_id=$2 AND mb.is_active=true
         WHERE mc.business_id=$1 AND mc.is_active=true AND m.is_active=true
           AND m.deleted_at IS NULL AND (m.starts_at IS NULL OR m.starts_at<=now())
           AND (m.ends_at IS NULL OR m.ends_at>now())
         ORDER BY mc.display_order,mc.name`,
        [businessId, query.branchId],
      ),
      this.db.query(
        `SELECT mi.id "menuItemId",p.id "productId",coalesce(nullif(mi.display_name,''),p.name) name,
                coalesce(mi.description,p.description) description,mi.menu_category_id "categoryId",
                price.selling_price "sellingPrice",coalesce(tr.rate,0) "taxRate",p.image_url "imageUrl",
                ps.station_type station,p.track_inventory "trackStock",
                coalesce(stock.available_quantity,0) "availableQuantity",
                (NOT p.track_inventory OR p.allow_negative_stock OR coalesce(stock.available_quantity,0)>0) available,
                count(*) OVER()::int "totalCount"
         FROM menu_items mi JOIN menus m ON m.id=mi.menu_id
         JOIN menu_branches mb ON mb.menu_id=m.id AND mb.branch_id=$2 AND mb.is_active=true
         JOIN products p ON p.id=mi.product_id AND p.business_id=$1 AND p.is_active=true
           AND p.deleted_at IS NULL
         LEFT JOIN product_branches pb ON pb.product_id=p.id AND pb.branch_id=$2
         LEFT JOIN preparation_stations ps ON ps.id=mi.preparation_station_id AND ps.is_active=true
         LEFT JOIN tax_rates tr ON tr.id=p.tax_rate_id AND tr.is_active=true
         JOIN LATERAL(
           SELECT pp.selling_price FROM product_prices pp
           WHERE pp.business_id=$1 AND pp.product_id=p.id AND pp.unit_id=p.base_unit_id
             AND pp.is_active=true AND (pp.branch_id=$2 OR pp.branch_id IS NULL)
             AND (pp.starts_at IS NULL OR pp.starts_at<=now())
             AND (pp.ends_at IS NULL OR pp.ends_at>now())
           ORDER BY pp.branch_id NULLS LAST LIMIT 1
         ) price ON true
         LEFT JOIN LATERAL(
           SELECT sum(ib.available_quantity) available_quantity FROM inventory_balances ib
           WHERE ib.business_id=$1 AND ib.branch_id=$2 AND ib.product_id=p.id
             AND ($5::uuid IS NULL OR ib.stock_location_id=$5)
         ) stock ON true
         WHERE mi.business_id=$1 AND mi.is_active=true AND mi.is_available=true
           AND mi.deleted_at IS NULL AND m.is_active=true AND m.deleted_at IS NULL
           AND (m.starts_at IS NULL OR m.starts_at<=now()) AND (m.ends_at IS NULL OR m.ends_at>now())
           AND (pb.id IS NULL OR pb.is_available=true)
           AND ($3::uuid IS NULL OR mi.menu_category_id=$3)
           AND ($4::text IS NULL OR coalesce(nullif(mi.display_name,''),p.name) ILIKE '%'||$4||'%'
                OR p.sku ILIKE '%'||$4||'%' OR p.barcode ILIKE '%'||$4||'%')
         ORDER BY mi.display_order,name LIMIT $6 OFFSET $7`,
        params,
      ),
    ]);
    const total = Number(rows[0]?.totalCount ?? 0);
    return {
      categories,
      items: (rows as Array<Record<string, unknown>>).map((source) => {
        const { totalCount: _totalCount, ...row } = source;
        return {
          ...row,
          sellingPrice: this.number(row.sellingPrice),
          taxRate: this.number(row.taxRate),
          availableQuantity: this.number(row.availableQuantity),
        };
      }),
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit),
      },
    };
  }

  async tables(user: AuthUser, branchId: string) {
    await this.assertScope(user, branchId);
    const items = await this.db.query(
      `SELECT t.id,t.code number,t.name,t.capacity,
              CASE WHEN t.operational_status='ACTIVE' AND active.tab_id IS NULL THEN 'AVAILABLE'
                   WHEN t.operational_status='ACTIVE' THEN 'OCCUPIED'
                   WHEN t.operational_status='INACTIVE' THEN 'INACTIVE' ELSE 'CLEANING' END status,
              active.order_id "activeOrderId",active.waiter_id "waiterId",active.waiter_name "waiterName"
       FROM service_tables t LEFT JOIN LATERAL(
         SELECT st.id tab_id,st.waiter_id,u.first_name||' '||u.last_name waiter_name,
                (SELECT so.id FROM sales_orders so WHERE so.sales_tab_id=st.id
                 AND so.status NOT IN('VOIDED','CANCELLED') ORDER BY so.created_at DESC LIMIT 1) order_id
         FROM sales_tabs st LEFT JOIN users u ON u.id=st.waiter_id
         WHERE st.service_table_id=t.id AND st.status IN('OPEN','PARTIALLY_PAID','PAID')
         ORDER BY st.opened_at DESC LIMIT 1
       ) active ON true
       WHERE t.business_id=$1 AND t.branch_id=$2 AND t.deleted_at IS NULL
       ORDER BY t.display_order,t.code`,
      [user.businessId, branchId],
    );
    return { items };
  }

  async listTabs(user: AuthUser, query: PosTabsQueryDto) {
    await this.assertScope(user, query.branchId);
    const rows = await this.db.query(
      `SELECT st.id,st.version,st.tab_number "tabNumber",st.tab_name "tabName",
              st.tab_type "tabType",st.status,st.service_table_id "tableId",
              st.customer_group_id "customerGroupId",st.notes,
              st.opened_at "openedAt",st.closed_at "closedAt",
              st.subtotal::float subtotal,st.discount_amount::float "discountTotal",
              st.tax_amount::float "taxTotal",st.total_amount::float total,
              st.amount_paid::float "amountPaid",st.balance_due::float "amountDue",
              t.code "tableNumber",t.name "tableName",
              u.id "waiterId",u.first_name "waiterFirstName",u.last_name "waiterLastName",
              opener.id "openedById",opener.first_name "openedByFirstName",
              opener.last_name "openedByLastName",
              latest.id "orderId",latest.order_number "orderNumber",
              latest.status "orderStatus",latest.item_count "itemCount",
              count(*) OVER()::int "totalCount"
       FROM sales_tabs st LEFT JOIN service_tables t ON t.id=st.service_table_id
       LEFT JOIN users u ON u.id=st.waiter_id
       LEFT JOIN users opener ON opener.id=st.opened_by
       LEFT JOIN LATERAL(
         SELECT so.id,so.order_number,so.status,
                count(sol.id) FILTER(WHERE sol.line_status NOT IN('VOIDED','CANCELLED'))::int item_count
         FROM sales_orders so LEFT JOIN sales_order_lines sol ON sol.sales_order_id=so.id
         WHERE so.sales_tab_id=st.id
         GROUP BY so.id ORDER BY so.created_at DESC LIMIT 1
       ) latest ON true
       WHERE st.business_id=$1 AND st.branch_id=$2
         AND ($3::text IS NULL OR
              ($3='ACTIVE' AND st.status IN('OPEN','PARTIALLY_PAID','PAID')) OR
              st.status::text=$3)
       ORDER BY st.opened_at DESC LIMIT $4 OFFSET $5`,
      [
        user.businessId,
        query.branchId,
        query.status ?? null,
        query.limit,
        (query.page - 1) * query.limit,
      ],
    );
    const total = Number(rows[0]?.totalCount ?? 0);
    return {
      items: (rows as Array<Record<string, unknown>>).map((source) => {
        const {
          totalCount: _totalCount,
          tableId,
          tableNumber,
          tableName,
          waiterId,
          waiterFirstName,
          waiterLastName,
          openedById,
          openedByFirstName,
          openedByLastName,
          ...row
        } = source;
        return {
          ...row,
          tableId,
          table: tableId
            ? { id: tableId, number: tableNumber, name: tableName }
            : null,
          waiter: waiterId
            ? {
                id: waiterId,
                firstName: waiterFirstName,
                lastName: waiterLastName,
              }
            : null,
          openedBy: openedById
            ? {
                id: openedById,
                firstName: openedByFirstName,
                lastName: openedByLastName,
              }
            : null,
        };
      }),
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit),
      },
    };
  }

  async createOrder(user: AuthUser, dto: PosCreateOrderDto) {
    await this.assertScope(user, dto.branchId, dto.stockLocationId);
    const created = await this.db.transaction(async (manager) => {
      // Order-taking staff do not operate a cash drawer. A user with payment
      // permissions (including owners) must still use their own open shift.
      const requiresShift = user.isBusinessOwner === true ||
        user.permissions?.includes('sales.payments.create') !== false;
      if (requiresShift || dto.shiftId) {
        const [shift] = await manager.query(
        `SELECT id FROM cashier_shifts WHERE id=$1 AND business_id=$2 AND branch_id=$3
         AND user_id=$4 AND status='OPEN' FOR UPDATE`,
        [dto.shiftId, user.businessId, dto.branchId, user.sub],
        );
        if (!shift)
          throw new ConflictException('An open shift is required to create an order');
      }
      if (dto.orderType === 'DINE_IN' && !dto.tableId)
        throw new UnprocessableEntityException(
          'A table is required for dine-in orders',
        );
      if (dto.orderType !== 'DINE_IN' && dto.tableId)
        throw new UnprocessableEntityException(
          'Only dine-in orders can use a table',
        );
      if (dto.tableId) {
        const [table] = await manager.query(
          `SELECT id FROM service_tables WHERE id=$1 AND business_id=$2 AND branch_id=$3
           AND operational_status='ACTIVE' AND deleted_at IS NULL FOR UPDATE`,
          [dto.tableId, user.businessId, dto.branchId],
        );
        if (!table)
          throw new UnprocessableEntityException(
            'The selected table is unavailable',
          );
        const [occupied] = await manager.query(
          `SELECT id FROM sales_tabs WHERE service_table_id=$1
           AND status IN('OPEN','PARTIALLY_PAID','PAID')`,
          [dto.tableId],
        );
        if (occupied)
          throw new ConflictException('The selected table is occupied');
      }
      let customerGroupId = dto.customerGroupId;
      if (!customerGroupId) {
        const [group] = await manager.query(
          `SELECT id FROM customer_groups WHERE business_id=$1 AND is_default=true AND is_active=true`,
          [user.businessId],
        );
        customerGroupId = group?.id;
      }
      if (!customerGroupId)
        throw new UnprocessableEntityException(
          'An active customer group is required',
        );
      const tabNumber = await this.sales.next(
        manager,
        user.businessId!,
        dto.branchId,
        'SALES_TAB',
      );
      const [tab] = await manager.query(
        `INSERT INTO sales_tabs(business_id,branch_id,service_table_id,customer_group_id,
          tab_number,tab_type,waiter_id,opened_by,notes)
         VALUES($1,$2,$3,$4,$5,$6::sales_tab_type,$7,$7,$8) RETURNING *`,
        [
          user.businessId,
          dto.branchId,
          dto.tableId,
          customerGroupId,
          tabNumber,
          dto.orderType,
          user.sub,
          dto.notes,
        ],
      );
      const orderNumber = await this.sales.next(
        manager,
        user.businessId!,
        dto.branchId,
        'SALES_ORDER',
      );
      const [order] = await manager.query(
        `INSERT INTO sales_orders(business_id,branch_id,sales_tab_id,order_number,ordered_by,notes)
         VALUES($1,$2,$3,$4,$5,$6) RETURNING *`,
        [
          user.businessId,
          dto.branchId,
          tab.id,
          orderNumber,
          user.sub,
          dto.notes,
        ],
      );
      return order;
    });
    return this.order(user, created.id);
  }

  async listOrders(user: AuthUser, query: PosOrdersQueryDto) {
    await this.assertScope(user, query.branchId, query.stockLocationId);
    const rows = await this.db.query(
      `SELECT o.id,o.version,o.order_number "orderNumber",o.status,
              st.tab_type "orderType",o.branch_id "branchId",
              st.id "tabId",st.total_amount::float "total",
              st.amount_paid::float "amountPaid",st.balance_due::float "amountDue",
              o.created_at "createdAt",tb.id "tableId",tb.code "tableNumber",
              tb.name "tableName",u.id "userId",u.first_name "firstName",u.last_name "lastName",
              (SELECT count(*)::int FROM sales_order_lines ol
               WHERE ol.sales_order_id=o.id
                 AND ol.line_status NOT IN('VOIDED','CANCELLED')) "itemCount",
              count(*) OVER()::int "totalCount"
       FROM sales_orders o JOIN sales_tabs st ON st.id=o.sales_tab_id
       LEFT JOIN service_tables tb ON tb.id=st.service_table_id
       LEFT JOIN users u ON u.id=o.ordered_by
       WHERE o.business_id=$1 AND o.branch_id=$2
         AND ($3::text IS NULL OR o.status::text=$3)
         AND ($4::text IS NULL OR st.tab_type::text=$4)
         AND ($5::text IS NULL OR o.order_number ILIKE '%'||$5||'%')
       ORDER BY o.created_at DESC LIMIT $6 OFFSET $7`,
      [
        user.businessId,
        query.branchId,
        query.status ?? null,
        query.orderType ?? null,
        query.search?.trim() || null,
        query.limit,
        (query.page - 1) * query.limit,
      ],
    );
    const total = Number(rows[0]?.totalCount ?? 0);
    return {
      items: rows.map((row: Record<string, unknown>) => {
        const {
          totalCount: _count,
          tableId,
          tableNumber,
          tableName,
          userId,
          firstName,
          lastName,
          ...order
        } = row;
        return {
          ...order,
          table: tableId
            ? { id: tableId, number: tableNumber, name: tableName }
            : null,
          createdBy: userId ? { id: userId, firstName, lastName } : null,
        };
      }),
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit),
      },
    };
  }

  async order(user: AuthUser, orderId: string) {
    await this.assertOrderAccess(user, orderId);
    const [order] = await this.db.query(
      `SELECT o.id,o.version,o.order_number "orderNumber",o.status,
              st.tab_type "orderType",o.branch_id "branchId",
              st.id "tabId",st.service_table_id "tableId",
              st.customer_group_id "customerGroupId",
              st.subtotal::float subtotal,
              st.discount_amount::float "discountTotal",
              st.tax_amount::float "taxTotal",
              st.total_amount::float total,
              st.amount_paid::float "amountPaid",
              st.balance_due::float "amountDue",
              o.notes,o.created_at "createdAt",o.updated_at "updatedAt",
              o.confirmed_at "sentAt",st.closed_at "closedAt",
              tb.code "tableNumber",tb.name "tableName",
              u.id "userId",u.first_name "firstName",u.last_name "lastName"
       FROM sales_orders o
       JOIN sales_tabs st ON st.id=o.sales_tab_id
       LEFT JOIN service_tables tb ON tb.id=st.service_table_id
       LEFT JOIN users u ON u.id=o.ordered_by
       WHERE o.id=$1 AND o.business_id=$2`,
      [orderId, user.businessId],
    );
    if (!order) throw new NotFoundException('Order not found');
    const lines = await this.db.query(
      `SELECT l.id,l.sales_order_id "orderId",l.menu_item_id "menuItemId",
              l.product_id "productId",l.description name,
              l.quantity::float quantity,l.unit_price::float "unitPrice",
              l.tax_rate::float "taxRate",l.tax_amount::float "taxAmount",
              l.discount_amount::float "discountAmount",
              l.line_total::float "lineTotal",l.notes,
              ps.station_type station,
              (l.line_status IN('SENT','PREPARING','READY','SERVED')) sent,
              CASE WHEN l.line_status='SENT' THEN l.updated_at ELSE NULL END "sentAt",
              CASE WHEN l.line_status IN('VOIDED','CANCELLED')
                   THEN l.line_status::text ELSE 'ACTIVE' END status,
              NULL::text "voidReason"
       FROM sales_order_lines l
       LEFT JOIN preparation_stations ps ON ps.id=l.preparation_station_id
       WHERE l.sales_order_id=$1 ORDER BY l.created_at`,
      [orderId],
    );
    return {
      id: order.id,
      version: order.version,
      orderNumber: order.orderNumber,
      status: order.status,
      orderType: order.orderType,
      branchId: order.branchId,
      stockLocationId: null,
      shiftId: null,
      tableId: order.tableId,
      table: order.tableId
        ? {
            id: order.tableId,
            number: order.tableNumber,
            name: order.tableName,
          }
        : null,
      customerGroupId: order.customerGroupId,
      lines,
      subtotal: this.number(order.subtotal),
      discountTotal: this.number(order.discountTotal),
      taxTotal: this.number(order.taxTotal),
      total: this.number(order.total),
      amountPaid: this.number(order.amountPaid),
      amountDue: this.number(order.amountDue),
      notes: order.notes,
      createdBy: order.userId
        ? {
            id: order.userId,
            firstName: order.firstName,
            lastName: order.lastName,
          }
        : null,
      createdAt: order.createdAt,
      updatedAt: order.updatedAt,
      sentAt: order.sentAt,
      paidAt: null,
      closedAt: order.closedAt,
      voidedAt: null,
      voidReason: null,
    };
  }

  async addLine(user: AuthUser, orderId: string, dto: OrderLineDto) {
    await this.assertOrderAccess(user, orderId);
    await this.sales.addLine(user.businessId!, orderId, dto);
    return this.order(user, orderId);
  }
  async addLines(user: AuthUser, orderId: string, lines: OrderLineDto[]) {
    await this.assertOrderAccess(user, orderId);
    if (!lines.length)
      throw new UnprocessableEntityException(
        'At least one order line is required',
      );
    await this.db.transaction(async (manager) => {
      const [order] = await manager.query(
        `SELECT * FROM sales_orders WHERE id=$1 AND business_id=$2 AND status='DRAFT' FOR UPDATE`,
        [orderId, user.businessId],
      );
      if (!order) throw new ConflictException('DRAFT Order not found');
      for (const line of lines) {
        const [menuItem] = await manager.query(
          `SELECT mi.*,p.base_unit_id,p.name product_name FROM menu_items mi
           JOIN products p ON p.id=mi.product_id AND p.business_id=$1 AND p.is_active
           JOIN menus mn ON mn.id=mi.menu_id AND mn.is_active
           JOIN menu_branches mb ON mb.menu_id=mn.id AND mb.branch_id=$3 AND mb.is_active
           WHERE mi.id=$2 AND mi.business_id=$1 AND mi.is_active AND mi.is_available
             AND (mn.starts_at IS NULL OR mn.starts_at<=now())
             AND (mn.ends_at IS NULL OR mn.ends_at>now())`,
          [user.businessId, line.menuItemId, order.branch_id],
        );
        if (!menuItem)
          throw new UnprocessableEntityException(
            'A selected menu item is unavailable',
          );
        await manager.query(
          `INSERT INTO sales_order_lines(business_id,sales_order_id,menu_item_id,product_id,
             preparation_station_id,description,unit_id,quantity,notes)
           VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
          [
            user.businessId,
            orderId,
            line.menuItemId,
            menuItem.product_id,
            menuItem.preparation_station_id,
            menuItem.display_name || menuItem.product_name,
            menuItem.base_unit_id,
            line.quantity,
            line.notes,
          ],
        );
      }
    });
    return this.order(user, orderId);
  }
  async updateLine(
    user: AuthUser,
    orderId: string,
    lineId: string,
    dto: UpdateOrderLineDto,
  ) {
    await this.assertOrderAccess(user, orderId);
    await this.sales.updateLine(user.businessId!, orderId, lineId, dto);
    return this.order(user, orderId);
  }
  async deleteLine(user: AuthUser, orderId: string, lineId: string) {
    await this.assertOrderAccess(user, orderId);
    await this.sales.deleteLine(user.businessId!, orderId, lineId);
    return this.order(user, orderId);
  }

  async updateOrder(user: AuthUser, orderId: string, dto: PosUpdateOrderDto) {
    await this.assertOrderAccess(user, orderId);
    const [row] = await this.db.query(
      `UPDATE sales_orders SET notes=$3,version=version+1,updated_at=now()
       WHERE id=$1 AND business_id=$2 AND status='DRAFT' AND version=$4 RETURNING *`,
      [orderId, user.businessId, dto.notes, dto.version],
    );
    if (!row)
      throw new ConflictException('Order changed or is no longer editable');
    return this.order(user, orderId);
  }

  async send(user: AuthUser, orderId: string) {
    await this.assertOrderAccess(user, orderId);
    const order = await this.sales.order(user.businessId!, orderId);
    if (order.status === 'DRAFT')
      await this.sales.confirm(user.businessId!, orderId, user.sub);
    return this.sales.send(user.businessId!, orderId);
  }

  async discount(user: AuthUser, orderId: string, dto: PosDiscountDto) {
    await this.assertOrderAccess(user, orderId);
    const [order] = await this.db.query(
      `SELECT so.sales_tab_id,so.branch_id,so.order_number,so.version,st.total_amount
       FROM sales_orders so JOIN sales_tabs st ON st.id=so.sales_tab_id
       WHERE so.id=$1 AND so.business_id=$2`,
      [orderId, user.businessId],
    );
    if (!order) throw new NotFoundException('Order not found');
    if (dto.version !== undefined && Number(order.version) !== dto.version) {
      throw new ConflictException(
        'Order changed; reload it before applying a discount',
      );
    }

    const [configured] = await this.db.query(
      `SELECT setting_value FROM business_settings
       WHERE business_id=$1 AND setting_key='MAX_DISCOUNT_PERCENTAGE'`,
      [user.businessId],
    );
    const maximumPercentage = this.number(configured?.setting_value ?? 10);
    const orderTotal = this.number(order.total_amount);
    const requestedPercentage =
      dto.discountType === 'PERCENTAGE'
        ? this.number(dto.discountValue)
        : orderTotal > 0
          ? (this.number(dto.discountValue) / orderTotal) * 100
          : 0;

    if (requestedPercentage > maximumPercentage && !dto.authorizedBy) {
      const [workflow] = await this.db.query(
        `SELECT id FROM approval_workflows
         WHERE business_id=$1 AND document_type='SALES_DISCOUNT'
           AND is_active=true AND(branch_id IS NULL OR branch_id=$2)
           AND(effective_from IS NULL OR effective_from<=now())
           AND(effective_to IS NULL OR effective_to>now())
         ORDER BY branch_id NULLS LAST,priority DESC LIMIT 1`,
        [user.businessId, order.branch_id],
      );
      if (!workflow) {
        throw new UnprocessableEntityException(
          'Discount exceeds the permitted limit and no approval workflow is configured',
        );
      }
      const [existing] = await this.db.query(
        `SELECT id,status FROM approval_requests
         WHERE business_id=$1 AND document_type='SALES_DISCOUNT'
           AND document_id=$2 AND status IN('PENDING','IN_REVIEW','RETURNED')
         ORDER BY submitted_at DESC LIMIT 1`,
        [user.businessId, orderId],
      );
      if (existing) {
        return {
          approvalRequired: true,
          approvalRequestId: existing.id,
          status: existing.status,
          maximumPercentage,
        };
      }
      const [request] = await this.db.query(
        `INSERT INTO approval_requests(
           business_id,branch_id,workflow_id,document_type,document_id,
           document_reference,document_amount,document_percentage,
           subject_snapshot,submitted_by
         ) VALUES($1,$2,$3,'SALES_DISCOUNT',$4,$5,$6,$7,$8::jsonb,$9)
         RETURNING id,status`,
        [
          user.businessId,
          order.branch_id,
          workflow.id,
          orderId,
          order.order_number,
          dto.discountValue,
          requestedPercentage,
          JSON.stringify({
            orderId,
            orderNumber: order.order_number,
            discountType: dto.discountType,
            discountValue: dto.discountValue,
            reason: dto.reason,
            maximumPercentage,
          }),
          user.sub,
        ],
      );
      await this.audit.record({
        businessId: user.businessId!,
        branchId: order.branch_id,
        userId: user.sub,
        action: 'SALES_DISCOUNT_APPROVAL_REQUESTED',
        module: 'SALES',
        entityType: 'SalesOrder',
        entityId: orderId,
        entityReference: order.order_number,
        eventCategory: 'TRANSACTION',
        metadata: { requestedPercentage, maximumPercentage },
      });
      return {
        approvalRequired: true,
        approvalRequestId: request.id,
        status: request.status,
        maximumPercentage,
      };
    }

    if (requestedPercentage > maximumPercentage && dto.authorizedBy) {
      const [authorizer] = await this.db.query(
        `SELECT 1 FROM business_users bu
         JOIN user_roles ur ON ur.business_user_id=bu.id AND ur.is_active=true
           AND ur.revoked_at IS NULL
         JOIN role_permissions rp ON rp.role_id=ur.role_id
         JOIN permissions p ON p.id=rp.permission_id AND p.is_active=true
         WHERE bu.business_id=$1 AND bu.user_id=$2 AND bu.is_active=true
           AND p.code='sales.discounts.override' LIMIT 1`,
        [user.businessId, dto.authorizedBy],
      );
      if (!authorizer) {
        throw new ForbiddenException('Discount authorizer is not permitted');
      }
    }
    return this.sales.discount(
      user.businessId!,
      order.sales_tab_id,
      null,
      user.sub,
      dto,
    );
  }

  async voidOrder(user: AuthUser, orderId: string, reason: string) {
    await this.assertOrderAccess(user, orderId);
    const businessId = user.businessId!;
    return this.db.transaction(async (manager) => {
      const [order] = await manager.query(
        `SELECT * FROM sales_orders WHERE id=$1 AND business_id=$2 FOR UPDATE`,
        [orderId, businessId],
      );
      if (!order) throw new NotFoundException('Order not found');
      const [tab] = await manager.query(
        `SELECT status FROM sales_tabs WHERE id=$1 AND business_id=$2 FOR UPDATE`,
        [order.sales_tab_id, businessId],
      );
      if (['PAID', 'CLOSED'].includes(tab?.status))
        throw new ConflictException('Paid or closed orders cannot be voided');
      if (order.status === 'VOIDED') return order;
      const lines = await manager.query(
        `SELECT id FROM sales_order_lines WHERE sales_order_id=$1
         AND line_status NOT IN('VOIDED','CANCELLED') FOR UPDATE`,
        [orderId],
      );
      for (const line of lines)
        await this.sales.releaseLine(manager, businessId, line.id);
      await manager.query(
        `UPDATE sales_order_lines SET line_status='VOIDED',updated_at=now()
         WHERE sales_order_id=$1 AND line_status NOT IN('VOIDED','CANCELLED')`,
        [orderId],
      );
      await manager.query(
        `UPDATE order_ticket_lines SET status='CANCELLED',updated_at=now()
         WHERE sales_order_line_id IN(
           SELECT id FROM sales_order_lines WHERE sales_order_id=$1
         ) AND status IN('PENDING','PREPARING')`,
        [orderId],
      );
      await manager.query(
        `UPDATE order_tickets SET status='CANCELLED',updated_at=now()
         WHERE sales_order_id=$1 AND status NOT IN('COMPLETED','CANCELLED')`,
        [orderId],
      );
      await manager.query(
        `UPDATE sales_orders SET status='VOIDED',version=version+1,updated_at=now()
         WHERE id=$1`,
        [orderId],
      );
      await this.sales.recalcTab(manager, order.sales_tab_id);
      const [remaining] = await manager.query(
        `SELECT 1 FROM sales_orders
         WHERE sales_tab_id=$1 AND id<>$2
           AND status NOT IN('VOIDED','CANCELLED') LIMIT 1`,
        [order.sales_tab_id, orderId],
      );
      if (!remaining) {
        await manager.query(
          `UPDATE sales_tabs SET status='CANCELLED',closed_at=now(),closed_by=$2,
             version=version+1,updated_at=now()
           WHERE id=$1 AND status='OPEN' AND balance_due=0`,
          [order.sales_tab_id, user.sub],
        );
      }
      await this.audit.record(
        {
          businessId,
          branchId: order.branch_id,
          userId: user.sub,
          action: 'SALES_ORDER_VOIDED',
          module: 'SALES',
          entityType: 'SalesOrder',
          entityId: orderId,
          entityReference: order.order_number,
          eventCategory: 'TRANSACTION',
          severity: 'WARNING',
          reason,
        },
        manager,
      );
      return { ...order, status: 'VOIDED', reason };
    });
  }

  async tabForOrder(businessId: string, orderId: string) {
    const [row] = await this.db.query(
      `SELECT st.* FROM sales_tabs st JOIN sales_orders so ON so.sales_tab_id=st.id
       WHERE so.id=$1 AND so.business_id=$2`,
      [orderId, businessId],
    );
    if (!row) throw new NotFoundException('Order not found');
    return row;
  }

  async pay(
    user: AuthUser,
    orderId: string,
    dto: PosPaymentsDto,
    idempotencyKey?: string,
  ) {
    await this.assertOrderAccess(user, orderId);
    const tab = await this.tabForOrder(user.businessId!, orderId);
    if (!dto.payments.length)
      throw new UnprocessableEntityException(
        'At least one payment is required',
      );
    const paymentResult = await this.db.transaction(
      'SERIALIZABLE',
      async (manager) => {
        const [shift] = await manager.query(
          `SELECT id FROM cashier_shifts WHERE id=$1 AND business_id=$2 AND branch_id=$3
         AND user_id=$4 AND status='OPEN' FOR UPDATE`,
          [dto.shiftId, user.businessId, tab.branch_id, user.sub],
        );
        if (!shift)
          throw new ConflictException(
            'An open shift is required to receive payment',
          );
        const [lockedTab] = await manager.query(
          `SELECT * FROM sales_tabs WHERE id=$1 AND business_id=$2
         AND status IN('OPEN','PARTIALLY_PAID') FOR UPDATE`,
          [tab.id, user.businessId],
        );
        if (!lockedTab) throw new ConflictException('Order is not payable');
        if (idempotencyKey) {
          const old = await manager.query(
            `SELECT * FROM order_payments WHERE business_id=$1 AND idempotency_key LIKE $2||'-%'
           ORDER BY created_at`,
            [user.businessId, idempotencyKey],
          );
          if (old.length) {
            return {
              payments: old,
              change: old.reduce(
                (sum: number, payment: Record<string, unknown>) =>
                  sum + this.number(payment.change_amount),
                0,
              ),
              idempotentReplay: true,
            };
          }
        }
        let remaining = this.number(lockedTab.balance_due);
        const created: unknown[] = [];
        let cashTenderApplied = false;
        for (let index = 0; index < dto.payments.length; index += 1) {
          const item = dto.payments[index];
          const [method] = await manager.query(
            `SELECT * FROM payment_methods WHERE code=$1 AND is_active=true
           AND (business_id IS NULL OR business_id=$2) ORDER BY business_id NULLS FIRST LIMIT 1`,
            [item.method.toUpperCase(), user.businessId],
          );
          if (!method)
            throw new UnprocessableEntityException(
              `Payment method ${item.method} is unavailable`,
            );
          if (method.requires_reference && !item.reference)
            throw new UnprocessableEntityException(
              `${method.name} requires a reference`,
            );
          const amount = Math.min(item.amount, remaining);
          if (amount <= 0)
            throw new UnprocessableEntityException(
              'Payment exceeds the balance due',
            );
          const tendered =
            method.is_cash && !cashTenderApplied
              ? (dto.amountTendered ?? item.amount)
              : null;
          if (method.is_cash && tendered! < amount)
            throw new UnprocessableEntityException(
              'Tendered cash is insufficient',
            );
          const change = method.is_cash
            ? Math.max(0, this.number(tendered) - amount)
            : 0;
          const [payment] = await manager.query(
            `INSERT INTO order_payments(business_id,branch_id,sales_tab_id,cashier_shift_id,
            payment_method_id,amount,tendered_amount,change_amount,payment_reference,
            received_by,idempotency_key)
           VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
            [
              user.businessId,
              tab.branch_id,
              tab.id,
              dto.shiftId,
              method.id,
              amount,
              tendered,
              change,
              item.reference,
              user.sub,
              idempotencyKey ? `${idempotencyKey}-${index}` : null,
            ],
          );
          created.push({
            ...payment,
            methodCode: method.code,
            methodName: method.name,
          });
          remaining = Math.max(0, remaining - amount);
          cashTenderApplied ||= Boolean(method.is_cash);
        }
        await this.sales.recalcTab(manager, tab.id);
        await this.audit.record(
          {
            businessId: user.businessId!,
            branchId: tab.branch_id,
            userId: user.sub,
            action: 'SALES_PAYMENT_RECORDED',
            module: 'SALES',
            entityType: 'SalesTab',
            entityId: tab.id,
            entityReference: tab.tab_number,
            eventCategory: 'TRANSACTION',
            metadata: { paymentCount: created.length },
          },
          manager,
        );
        return {
          payments: created,
          change: created.reduce(
            (sum: number, payment: unknown) =>
              sum +
              this.number((payment as Record<string, unknown>).change_amount),
            0,
          ),
          balanceDue: remaining,
        };
      },
    );
    const updatedOrder = await this.order(user, orderId);
    // Post each actual receipt, including partial and split payments, to its
    // own cash/bank/card/mobile account. A tab-level cash journal would misstate
    // the chart of accounts for non-cash tenders and partial payments.
    const [legacyJournal] = await this.db.query(
      `SELECT id FROM financial_transactions WHERE business_id=$1 AND source_module='SALES' AND source_document_id=$2 LIMIT 1`,
      [user.businessId, tab.id],
    );
    for (const item of legacyJournal ? [] : paymentResult.payments as Array<Record<string, unknown>>) {
      const method = String(item.methodCode ?? '');
      const debitAccountNumber = method === 'CASH' ? '1100' : method === 'CARD' ? '1140' : method === 'BANK_TRANSFER' ? '1120' : '1130';
      await this.accounting.postOperational(user.businessId!, tab.branch_id, user.sub, {
        sourceModule: 'SALES_PAYMENT',
        sourceDocumentType: 'ORDER_PAYMENT',
        sourceDocumentId: String(item.id),
        sourceDocumentNumber: tab.tab_number,
        postingDate: new Date().toISOString().slice(0, 10),
        description: `POS ${method} payment: ${tab.tab_number}`,
        debitAccountNumber,
        creditAccountNumber: '4200',
        amount: this.number(item.amount),
      });
    }
    return {
      order: updatedOrder,
      payments: paymentResult.payments,
      amountPaid: updatedOrder.amountPaid,
      amountDue: updatedOrder.amountDue,
      change: paymentResult.change,
      ...(paymentResult.idempotentReplay ? { idempotentReplay: true } : {}),
    };
  }

  async payments(user: AuthUser, orderId: string) {
    await this.assertOrderAccess(user, orderId);
    const tab = await this.tabForOrder(user.businessId!, orderId);
    return this.sales.payments(user.businessId!, tab.id);
  }

  async reversePayment(
    user: AuthUser,
    orderId: string,
    paymentId: string,
    reason: string,
  ) {
    await this.assertOrderAccess(user, orderId);
    const tab = await this.tabForOrder(user.businessId!, orderId);
    const [belongs] = await this.db.query(
      `SELECT id FROM order_payments WHERE id=$1 AND business_id=$2 AND sales_tab_id=$3`,
      [paymentId, user.businessId, tab.id],
    );
    if (!belongs)
      throw new NotFoundException('Payment not found for this order');
    return this.sales.reversePayment(
      user.businessId!,
      paymentId,
      user.sub,
      reason,
    );
  }

  async closeOrder(user: AuthUser, orderId: string) {
    await this.assertOrderAccess(user, orderId);
    const tab = await this.tabForOrder(user.businessId!, orderId);
    const receipt = await this.sales.closeTab(
      user.businessId!,
      tab.id,
      user.sub,
    );
    await this.postCostOfSales(user, tab.id, tab.branch_id, tab.tab_number);
    return receipt;
  }

  async closeTab(user: AuthUser, tabId: string) {
    const [tab] = await this.db.query(
      `SELECT branch_id FROM sales_tabs WHERE id=$1 AND business_id=$2`,
      [tabId, user.businessId],
    );
    if (!tab) throw new NotFoundException('Tab not found');
    await this.assertScope(user, tab.branch_id);
    const receipt = await this.sales.closeTab(
      user.businessId!,
      tabId,
      user.sub,
    );
    await this.postCostOfSales(
      user,
      tabId,
      tab.branch_id,
      receipt.receipt_number,
    );
    return receipt;
  }

  private async postCostOfSales(
    user: AuthUser,
    tabId: string,
    branchId: string,
    documentNumber: string,
  ) {
    const [cost] = await this.db.query(
      `SELECT (coalesce(sum(abs(total_cost)),0) + coalesce((SELECT sum(cost_amount) FROM beverage_consumption_entries WHERE business_id=$1 AND source_type='SALES_TAB' AND source_id=$2 AND consumption_type='SALE'),0))::numeric amount
       FROM inventory_ledger_entries
       WHERE business_id=$1 AND document_type='SALES_TAB' AND document_id=$2
         AND entry_type='SALE_CONSUMPTION'`,
      [user.businessId, tabId],
    );
    await this.accounting.postOperational(
      user.businessId!,
      branchId,
      user.sub,
      {
        sourceModule: 'SALES_COGS',
        sourceDocumentType: 'SALES_TAB',
        sourceDocumentId: tabId,
        sourceDocumentNumber: documentNumber,
        postingDate: new Date().toISOString().slice(0, 10),
        description: `Cost of sales: ${documentNumber}`,
        debitAccountNumber: '5200',
        creditAccountNumber: '1200',
        amount: Number(cost.amount),
      },
    );
  }

  async receipt(user: AuthUser, orderId: string) {
    await this.assertOrderAccess(user, orderId);
    const [receipt] = await this.db.query(
      `SELECT r.*,b.name business_name,b.legal_name,b.tin,b.vrn,b.phone business_phone,
              b.address business_address,br.name branch_name,br.phone branch_phone,
              st.tab_number,so.order_number,u.first_name||' '||u.last_name cashier_name
       FROM sales_orders so JOIN sales_tabs st ON st.id=so.sales_tab_id
       JOIN receipts r ON r.sales_tab_id=st.id JOIN businesses b ON b.id=r.business_id
       JOIN branches br ON br.id=r.branch_id LEFT JOIN users u ON u.id=r.issued_by
       WHERE so.id=$1 AND so.business_id=$2`,
      [orderId, user.businessId],
    );
    if (!receipt) throw new NotFoundException('Receipt is not available');
    const [lines, payments] = await Promise.all([
      this.db.query(
        `SELECT * FROM receipt_lines WHERE receipt_id=$1 ORDER BY id`,
        [receipt.id],
      ),
      this.db.query(
        `SELECT * FROM receipt_payments WHERE receipt_id=$1 ORDER BY id`,
        [receipt.id],
      ),
    ]);
    return {
      receiptNumber: receipt.receipt_number,
      business: {
        name: receipt.business_name,
        legalName: receipt.legal_name,
        tin: receipt.tin,
        vrn: receipt.vrn,
        phone: receipt.business_phone,
        address: receipt.business_address,
      },
      branch: { name: receipt.branch_name, phone: receipt.branch_phone },
      order: {
        id: orderId,
        orderNumber: receipt.order_number,
        tabNumber: receipt.tab_number,
      },
      lines,
      payments,
      subtotal: this.number(receipt.subtotal),
      discount: this.number(receipt.discount_amount),
      tax: this.number(receipt.tax_amount),
      total: this.number(receipt.total_amount),
      amountPaid: this.number(receipt.amount_paid),
      change: this.number(receipt.change_amount),
      cashier: { name: receipt.cashier_name },
      printedAt: new Date().toISOString(),
    };
  }
}
