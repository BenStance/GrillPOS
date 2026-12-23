import {
  ConflictException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import type {
  BranchesDto,
  CategoryDto,
  IngredientDto,
  IngredientsDto,
  MenuDto,
  MenuItemDto,
  RecipeDto,
  StationDto,
} from './menu.dto.js';
import { AuditService } from '../audit/audit.service.js';
import { NumberSequencesService } from '../number-sequences/number-sequences.service.js';
@Injectable()
export class MenusService {
  constructor(
    private db: DataSource,
    private audit: AuditService,
    private numbers: NumberSequencesService,
  ) {}
  menus(b: string) {
    return this.db.query(
      `SELECT m.id,m.business_id AS "businessId",m.code,m.name,m.description,
              m.is_default AS "isDefault",m.is_active AS "isActive",
              m.starts_at AS "startsAt",m.ends_at AS "endsAt",
              m.created_at AS "createdAt",m.updated_at AS "updatedAt",
              count(DISTINCT mi.id)::int AS "itemCount",
              coalesce(jsonb_agg(DISTINCT jsonb_build_object('id',br.id,'code',br.code,'name',br.name))
                FILTER (WHERE br.id IS NOT NULL),'[]'::jsonb) AS branches
         FROM menus m
         LEFT JOIN menu_items mi ON mi.menu_id=m.id
         LEFT JOIN menu_branches mb ON mb.menu_id=m.id AND mb.is_active
         LEFT JOIN branches br ON br.id=mb.branch_id
        WHERE m.business_id=$1 AND m.deleted_at IS NULL
        GROUP BY m.id ORDER BY m.is_default DESC,m.created_at DESC`,
      [b],
    );
  }
  async menu(b: string, id: string) {
    const rows = await this.db.query(
      `SELECT m.id,m.business_id AS "businessId",m.code,m.name,m.description,
              m.is_default AS "isDefault",m.is_active AS "isActive",
              m.starts_at AS "startsAt",m.ends_at AS "endsAt",
              m.created_at AS "createdAt",m.updated_at AS "updatedAt",
              count(DISTINCT mi.id)::int AS "itemCount",
              coalesce(jsonb_agg(DISTINCT jsonb_build_object('id',br.id,'code',br.code,'name',br.name))
                FILTER (WHERE br.id IS NOT NULL),'[]'::jsonb) AS branches
         FROM menus m
         LEFT JOIN menu_items mi ON mi.menu_id=m.id
         LEFT JOIN menu_branches mb ON mb.menu_id=m.id AND mb.is_active
         LEFT JOIN branches br ON br.id=mb.branch_id
        WHERE m.id=$1 AND m.business_id=$2 AND m.deleted_at IS NULL
        GROUP BY m.id`,
      [id, b],
    );
    if (!rows[0]) throw new NotFoundException('Menu not found');
    return rows[0];
  }
  stations(b: string) {
    return this.db.query(
      `SELECT s.id,s.business_id AS "businessId",s.branch_id AS "branchId",s.code,s.name,
              s.station_type AS "stationType",s.stock_location_id AS "stockLocationId",
              s.display_order AS "displayOrder",s.is_active AS "isActive",
              s.created_at AS "createdAt",s.updated_at AS "updatedAt",
              br.name AS "branchName",sl.name AS "stockLocationName"
         FROM preparation_stations s JOIN branches br ON br.id=s.branch_id
         LEFT JOIN stock_locations sl ON sl.id=s.stock_location_id
        WHERE s.business_id=$1 ORDER BY br.name,s.display_order,s.name`,
      [b],
    );
  }
  async station(b: string, id: string) {
    const rows = await this.db.query(
      `SELECT s.id,s.business_id AS "businessId",s.branch_id AS "branchId",s.code,s.name,
              s.station_type AS "stationType",s.stock_location_id AS "stockLocationId",
              s.display_order AS "displayOrder",s.is_active AS "isActive",
              s.created_at AS "createdAt",s.updated_at AS "updatedAt",
              br.name AS "branchName",sl.name AS "stockLocationName"
         FROM preparation_stations s JOIN branches br ON br.id=s.branch_id
         LEFT JOIN stock_locations sl ON sl.id=s.stock_location_id
        WHERE s.id=$1 AND s.business_id=$2`,
      [id, b],
    );
    if (!rows[0]) throw new NotFoundException('Preparation station not found');
    return rows[0];
  }
  categories(b: string, menuId: string) {
    return this.db.query(
      `SELECT id,business_id AS "businessId",menu_id AS "menuId",code,name,
              display_order AS "displayOrder",is_active AS "isActive",
              created_at AS "createdAt",updated_at AS "updatedAt"
         FROM menu_categories WHERE business_id=$1 AND menu_id=$2
        ORDER BY display_order,created_at`,
      [b, menuId],
    );
  }
  items(b: string, menuId: string) {
    return this.db.query(
      `SELECT mi.id,mi.business_id AS "businessId",mi.menu_id AS "menuId",
              mi.menu_category_id AS "menuCategoryId",mi.product_id AS "productId",
              mi.preparation_station_id AS "preparationStationId",mi.display_name AS "displayName",
              mi.description,mi.display_order AS "displayOrder",mi.is_available AS "isAvailable",
              mi.is_active AS "isActive",mi.created_at AS "createdAt",mi.updated_at AS "updatedAt",
              c.name AS "categoryName",p.name AS "productName",p.sku AS "productSku",
              s.name AS "preparationStationName"
         FROM menu_items mi JOIN menu_categories c ON c.id=mi.menu_category_id
         JOIN products p ON p.id=mi.product_id
         LEFT JOIN preparation_stations s ON s.id=mi.preparation_station_id
        WHERE mi.business_id=$1 AND mi.menu_id=$2
        ORDER BY mi.display_order,mi.created_at`,
      [b, menuId],
    );
  }
  async itemDetails(b: string, id: string) {
    const rows = await this.db.query(
      `SELECT mi.id,mi.business_id AS "businessId",mi.menu_id AS "menuId",
              mi.menu_category_id AS "menuCategoryId",mi.product_id AS "productId",
              mi.preparation_station_id AS "preparationStationId",mi.display_name AS "displayName",
              mi.description,mi.display_order AS "displayOrder",mi.is_available AS "isAvailable",
              mi.is_active AS "isActive",mi.created_at AS "createdAt",mi.updated_at AS "updatedAt",
              c.name AS "categoryName",p.name AS "productName",p.sku AS "productSku",
              s.name AS "preparationStationName"
         FROM menu_items mi JOIN menu_categories c ON c.id=mi.menu_category_id
         JOIN products p ON p.id=mi.product_id
         LEFT JOIN preparation_stations s ON s.id=mi.preparation_station_id
        WHERE mi.id=$1 AND mi.business_id=$2`,
      [id, b],
    );
    if (!rows[0]) throw new NotFoundException('Menu item not found');
    return rows[0];
  }
  recipes(b: string, menuItemId: string) {
    return this.db.query(
      `SELECT r.id,r.business_id AS "businessId",r.menu_item_id AS "menuItemId",r.code,r.name,r.version,
              r.output_quantity AS "outputQuantity",r.notes,r.is_active AS "isActive",
              r.effective_from AS "effectiveFrom",r.effective_to AS "effectiveTo",
              r.created_at AS "createdAt",r.updated_at AS "updatedAt",mi.display_name AS "menuItemName",
              mi.menu_id AS "menuId",
              count(ri.id)::int AS "ingredientCount"
         FROM recipes r JOIN menu_items mi ON mi.id=r.menu_item_id
         LEFT JOIN recipe_ingredients ri ON ri.recipe_id=r.id
        WHERE r.business_id=$1 AND r.menu_item_id=$2 GROUP BY r.id,mi.display_name,mi.menu_id
        ORDER BY r.is_active DESC,r.version DESC,r.created_at DESC`,
      [b, menuItemId],
    );
  }
  async recipeDetails(b: string, id: string) {
    const rows = await this.db.query(
      `SELECT r.id,r.business_id AS "businessId",r.menu_item_id AS "menuItemId",r.code,r.name,r.version,
              r.output_quantity AS "outputQuantity",r.notes,r.is_active AS "isActive",
              r.effective_from AS "effectiveFrom",r.effective_to AS "effectiveTo",
              r.created_at AS "createdAt",r.updated_at AS "updatedAt",mi.display_name AS "menuItemName",
              mi.menu_id AS "menuId",
              coalesce(jsonb_agg(jsonb_build_object('id',ri.id,'productId',ri.product_id,
                'unitId',ri.unit_id,'quantity',ri.quantity,'baseQuantity',ri.base_quantity,
                'wastagePercentage',ri.wastage_percentage,'stockLocationType',ri.stock_location_type,
                'productName',p.name,'unitName',u.name,'unitSymbol',u.symbol))
                FILTER (WHERE ri.id IS NOT NULL),'[]'::jsonb) AS ingredients
         FROM recipes r JOIN menu_items mi ON mi.id=r.menu_item_id
         LEFT JOIN recipe_ingredients ri ON ri.recipe_id=r.id
         LEFT JOIN products p ON p.id=ri.product_id LEFT JOIN units_of_measure u ON u.id=ri.unit_id
        WHERE r.id=$1 AND r.business_id=$2 GROUP BY r.id,mi.display_name,mi.menu_id`,
      [id, b],
    );
    if (!rows[0]) throw new NotFoundException('Recipe not found');
    return rows[0];
  }
  async one(table: string, b: string, id: string) {
    const [r] = await this.db.query(
      `SELECT * FROM ${table} WHERE id=$1 AND business_id=$2`,
      [id, b],
    );
    if (!r) throw new NotFoundException('Record not found');
    return r;
  }
  list(table: string, b: string, parent?: [string, string]) {
    return this.db.query(
      `SELECT * FROM ${table} WHERE business_id=$1${parent ? ` AND ${parent[0]}=$2` : ''} ORDER BY ${table === 'menu_categories' || table === 'menu_items' ? 'display_order, created_at' : 'created_at DESC'}`,
      parent ? [b, parent[1]] : [b],
    );
  }
  async stationScope(m: EntityManager, b: string, d: StationDto) {
    const [br] = await m.query(
      `SELECT id FROM branches WHERE id=$1 AND business_id=$2 AND status='ACTIVE'`,
      [d.branchId, b],
    );
    if (!br) throw new UnprocessableEntityException('Active Branch not found');
    if (d.stockLocationId) {
      const [l] = await m.query(
        `SELECT id FROM stock_locations WHERE id=$1 AND business_id=$2 AND branch_id=$3 AND status='ACTIVE'`,
        [d.stockLocationId, b, d.branchId],
      );
      if (!l)
        throw new UnprocessableEntityException(
          'Stock Location must belong to the Branch',
        );
    }
  }
  async createStation(b: string, d: StationDto) {
    return this.db.transaction(async (m) => {
      await this.stationScope(m, b, d);
      const code = await this.numbers.nextIfConfigured(m, b, d.branchId, 'PREPARATION_STATION') ?? d.code;
      if (!code) throw new UnprocessableEntityException('Station code is required when no number series is configured');
      const [r] = await m.query(
        `INSERT INTO preparation_stations(business_id,branch_id,code,name,station_type,stock_location_id,display_order) VALUES($1,$2,upper($3),$4,$5,$6,$7) RETURNING *`,
        [
          b,
          d.branchId,
          code,
          d.name,
          d.stationType,
          d.stockLocationId,
          d.displayOrder ?? 0,
        ],
      );
      return r;
    });
  }
  async updateStation(b: string, id: string, d: StationDto) {
    const old = await this.one('preparation_stations', b, id);
    return this.db.transaction(async (m) => {
      await this.stationScope(m, b, d);
      const [r] = await m.query(
        `UPDATE preparation_stations SET branch_id=$3,code=upper($4),name=$5,station_type=$6,stock_location_id=$7,display_order=$8,updated_at=now() WHERE id=$1 AND business_id=$2 RETURNING *`,
        [
          id,
          b,
          d.branchId,
          d.code ?? old.code,
          d.name,
          d.stationType,
          d.stockLocationId,
          d.displayOrder ?? 0,
        ],
      );
      return r;
    });
  }
  async toggle(
    table: string,
    b: string,
    id: string,
    column: string,
    value: boolean,
    userId?: string,
  ) {
    await this.one(table, b, id);
    const [r] = await this.db.query(
      `UPDATE ${table} SET ${column}=$3,updated_at=now() WHERE id=$1 AND business_id=$2 RETURNING *`,
      [id, b, value],
    );
    await this.audit.record({
      businessId: b,
      userId: userId ?? null,
      action: `${table}_${column}_changed`,
      module: 'MENUS',
      entityType: table,
      entityId: id,
      eventCategory: 'CONFIGURATION',
      newValues: { [column]: value },
    });
    return r;
  }
  async stationStatus(b: string, id: string, value: boolean, userId?: string) {
    await this.one('preparation_stations', b, id);
    if (!value) {
      const [usage] = await this.db.query(
        `SELECT count(*)::int AS count FROM menu_items WHERE business_id=$1 AND preparation_station_id=$2 AND is_active`,
        [b, id],
      );
      if (usage.count > 0)
        throw new ConflictException(
          'Reassign or deactivate active menu items before disabling this station',
        );
    }
    return this.toggle(
      'preparation_stations',
      b,
      id,
      'is_active',
      value,
      userId,
    );
  }
  async createMenu(b: string, d: MenuDto) {
    if (d.startsAt && d.endsAt && new Date(d.startsAt) >= new Date(d.endsAt))
      throw new UnprocessableEntityException('startsAt must precede endsAt');
    return this.db.transaction(async (m) => {
      const code = await this.numbers.nextIfConfigured(m, b, null, 'MENU') ?? d.code;
      if (!code) throw new UnprocessableEntityException('Menu code is required when no number series is configured');
      if (d.isDefault)
        await m.query(
          `UPDATE menus SET is_default=false,updated_at=now() WHERE business_id=$1`,
          [b],
        );
      const [r] = await m.query(
        `INSERT INTO menus(business_id,code,name,description,is_default,starts_at,ends_at) VALUES($1,upper($2),$3,$4,$5,$6,$7) RETURNING *`,
        [
          b,
          code,
          d.name,
          d.description,
          d.isDefault ?? false,
          d.startsAt,
          d.endsAt,
        ],
      );
      return r;
    });
  }
  async updateMenu(b: string, id: string, d: MenuDto) {
    const old = await this.one('menus', b, id);
    return this.db.transaction(async (m) => {
      if (d.isDefault)
        await m.query(
          `UPDATE menus SET is_default=false,updated_at=now() WHERE business_id=$1`,
          [b],
        );
      const [r] = await m.query(
        `UPDATE menus SET code=upper($3),name=$4,description=$5,is_default=$6,starts_at=$7,ends_at=$8,updated_at=now() WHERE id=$1 AND business_id=$2 RETURNING *`,
        [
          id,
          b,
          d.code ?? old.code,
          d.name,
          d.description,
          d.isDefault ?? false,
          d.startsAt,
          d.endsAt,
        ],
      );
      return r;
    });
  }
  async defaultMenu(b: string, id: string, userId: string) {
    return this.db.transaction(async (m) => {
      const [r] = await m.query(
        `SELECT id FROM menus WHERE id=$1 AND business_id=$2 AND is_active AND deleted_at IS NULL FOR UPDATE`,
        [id, b],
      );
      if (!r) throw new NotFoundException('Active Menu not found');
      await m.query(`UPDATE menus SET is_default=false WHERE business_id=$1`, [
        b,
      ]);
      const menu = (
        await m.query(
          `UPDATE menus SET is_default=true,updated_at=now() WHERE id=$1 RETURNING *`,
          [id],
        )
      )[0];
      await this.audit.record(
        {
          businessId: b,
          userId,
          action: 'MENU_DEFAULT_CHANGED',
          module: 'MENUS',
          entityType: 'Menu',
          entityId: id,
          eventCategory: 'CONFIGURATION',
          newValues: { isDefault: true },
        },
        m,
      );
      return menu;
    });
  }
  async branches(b: string, id: string, d: BranchesDto, userId: string) {
    await this.one('menus', b, id);
    return this.db.transaction(async (m) => {
      const rows = await m.query(
        `SELECT id FROM branches WHERE business_id=$1 AND id=ANY($2::uuid[]) AND status='ACTIVE'`,
        [b, d.branchIds],
      );
      if (rows.length !== new Set(d.branchIds).size)
        throw new UnprocessableEntityException(
          'One or more Branches are invalid',
        );
      await m.query(`DELETE FROM menu_branches WHERE menu_id=$1`, [id]);
      for (const branchId of d.branchIds)
        await m.query(
          `INSERT INTO menu_branches(business_id,menu_id,branch_id) VALUES($1,$2,$3)`,
          [b, id, branchId],
        );
      await this.audit.record(
        {
          businessId: b,
          userId,
          action: 'MENU_BRANCHES_ASSIGNED',
          module: 'MENUS',
          entityType: 'Menu',
          entityId: id,
          eventCategory: 'CONFIGURATION',
          newValues: { branchIds: d.branchIds },
        },
        m,
      );
      return m.query(`SELECT * FROM menu_branches WHERE menu_id=$1`, [id]);
    });
  }
  async category(b: string, menu: string, d: CategoryDto) {
    await this.one('menus', b, menu);
    return this.db.transaction(async (m) => {
      const code = await this.numbers.nextIfConfigured(m, b, null, 'MENU_CATEGORY') ?? d.code;
      if (!code) throw new UnprocessableEntityException('Menu category code is required when no number series is configured');
      const [r] = await m.query(
      `INSERT INTO menu_categories(business_id,menu_id,code,name,display_order) VALUES($1,$2,upper($3),$4,$5) RETURNING *`,
      [b, menu, code, d.name, d.displayOrder ?? 0],
    );
    return r;
    });
  }
  async item(b: string, menu: string, d: MenuItemDto) {
    const [scope] = await this.db.query(
      `SELECT p.id FROM products p JOIN menu_categories c ON c.id=$3 AND c.business_id=$1 AND c.menu_id=$2 WHERE p.id=$4 AND p.business_id=$1 AND p.is_active AND p.deleted_at IS NULL`,
      [b, menu, d.menuCategoryId, d.productId],
    );
    if (!scope)
      throw new UnprocessableEntityException(
        'Product or Menu Category is invalid',
      );
    if (d.preparationStationId) {
      const [s] = await this.db.query(
        `SELECT s.id FROM preparation_stations s JOIN menu_branches mb ON mb.branch_id=s.branch_id AND mb.menu_id=$2 AND mb.is_active WHERE s.id=$3 AND s.business_id=$1 AND s.is_active`,
        [b, menu, d.preparationStationId],
      );
      if (!s)
        throw new UnprocessableEntityException(
          'Preparation Station is not assigned to a Menu Branch',
        );
    }
    const [r] = await this.db.query(
      `INSERT INTO menu_items(business_id,menu_id,menu_category_id,product_id,preparation_station_id,display_name,description,display_order) VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      [
        b,
        menu,
        d.menuCategoryId,
        d.productId,
        d.preparationStationId,
        d.displayName,
        d.description,
        d.displayOrder ?? 0,
      ],
    );
    return r;
  }
  async recipe(b: string, item: string, u: string, d: RecipeDto) {
    await this.one('menu_items', b, item);
    return this.db.transaction(async (m) => {
      const code = await this.numbers.nextIfConfigured(m, b, null, 'RECIPE') ?? d.code;
      if (!code) throw new UnprocessableEntityException('Recipe code is required when no number series is configured');
      const [r] = await m.query(
      `INSERT INTO recipes(business_id,menu_item_id,code,name,version,output_quantity,notes,created_by) VALUES($1,$2,upper($3),$4,$5,$6,$7,$8) RETURNING *`,
      [
        b,
        item,
        code,
        d.name,
        d.version ?? 1,
        d.outputQuantity ?? 1,
        d.notes,
        u,
      ],
    );
    return r;
    });
  }
  async ingredientFactor(
    m: EntityManager,
    b: string,
    recipe: any,
    d: IngredientDto,
  ) {
    const [r] = await m.query(
      `SELECT p.id,p.base_unit_id,p.track_inventory,mi.product_id AS output_product,c.conversion_factor FROM products p JOIN menu_items mi ON mi.id=$2 LEFT JOIN product_unit_conversions c ON c.product_id=p.id AND c.from_unit_id=$4 AND c.to_unit_id=p.base_unit_id AND c.business_id=$1 AND c.is_active WHERE p.id=$3 AND p.business_id=$1 AND p.is_active AND p.deleted_at IS NULL`,
      [b, recipe.menu_item_id, d.productId, d.unitId],
    );
    if (
      !r ||
      !r.track_inventory ||
      r.output_product === d.productId ||
      (!(r.base_unit_id === d.unitId) && !r.conversion_factor)
    )
      throw new UnprocessableEntityException(
        'Invalid Recipe ingredient or unit',
      );
    return r.base_unit_id === d.unitId ? '1' : r.conversion_factor;
  }
  async ingredients(b: string, id: string, d: IngredientsDto, userId: string) {
    const recipe = await this.one('recipes', b, id);
    if (recipe.is_active)
      throw new ConflictException(
        'Deactivate Recipe before changing ingredients',
      );
    return this.db.transaction(async (m) => {
      const prepared = [];
      for (const x of d.ingredients) {
        const factor = await this.ingredientFactor(m, b, recipe, x);
        const [q] = await m.query(
          `SELECT round($1::numeric*$2::numeric,4) base`,
          [x.quantity, factor],
        );
        prepared.push([x, q.base]);
      }
      await m.query(`DELETE FROM recipe_ingredients WHERE recipe_id=$1`, [id]);
      for (const [x, base] of prepared)
        await m.query(
          `INSERT INTO recipe_ingredients(business_id,recipe_id,product_id,unit_id,quantity,base_quantity,wastage_percentage,stock_location_type) VALUES($1,$2,$3,$4,$5,$6,$7,$8)`,
          [
            b,
            id,
            x.productId,
            x.unitId,
            x.quantity,
            base,
            x.wastagePercentage ?? 0,
            x.stockLocationType,
          ],
        );
      await this.audit.record(
        {
          businessId: b,
          userId,
          action: 'RECIPE_INGREDIENTS_REPLACED',
          module: 'MENUS',
          entityType: 'Recipe',
          entityId: id,
          eventCategory: 'CONFIGURATION',
          metadata: { ingredientCount: d.ingredients.length },
        },
        m,
      );
      return this.list('recipe_ingredients', b, ['recipe_id', id]);
    });
  }
  async activate(b: string, id: string, userId: string) {
    const r = await this.one('recipes', b, id);
    const [c] = await this.db.query(
      `SELECT count(*)::int n FROM recipe_ingredients WHERE recipe_id=$1`,
      [id],
    );
    if (!c.n)
      throw new UnprocessableEntityException('Recipe requires ingredients');
    return this.db.transaction(async (m) => {
      await m.query(
        `UPDATE recipes SET is_active=false,effective_to=now(),updated_at=now() WHERE menu_item_id=$1 AND is_active`,
        [r.menu_item_id],
      );
      const activated = (
        await m.query(
          `UPDATE recipes SET is_active=true,effective_from=coalesce(effective_from,now()),effective_to=NULL,updated_at=now() WHERE id=$1 RETURNING *`,
          [id],
        )
      )[0];
      await this.audit.record(
        {
          businessId: b,
          userId,
          action: 'RECIPE_ACTIVATED',
          module: 'MENUS',
          entityType: 'Recipe',
          entityId: id,
          eventCategory: 'CONFIGURATION',
          newValues: { isActive: true, menuItemId: r.menu_item_id },
        },
        m,
      );
      return activated;
    });
  }
  async cost(b: string, id: string) {
    const r = await this.one('recipes', b, id);
    const [sum] = await this.db.query(
      `SELECT coalesce(round(sum(ri.base_quantity*(1+ri.wastage_percentage/100)*coalesce(ib.average_unit_cost,p.standard_cost)),2),0) total FROM recipe_ingredients ri JOIN products p ON p.id=ri.product_id LEFT JOIN LATERAL(SELECT average_unit_cost FROM inventory_balances b WHERE b.business_id=$2 AND b.product_id=ri.product_id ORDER BY updated_at DESC LIMIT 1)ib ON true WHERE ri.recipe_id=$1`,
      [id, b],
    );
    const [per] = await this.db.query(
      `SELECT round($1::numeric/$2::numeric,2) value`,
      [sum.total, r.output_quantity],
    );
    return { recipeId: id, totalCost: sum.total, costPerOutput: per.value };
  }
}
