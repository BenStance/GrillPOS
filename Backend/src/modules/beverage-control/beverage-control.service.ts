import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { InventoryPostingService } from '../inventory/inventory-posting.service.js';
import { AuditService } from '../audit/audit.service.js';
import type { AuthUser } from '../../common/interfaces/auth-user.interface.js';

@Injectable()
export class BeverageControlService {
  constructor(
    private db: DataSource,
    private inventory: InventoryPostingService,
    private audit: AuditService,
  ) {}
  configs(b: string) {
    return this.db.query(
      `SELECT c.*,p.sku,p.name product_name FROM beverage_product_configs c JOIN products p ON p.id=c.product_id WHERE c.business_id=$1 ORDER BY p.name`,
      [b],
    );
  }
  async config(b: string, id: string) {
    const [r] = await this.db.query(
      `SELECT c.*,p.sku,p.name product_name FROM beverage_product_configs c JOIN products p ON p.id=c.product_id WHERE c.business_id=$1 AND c.id=$2`,
      [b, id],
    );
    if (!r) throw new NotFoundException('Beverage configuration not found');
    return r;
  }
  async saveConfig(b: string, d: any, id?: string) {
    if (!d.productId || !d.volumeUnitId || Number(d.containerVolume) <= 0)
      throw new BadRequestException(
        'Product, volume unit and positive container volume are required',
      );
    const [p] = await this.db.query(
      `SELECT id,track_inventory FROM products WHERE business_id=$1 AND id=$2 AND deleted_at IS NULL`,
      [b, d.productId],
    );
    if (!p?.track_inventory)
      throw new BadRequestException('Product must be inventory tracked');
    if (
      d.measurementMethod === 'WEIGHT_BASED' &&
      (!(Number(d.fullContainerWeight) > Number(d.emptyContainerWeight)) ||
        Number(d.liquidDensityGPerMl) <= 0)
    )
      throw new BadRequestException(
        'Weight measurement requires full/empty weights and density',
      );
    if (id) {
      const [active] = await this.db.query(
        `SELECT 1 FROM open_beverage_containers o JOIN beverage_product_configs c ON c.business_id=o.business_id AND c.product_id=o.product_id WHERE o.business_id=$1 AND c.id=$2 AND o.status='OPEN' AND c.container_volume<>$3 LIMIT 1`,
        [b, id, d.containerVolume],
      );
      if (active && d.containerVolume)
        throw new ConflictException(
          'Container volume cannot change while bottles are open',
        );
      const [r] = await this.db.query(
        `UPDATE beverage_product_configs SET volume_unit_id=$3,container_volume=$4,container_type=$5::beverage_container_type,control_type=$6::beverage_control_type,measurement_method=$7::beverage_measurement_method,empty_container_weight=$8,full_container_weight=$9,liquid_density_g_per_ml=$10,default_open_location_id=$11,expiry_after_opening_hours=$12,allow_multiple_open_containers=$13,updated_at=now() WHERE business_id=$1 AND id=$2 RETURNING *`,
        [
          b,
          id,
          d.volumeUnitId,
          d.containerVolume,
          d.containerType ?? 'BOTTLE',
          d.controlType ?? 'POUR_CONTROLLED',
          d.measurementMethod ?? 'EXACT_VOLUME',
          d.emptyContainerWeight ?? null,
          d.fullContainerWeight ?? null,
          d.liquidDensityGPerMl ?? null,
          d.defaultOpenLocationId ?? null,
          d.expiryAfterOpeningHours ?? null,
          d.allowMultipleOpenContainers !== false,
        ],
      );
      if (!r[0])
        throw new NotFoundException('Beverage configuration not found');
      return r[0];
    }
    return this.db.query(
      `INSERT INTO beverage_product_configs(business_id,product_id,volume_unit_id,container_volume,container_type,control_type,measurement_method,empty_container_weight,full_container_weight,liquid_density_g_per_ml,default_open_location_id,expiry_after_opening_hours,allow_multiple_open_containers) VALUES($1,$2,$3,$4,$5::beverage_container_type,$6::beverage_control_type,$7::beverage_measurement_method,$8,$9,$10,$11,$12,$13) RETURNING *`,
      [
        b,
        d.productId,
        d.volumeUnitId,
        d.containerVolume,
        d.containerType ?? 'BOTTLE',
        d.controlType ?? 'POUR_CONTROLLED',
        d.measurementMethod ?? 'EXACT_VOLUME',
        d.emptyContainerWeight ?? null,
        d.fullContainerWeight ?? null,
        d.liquidDensityGPerMl ?? null,
        d.defaultOpenLocationId ?? null,
        d.expiryAfterOpeningHours ?? null,
        d.allowMultipleOpenContainers !== false,
      ],
    );
  }
  status(b: string, id: string, active: boolean) {
    return this.db
      .query(
        `UPDATE beverage_product_configs SET is_active=$3,updated_at=now() WHERE business_id=$1 AND id=$2 RETURNING *`,
        [b, id, active],
      )
      .then(([r]) => {
        if (!r[0])
          throw new NotFoundException('Beverage configuration not found');
        return r[0];
      });
  }
  pourSizes(b: string, p: string) {
    return this.db.query(
      `SELECT s.*,mi.display_name menu_item_name FROM beverage_pour_sizes s LEFT JOIN menu_items mi ON mi.id=s.menu_item_id WHERE s.business_id=$1 AND s.product_id=$2 ORDER BY s.name`,
      [b, p],
    );
  }
  private async validatePourMapping(
    m: EntityManager,
    b: string,
    menuItemId: string,
    existingId?: string,
  ) {
    const [item] = await m.query(
      `SELECT id FROM menu_items WHERE business_id=$1 AND id=$2 AND is_active FOR UPDATE`,
      [b, menuItemId],
    );
    if (!item) throw new BadRequestException('Invalid menu item');
    const [recipe] = await m.query(
      `SELECT id FROM recipes WHERE menu_item_id=$1 AND is_active`,
      [menuItemId],
    );
    if (recipe)
      throw new ConflictException(
        'A menu item with an active ingredient recipe cannot use a direct pour mapping',
      );
    const [existing] = await m.query(
      `SELECT id FROM beverage_pour_sizes WHERE business_id=$1 AND menu_item_id=$2 AND is_active AND ($3::uuid IS NULL OR id<>$3)`,
      [b, menuItemId, existingId ?? null],
    );
    if (existing)
      throw new ConflictException(
        'This menu item already has an active pour mapping',
      );
  }
  async createPour(b: string, p: string, d: any) {
    if (
      !d.code ||
      !d.name ||
      Number(d.volume) <= 0 ||
      Number(d.baseVolumeMl) <= 0
    )
      throw new BadRequestException('Valid pour size is required');
    return this.db.transaction(async (m) => {
      if (d.menuItemId) await this.validatePourMapping(m, b, d.menuItemId);
      const r = await m.query(
        `INSERT INTO beverage_pour_sizes(business_id,product_id,code,name,volume,volume_unit_id,base_volume_ml,menu_item_id,is_default) SELECT $1,$2,$3,$4,$5,$6,$7,$8,$9 FROM products p WHERE p.business_id=$1 AND p.id=$2 AND p.track_inventory=true RETURNING *`,
        [
          b,
          p,
          d.code,
          d.name,
          d.volume,
          d.volumeUnitId,
          d.baseVolumeMl,
          d.menuItemId ?? null,
          d.isDefault === true,
        ],
      );
      if (!r[0]) throw new BadRequestException('Product is invalid');
      return r[0];
    });
  }
  updatePour(b: string, p: string, id: string, d: any) {
    return this.db.transaction(async (m) => {
      if (d.menuItemId) await this.validatePourMapping(m, b, d.menuItemId, id);
      const [r] = await m.query(
        `UPDATE beverage_pour_sizes SET name=coalesce($4,name),volume=coalesce($5,volume),base_volume_ml=coalesce($6,base_volume_ml),is_default=coalesce($7,is_default),menu_item_id=CASE WHEN $8::boolean THEN $9::uuid ELSE menu_item_id END,volume_unit_id=coalesce($10,volume_unit_id),updated_at=now() WHERE business_id=$1 AND product_id=$2 AND id=$3 RETURNING *`,
        [
          b,
          p,
          id,
          d.name ?? null,
          d.volume ?? null,
          d.baseVolumeMl ?? null,
          d.isDefault ?? null,
          d.menuItemId !== undefined,
          d.menuItemId ?? null,
          d.volumeUnitId ?? null,
        ],
      );
      if (!r[0]) throw new NotFoundException('Pour size not found');
      return r[0];
    });
  }
  pourStatus(b: string, p: string, id: string, active: boolean) {
    return this.db.transaction(async (m) => {
      const [pour] = await m.query(
        `SELECT menu_item_id FROM beverage_pour_sizes WHERE business_id=$1 AND product_id=$2 AND id=$3`,
        [b, p, id],
      );
      if (!pour) throw new NotFoundException('Pour size not found');
      if (active && pour.menu_item_id)
        await this.validatePourMapping(m, b, pour.menu_item_id, id);
      const [r] = await m.query(
        `UPDATE beverage_pour_sizes SET is_active=$4,updated_at=now() WHERE business_id=$1 AND product_id=$2 AND id=$3 RETURNING *`,
        [b, p, id, active],
      );
      if (!r[0]) throw new NotFoundException('Pour size not found');
      return r[0];
    });
  }
  async open(b: string, branch: string, u: AuthUser, d: any) {
    return this.inventory.transaction(async (m) => {
      const [c] = await m.query(
        `SELECT c.*,p.base_unit_id,p.standard_cost FROM beverage_product_configs c JOIN products p ON p.id=c.product_id WHERE c.business_id=$1 AND c.product_id=$2 AND c.is_active=true FOR UPDATE OF c`,
        [b, d.productId],
      );
      if (!c || c.control_type !== 'POUR_CONTROLLED')
        throw new BadRequestException(
          'Pour-controlled configuration not found',
        );
      const location = d.stockLocationId ?? c.default_open_location_id;
      if (!location)
        throw new BadRequestException('Stock location is required');
      if (!c.allow_multiple_open_containers) {
        const [existing] = await m.query(
          `SELECT id FROM open_beverage_containers WHERE business_id=$1 AND branch_id=$2 AND stock_location_id=$3 AND product_id=$4 AND status='OPEN' LIMIT 1`,
          [b, branch, location, d.productId],
        );
        if (existing)
          throw new ConflictException(
            'Finish the existing open container before opening another',
          );
      }
      const [bal] = await m.query(
        `SELECT * FROM inventory_balances WHERE business_id=$1 AND branch_id=$2 AND stock_location_id=$3 AND product_id=$4 FOR UPDATE`,
        [b, branch, location, d.productId],
      );
      if (!bal || Number(bal.available_quantity) < 1)
        throw new ConflictException('Insufficient sealed beverage stock');
      const [container] = await m.query(
        `INSERT INTO open_beverage_containers(business_id,branch_id,stock_location_id,product_id,container_reference,opened_by,original_volume_ml,expected_remaining_volume_ml,last_measured_volume_ml,unit_cost_per_ml,original_cost,remaining_cost,batch_number) VALUES($1,$2,$3,$4,coalesce(nullif(trim($5),''),'BVG-'||upper(substr(gen_random_uuid()::text,1,8))),$6,$7,$7,$7,round($8::numeric/$7::numeric,6),$8,$8,$9) RETURNING *`,
        [
          b,
          branch,
          location,
          d.productId,
          d.containerReference,
          u.sub,
          c.container_volume,
          bal.average_unit_cost,
          d.batchNumber ?? null,
        ],
      );
      await this.inventory.post(m, {
        businessId: b,
        branchId: branch,
        stockLocationId: location,
        productId: d.productId,
        entryType: 'BEVERAGE_CONTAINER_OPENED',
        documentType: 'BEVERAGE_CONTAINER',
        documentId: container.id,
        documentLineId: container.id,
        documentNumber: container.container_reference,
        postingDate: new Date(),
        quantity: '-1',
        unitCost: bal.average_unit_cost,
        userId: u.sub,
        batchNumber: d.batchNumber,
      });
      await this.audit.record(
        {
          businessId: b,
          branchId: branch,
          userId: u.sub,
          action: 'BEVERAGE_CONTAINER_OPENED',
          module: 'BEVERAGE_CONTROL',
          entityType: 'open_beverage_container',
          entityId: container.id,
          eventCategory: 'TRANSACTION',
        },
        m,
      );
      return container;
    });
  }
  async listOpen(b: string, branch: string | null) {
    return this.db.query(
      `SELECT o.*,p.sku,p.name product_name,l.name location_name,c.measurement_method config_method,c.expiry_after_opening_hours,
       latest.measured_at,latest.actual_volume_ml measured_volume_ml,latest.expected_volume_ml measured_expected_ml,latest.variance_volume_ml,latest.estimated_variance_cost
       FROM open_beverage_containers o JOIN products p ON p.id=o.product_id JOIN stock_locations l ON l.id=o.stock_location_id
       LEFT JOIN beverage_product_configs c ON c.business_id=o.business_id AND c.product_id=o.product_id
       LEFT JOIN LATERAL (SELECT * FROM beverage_container_measurements m WHERE m.open_container_id=o.id ORDER BY m.measured_at DESC LIMIT 1) latest ON true
       WHERE o.business_id=$1 AND($2::uuid IS NULL OR o.branch_id=$2) ORDER BY o.opened_at DESC`,
      [b, branch],
    );
  }
  stock(b: string, branch: string) {
    return this.db.query(
      `SELECT c.product_id,p.name product_name,l.id stock_location_id,l.name location_name,c.container_volume,c.control_type,
       coalesce(ib.available_quantity,0) sealed_available,coalesce(o.open_count,0) open_count,coalesce(o.expected_ml,0) expected_ml,
       coalesce((SELECT sum(r.volume_ml) FROM beverage_volume_reservations r WHERE r.product_id=c.product_id AND r.stock_location_id=l.id AND r.status='ACTIVE'),0) reserved_ml
       FROM beverage_product_configs c JOIN products p ON p.id=c.product_id
       JOIN stock_locations l ON l.business_id=c.business_id AND l.branch_id=$2 AND l.status='ACTIVE' AND l.deleted_at IS NULL
       LEFT JOIN inventory_balances ib ON ib.business_id=c.business_id AND ib.branch_id=$2 AND ib.stock_location_id=l.id AND ib.product_id=c.product_id
       LEFT JOIN LATERAL (SELECT count(*)::int open_count,sum(expected_remaining_volume_ml) expected_ml FROM open_beverage_containers ob WHERE ob.business_id=c.business_id AND ob.branch_id=$2 AND ob.product_id=c.product_id AND ob.stock_location_id=l.id AND ob.status='OPEN') o ON true
       WHERE c.business_id=$1 AND c.is_active AND (ib.id IS NOT NULL OR o.open_count>0 OR l.id=c.default_open_location_id) ORDER BY p.name,l.name`,
      [b, branch],
    );
  }
  measurements(b: string, branch: string) {
    return this.db.query(
      `SELECT m.*,p.name product_name,o.container_reference,l.name location_name FROM beverage_container_measurements m JOIN open_beverage_containers o ON o.id=m.open_container_id JOIN products p ON p.id=o.product_id JOIN stock_locations l ON l.id=o.stock_location_id WHERE m.business_id=$1 AND m.branch_id=$2 ORDER BY m.measured_at DESC LIMIT 200`,
      [b, branch],
    );
  }
  async getOpen(b: string, id: string) {
    const [r] = await this.db.query(
      `SELECT * FROM open_beverage_containers WHERE business_id=$1 AND id=$2`,
      [b, id],
    );
    if (!r) throw new NotFoundException('Open beverage container not found');
    return r;
  }
  async measure(b: string, branch: string, u: AuthUser, id: string, d: any) {
    return this.db.transaction(async (m) => {
      const [o] = await m.query(
        `SELECT o.*,c.measurement_method config_method,c.empty_container_weight,c.liquid_density_g_per_ml FROM open_beverage_containers o JOIN beverage_product_configs c ON c.product_id=o.product_id AND c.business_id=o.business_id WHERE o.business_id=$1 AND o.branch_id=$2 AND o.id=$3 AND o.status='OPEN' FOR UPDATE`,
        [b, branch, id],
      );
      if (!o) throw new NotFoundException('Open container not found');
      let volume: string;
      if (d.measurementMethod === 'PERCENTAGE_ESTIMATE') {
        if (!(
          Number(d.measuredPercentage) >= 0 &&
          Number(d.measuredPercentage) <= 100
        ))
          throw new BadRequestException('Percentage must be 0-100');
        volume = `(${o.original_volume_ml}::numeric*${Number(d.measuredPercentage)}::numeric/100)`;
      } else if (d.measurementMethod === 'WEIGHT_BASED') {
        if (
          o.liquid_density_g_per_ml === null ||
          d.measuredWeight === undefined
        )
          throw new BadRequestException(
            'Density and measured weight are required',
          );
        volume = `((${Number(d.measuredWeight)}::numeric-${o.empty_container_weight}::numeric)/${o.liquid_density_g_per_ml}::numeric)`;
      } else {
        if (
          d.measurementMethod !== 'EXACT_VOLUME' ||
          d.actualVolumeMl == null ||
          !Number.isFinite(Number(d.actualVolumeMl)) ||
          Number(d.actualVolumeMl) < 0 ||
          Number(d.actualVolumeMl) > Number(o.original_volume_ml)
        )
          throw new BadRequestException(
            'Enter a valid measured volume within the container capacity',
          );
        volume = `${Number(d.actualVolumeMl)}::numeric`;
      }
      const [r] = await m.query(
        `INSERT INTO beverage_container_measurements(business_id,branch_id,open_container_id,measurement_method,expected_volume_ml,measured_percentage,measured_weight,actual_volume_ml,variance_volume_ml,estimated_variance_cost,measured_by,notes) VALUES($1,$2,$3,$4::beverage_measurement_method,$5,$6,$7,${volume},${volume}-$5,round((${volume}-$5)*$10::numeric,2),$8,$9) RETURNING *`,
        [
          b,
          branch,
          id,
          d.measurementMethod,
          o.expected_remaining_volume_ml,
          d.measuredPercentage ?? null,
          d.measuredWeight ?? null,
          u.sub,
          d.notes ?? null,
          o.unit_cost_per_ml,
        ],
      );
      if (
        Number(r.actual_volume_ml) < 0 ||
        Number(r.actual_volume_ml) > Number(o.original_volume_ml)
      )
        throw new BadRequestException('Measured volume is outside valid range');
      await m.query(
        `UPDATE open_beverage_containers SET last_measured_volume_ml=$2,updated_at=now(),version=version+1 WHERE id=$1`,
        [id, r.actual_volume_ml],
      );
      await this.audit.record(
        {
          businessId: b,
          branchId: branch,
          userId: u.sub,
          action: 'BEVERAGE_CONTAINER_MEASURED',
          module: 'BEVERAGE_CONTROL',
          entityType: 'open_beverage_container',
          entityId: id,
          eventCategory: 'TRANSACTION',
          newValues: { actualVolumeMl: r.actual_volume_ml },
        },
        m,
      );
      return r;
    });
  }
  async consume(b: string, branch: string, u: AuthUser, d: any) {
    if (!Number.isFinite(Number(d.volumeMl)) || Number(d.volumeMl) <= 0)
      throw new BadRequestException('Positive volume is required');
    return this.inventory.transaction(async (m) => {
      await m.query(
        `SELECT id FROM beverage_product_configs WHERE business_id=$1 AND product_id=$2 FOR UPDATE`,
        [b, d.productId],
      );
      const [available] = await m.query(
        `SELECT coalesce((SELECT sum(expected_remaining_volume_ml) FROM open_beverage_containers WHERE business_id=$1 AND branch_id=$2 AND product_id=$3 AND stock_location_id=$4 AND status='OPEN'),0)-coalesce((SELECT sum(volume_ml) FROM beverage_volume_reservations WHERE product_id=$3 AND stock_location_id=$4 AND status='ACTIVE'),0) volume`,
        [b, branch, d.productId, d.stockLocationId],
      );
      if (Number(available.volume) < Number(d.volumeMl))
        throw new ConflictException('Insufficient unreserved open volume');
      let remaining = Number(d.volumeMl);
      const bottles = await m.query(
        `SELECT * FROM open_beverage_containers WHERE business_id=$1 AND branch_id=$2 AND product_id=$3 AND stock_location_id=$4 AND status='OPEN' AND ($5::uuid IS NULL OR id=$5) ORDER BY opened_at FOR UPDATE`,
        [b, branch, d.productId, d.stockLocationId, d.containerId ?? null],
      );
      if (!bottles.length)
        throw new ConflictException('No open bottle available');
      const result = [];
      for (const o of bottles) {
        if (remaining <= 0) break;
        const take = Math.min(
          remaining,
          Number(o.expected_remaining_volume_ml),
        );
        if (take <= 0) continue;
        const cost = (take * Number(o.unit_cost_per_ml)).toFixed(2);
        const next = Number(o.expected_remaining_volume_ml) - take;
        await m.query(
          `UPDATE open_beverage_containers SET expected_remaining_volume_ml=$2,remaining_cost=round($2::numeric*unit_cost_per_ml,2),status=CASE WHEN $2::numeric<=0.000001 THEN 'EMPTY'::open_container_status ELSE status END,closed_at=CASE WHEN $2::numeric<=0.000001 THEN now() ELSE closed_at END,closed_by=CASE WHEN $2::numeric<=0.000001 THEN $3 ELSE closed_by END,updated_at=now(),version=version+1 WHERE id=$1`,
          [o.id, Math.max(0, next), u.sub],
        );
        const [e] = await m.query(
          `INSERT INTO beverage_consumption_entries(business_id,branch_id,stock_location_id,open_container_id,product_id,consumption_type,source_type,source_id,source_line_id,expected_volume_ml,actual_volume_ml,cost_amount,created_by) VALUES($1,$2,$3,$4,$5,$6::beverage_consumption_type,$7,$8,$9,$10,$10,$11,$12) RETURNING *`,
          [
            b,
            branch,
            d.stockLocationId,
            o.id,
            d.productId,
            d.consumptionType ?? 'SALE',
            d.sourceType ?? null,
            d.sourceId ?? null,
            d.sourceLineId ?? null,
            take,
            cost,
            u.sub,
          ],
        );
        result.push(e);
        remaining -= take;
      }
      if (remaining > 0.000001)
        throw new ConflictException('Insufficient open beverage volume');
      if (d.sourceType === 'MANUAL_BAR_USAGE')
        await this.audit.record(
          {
            businessId: b,
            branchId: branch,
            userId: u.sub,
            action: 'BEVERAGE_MANUAL_CONSUMPTION',
            module: 'BEVERAGE_CONTROL',
            entityType: 'open_beverage_container',
            entityId: d.containerId,
            reason: d.reason,
            newValues: {
              volumeMl: d.volumeMl,
              consumptionType: d.consumptionType,
            },
          },
          m,
        );
      return result;
    });
  }
  async recordUsage(
    b: string,
    branch: string,
    u: AuthUser,
    id: string,
    d: any,
  ) {
    if (
      !['SPILLAGE', 'TASTING', 'COMPLIMENTARY'].includes(d.consumptionType) ||
      !d.reason?.trim()
    )
      throw new BadRequestException(
        'Choose a non-sale usage type and enter a reason',
      );
    const [container] = await this.db.query(
      `SELECT product_id,stock_location_id FROM open_beverage_containers WHERE id=$1 AND business_id=$2 AND branch_id=$3 AND status='OPEN'`,
      [id, b, branch],
    );
    if (!container) throw new NotFoundException('Open container not found');
    return this.consume(b, branch, u, {
      containerId: id,
      productId: container.product_id,
      stockLocationId: container.stock_location_id,
      volumeMl: d.volumeMl,
      consumptionType: d.consumptionType,
      sourceType: 'MANUAL_BAR_USAGE',
      reason: d.reason,
    });
  }
  async close(b: string, branch: string, u: AuthUser, id: string, d: any) {
    if (!d.reason?.trim())
      throw new BadRequestException('Close reason is required');
    const status = d.status ?? 'CLOSED';
    if (!['EMPTY', 'CLOSED', 'DISCARDED'].includes(status))
      throw new BadRequestException('Invalid closing status');
    return this.db.transaction(async (m) => {
      const [scope] = await m.query(
        `SELECT product_id FROM open_beverage_containers WHERE business_id=$1 AND branch_id=$2 AND id=$3`,
        [b, branch, id],
      );
      if (scope)
        await m.query(
          `SELECT id FROM beverage_product_configs WHERE business_id=$1 AND product_id=$2 FOR UPDATE`,
          [b, scope.product_id],
        );
      const [container] = await m.query(
        `SELECT * FROM open_beverage_containers WHERE business_id=$1 AND branch_id=$2 AND id=$3 AND status='OPEN' FOR UPDATE`,
        [b, branch, id],
      );
      if (!container)
        throw new ConflictException('Only open containers can be closed');
      const remaining = Number(container.expected_remaining_volume_ml);
      const [available] = await m.query(
        `SELECT coalesce((SELECT sum(expected_remaining_volume_ml) FROM open_beverage_containers WHERE business_id=$1 AND branch_id=$2 AND product_id=$3 AND stock_location_id=$4 AND status='OPEN'),0)-coalesce((SELECT sum(volume_ml) FROM beverage_volume_reservations WHERE product_id=$3 AND stock_location_id=$4 AND status='ACTIVE'),0) volume`,
        [b, branch, container.product_id, container.stock_location_id],
      );
      if (remaining > Number(available.volume))
        throw new ConflictException(
          'This volume is reserved for active orders',
        );
      if (remaining > 0 && status !== 'DISCARDED')
        throw new ConflictException(
          'Expected volume remains. Record non-sale usage or discard the remaining contents before closing.',
        );
      if (remaining > 0)
        await m.query(
          `INSERT INTO beverage_consumption_entries(business_id,branch_id,stock_location_id,open_container_id,product_id,consumption_type,source_type,expected_volume_ml,actual_volume_ml,cost_amount,created_by) VALUES($1,$2,$3,$4,$5,'SPILLAGE','CONTAINER_DISCARD',$6,$6,$7,$8)`,
          [
            b,
            branch,
            container.stock_location_id,
            id,
            container.product_id,
            remaining,
            container.remaining_cost,
            u.sub,
          ],
        );
      const [[row]] = await m.query(
        `UPDATE open_beverage_containers SET status=$2::open_container_status,expected_remaining_volume_ml=0,remaining_cost=0,closed_at=now(),closed_by=$3,close_reason=$4,updated_at=now(),version=version+1 WHERE id=$1 RETURNING *`,
        [id, status, u.sub, d.reason],
      );
      await this.audit.record(
        {
          businessId: b,
          branchId: branch,
          userId: u.sub,
          action: 'BEVERAGE_CONTAINER_CLOSED',
          module: 'BEVERAGE_CONTROL',
          entityType: 'open_beverage_container',
          entityId: id,
          eventCategory: 'TRANSACTION',
          reason: d.reason,
        },
        m,
      );
      return row;
    });
  }
  consumption(b: string, branch: string | null) {
    return this.db.query(
      `SELECT e.*,p.name product_name,o.container_reference,l.name location_name FROM beverage_consumption_entries e JOIN products p ON p.id=e.product_id JOIN open_beverage_containers o ON o.id=e.open_container_id JOIN stock_locations l ON l.id=e.stock_location_id WHERE e.business_id=$1 AND($2::uuid IS NULL OR e.branch_id=$2) ORDER BY e.consumed_at DESC LIMIT 200`,
      [b, branch],
    );
  }
  expected(b: string, branch: string, p: string, location: string) {
    return this.db.query(
      `SELECT product_id,stock_location_id,round(sum(expected_remaining_volume_ml),6) expected_volume_ml,round(sum(remaining_cost),2) expected_value FROM open_beverage_containers WHERE business_id=$1 AND branch_id=$2 AND product_id=$3 AND stock_location_id=$4 AND status='OPEN' GROUP BY product_id,stock_location_id`,
      [b, branch, p, location],
    );
  }
}
