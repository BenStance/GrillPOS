import 'dotenv/config';
import dataSource from '../data-source.js';
import { ensureDemoOpeningInventory } from './demo-opening-inventory.js';

const businessId =
  process.env.POS_WORKFLOW_BUSINESS_ID ??
  '959c5833-badd-4f89-a994-04c5fb51bfe4';

async function seed() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('POS workflow fixtures cannot be seeded in production');
  }

  await dataSource.initialize();
  try {
    await dataSource.transaction(async (manager) => {
      const [business] = await manager.query(
        `SELECT id,name FROM businesses
         WHERE id=$1 AND deleted_at IS NULL AND status='APPROVED'`,
        [businessId],
      );
      if (!business) throw new Error(`Approved business ${businessId} not found`);

      const [branch] = await manager.query(
        `SELECT id,name FROM branches
         WHERE business_id=$1 AND status='ACTIVE' AND deleted_at IS NULL
         ORDER BY is_main_branch DESC,created_at LIMIT 1`,
        [businessId],
      );
      if (!branch) throw new Error('An active branch is required');

      const [owner] = await manager.query(
        `SELECT u.id,u.email,bu.id membership_id
         FROM business_users bu JOIN users u ON u.id=bu.user_id
         WHERE bu.business_id=$1 AND bu.is_owner=true AND bu.is_active=true
         ORDER BY bu.created_at LIMIT 1`,
        [businessId],
      );
      if (!owner) throw new Error('An active business owner is required');

      for (const [type, prefix] of [
        ['SALES_TAB', 'TAB-'],
        ['SALES_ORDER', 'ORD-'],
        ['ORDER_TICKET', 'TKT-'],
        ['SALES_RECEIPT', 'RCP-'],
        ['CASHIER_SHIFT', 'SFT-'],
      ] as const) {
        await manager.query(
          `INSERT INTO number_sequences(
             business_id,branch_id,document_type,prefix,padding
           ) VALUES($1,NULL,$2,$3,6) ON CONFLICT DO NOTHING`,
          [businessId, type, prefix],
        );
      }

      for (const [key, value] of [
        ['MAX_DISCOUNT_PERCENTAGE', 10],
        ['PRICE_INCLUDES_TAX', true],
        ['ALLOW_OPEN_TABS', true],
        ['REQUIRE_TABLE_FOR_DINE_IN', true],
        ['RECEIPT_FOOTER', 'Asante sana — welcome again!'],
      ] as const) {
        await manager.query(
          `INSERT INTO business_settings(
             business_id,setting_key,setting_value,description,is_sensitive
           ) VALUES($1,$2,$3::jsonb,'POS workflow fixture',false)
           ON CONFLICT(business_id,setting_key) DO UPDATE SET
             setting_value=EXCLUDED.setting_value,updated_at=now()`,
          [businessId, key, JSON.stringify(value)],
        );
      }

      const locations = await manager.query(
        `SELECT id,code FROM stock_locations
         WHERE business_id=$1 AND branch_id=$2 AND status='ACTIVE'
           AND deleted_at IS NULL`,
        [businessId, branch.id],
      );
      const locationByCode = new Map<string, string>(
        locations.map((location: { id: string; code: string }) => [
          location.code,
          location.id,
        ]),
      );
      for (const [code, name, locationType] of [
        ['BAR', 'Bar', 'BAR'],
        ['KITCHEN', 'Kitchen', 'KITCHEN'],
        ['GRILL', 'Grill', 'GRILL'],
      ] as const) {
        if (!locationByCode.has(code)) {
          const [location] = await manager.query(
            `INSERT INTO stock_locations(
               business_id,branch_id,code,name,location_type,allow_sales,status
             ) VALUES($1,$2,$3,$4,$5::location_type,true,'ACTIVE')
             RETURNING id`,
            [businessId, branch.id, code, name, locationType],
          );
          locationByCode.set(code, location.id);
        }
      }

      const stationByCode = new Map<string, string>();
      for (const [code, name, stationType, locationCode, displayOrder] of [
        ['BAR', 'Main Bar', 'BAR', 'BAR', 1],
        ['KITCHEN', 'Main Kitchen', 'KITCHEN', 'KITCHEN', 2],
        ['GRILL', 'Charcoal Grill', 'GRILL', 'GRILL', 3],
      ] as const) {
        const [station] = await manager.query(
          `INSERT INTO preparation_stations(
             business_id,branch_id,code,name,station_type,stock_location_id,
             display_order,is_active
           ) VALUES($1,$2,$3,$4,$5::preparation_station_type,$6,$7,true)
           ON CONFLICT(business_id,branch_id,code) DO UPDATE SET
             name=EXCLUDED.name,station_type=EXCLUDED.station_type,
             stock_location_id=EXCLUDED.stock_location_id,is_active=true,
             deleted_at=NULL,updated_at=now() RETURNING id`,
          [
            businessId,
            branch.id,
            code,
            name,
            stationType,
            locationByCode.get(locationCode),
            displayOrder,
          ],
        );
        stationByCode.set(code, station.id);
      }

      for (let table = 1; table <= 12; table += 1) {
        const code = `T${String(table).padStart(2, '0')}`;
        await manager.query(
          `INSERT INTO service_tables(
             business_id,branch_id,code,name,section,capacity,display_order,
             operational_status
           ) VALUES($1,$2,$3,$4,$5,$6,$7,'ACTIVE')
           ON CONFLICT(business_id,branch_id,code) DO UPDATE SET
             name=EXCLUDED.name,section=EXCLUDED.section,
             capacity=EXCLUDED.capacity,display_order=EXCLUDED.display_order,
             operational_status='ACTIVE',deleted_at=NULL,updated_at=now()`,
          [
            businessId,
            branch.id,
            code,
            `Table ${table}`,
            table <= 6 ? 'Indoor' : 'Garden',
            table % 3 === 0 ? 6 : 4,
            table,
          ],
        );
      }

      const [unit] = await manager.query(
        `INSERT INTO units_of_measure(
           business_id,name,symbol,unit_type,is_base_unit,is_active,code,
           decimal_precision,is_system_unit
         ) VALUES($1,'Piece','pc','COUNT',true,true,'PCS',0,false)
         ON CONFLICT((coalesce(business_id,'00000000-0000-0000-0000-000000000000'::uuid)),code)
         DO UPDATE SET name='Piece',symbol='pc',is_active=true,updated_at=now()
         RETURNING id`,
        [businessId],
      );
      const [tax] = await manager.query(
        `INSERT INTO tax_rates(
           business_id,code,name,rate,is_default,is_inclusive,is_active,created_by
         ) VALUES($1,'VAT18','VAT 18%',18,true,true,true,$2)
         ON CONFLICT(business_id,code) DO UPDATE SET
           rate=18,is_default=true,is_inclusive=true,is_active=true,updated_at=now()
         RETURNING id`,
        [businessId, owner.id],
      );
      const [priceList] = await manager.query(
        `INSERT INTO price_lists(business_id,code,name,is_default,is_active)
         VALUES($1,'RETAIL','Retail Prices',true,true)
         ON CONFLICT(business_id,code) DO UPDATE SET
           name='Retail Prices',is_default=true,is_active=true,updated_at=now()
         RETURNING id`,
        [businessId],
      );
      await manager.query(
        `INSERT INTO customer_groups(
           business_id,code,name,price_list_id,is_default,is_active,
           allow_credit,default_discount_percentage
         ) VALUES($1,'WALK_IN','Walk-In Customer',$2,true,true,false,0)
         ON CONFLICT(business_id,code) DO UPDATE SET
           price_list_id=EXCLUDED.price_list_id,is_default=true,is_active=true,
           updated_at=now()`,
        [businessId, priceList.id],
      );

      const categoryByCode = new Map<string, string>();
      for (const [code, name, type, order] of [
        ['BEER', 'Beer & Cider', 'BEVERAGE', 1],
        ['SOFT_DRINK', 'Soft Drinks', 'BEVERAGE', 2],
        ['GRILL', 'From the Grill', 'FOOD', 3],
        ['SIDES', 'Sides', 'FOOD', 4],
      ] as const) {
        const [category] = await manager.query(
          `INSERT INTO product_categories(
             business_id,name,code,category_type,is_active,display_order
           ) VALUES($1,$2,$3,$4::category_type,true,$5)
           ON CONFLICT(business_id,code) DO UPDATE SET
             name=EXCLUDED.name,category_type=EXCLUDED.category_type,
             is_active=true,deleted_at=NULL,display_order=EXCLUDED.display_order,
             updated_at=now() RETURNING id`,
          [businessId, name, code, type, order],
        );
        categoryByCode.set(code, category.id);
      }

      const [menu] = await manager.query(
        `INSERT INTO menus(business_id,code,name,description,is_default,is_active)
         VALUES($1,'MAIN','Arons Pub Menu','POS workflow demonstration menu',true,true)
         ON CONFLICT(business_id,code) DO UPDATE SET
           name=EXCLUDED.name,description=EXCLUDED.description,
           is_default=true,is_active=true,deleted_at=NULL,updated_at=now()
         RETURNING id`,
        [businessId],
      );
      await manager.query(
        `INSERT INTO menu_branches(business_id,menu_id,branch_id,is_active)
         VALUES($1,$2,$3,true) ON CONFLICT(menu_id,branch_id)
         DO UPDATE SET is_active=true`,
        [businessId, menu.id, branch.id],
      );

      const menuCategoryByCode = new Map<string, string>();
      for (const [code, name, order] of [
        ['DRINKS', 'Drinks', 1],
        ['GRILLS', 'Grills', 2],
        ['SIDES', 'Sides', 3],
      ] as const) {
        const [category] = await manager.query(
          `INSERT INTO menu_categories(
             business_id,menu_id,name,code,display_order,is_active
           ) VALUES($1,$2,$3,$4,$5,true)
           ON CONFLICT(menu_id,code) DO UPDATE SET
             name=EXCLUDED.name,display_order=EXCLUDED.display_order,
             is_active=true,updated_at=now() RETURNING id`,
          [businessId, menu.id, name, code, order],
        );
        menuCategoryByCode.set(code, category.id);
      }

      const fixtures = [
        ['LAGER500', 'Safari Lager 500ml', 'BEER', 'BEVERAGE', 'BAR', 'DRINKS', 3500, 1600, 120],
        ['CIDER330', 'Savanna Cider 330ml', 'BEER', 'BEVERAGE', 'BAR', 'DRINKS', 5000, 2500, 80],
        ['SODA300', 'Soda 300ml', 'SOFT_DRINK', 'BEVERAGE', 'BAR', 'DRINKS', 1500, 650, 150],
        ['WATER500', 'Mineral Water 500ml', 'SOFT_DRINK', 'BEVERAGE', 'BAR', 'DRINKS', 1000, 400, 100],
        ['CHICKENHALF', 'Half Grilled Chicken', 'GRILL', 'FOOD', 'GRILL', 'GRILLS', 15000, 7500, 50],
        ['MISHKAKI', 'Beef Mishkaki', 'GRILL', 'FOOD', 'GRILL', 'GRILLS', 4000, 1800, 100],
        ['CHIPS', 'Chips', 'SIDES', 'FOOD', 'KITCHEN', 'SIDES', 4000, 1400, 100],
        ['KACHUMBARI', 'Kachumbari Salad', 'SIDES', 'FOOD', 'KITCHEN', 'SIDES', 2500, 700, 80],
      ] as const;

      for (const [
        sku,
        name,
        categoryCode,
        nature,
        stationCode,
        menuCategoryCode,
        sellingPrice,
        cost,
        quantity,
      ] of fixtures) {
        const [product] = await manager.query(
          `INSERT INTO products(
             business_id,category_id,base_unit_id,sku,name,description,
             product_type,track_inventory,allow_negative_stock,minimum_stock,
             standard_cost,is_active,tax_rate_id,item_nature,created_by
           ) VALUES($1,$2,$3,$4,$5,$6,'FINISHED_GOOD',true,false,10,$7,true,$8,$9::item_nature,$10)
           ON CONFLICT(business_id,sku) DO UPDATE SET
             category_id=EXCLUDED.category_id,base_unit_id=EXCLUDED.base_unit_id,
             name=EXCLUDED.name,description=EXCLUDED.description,
             standard_cost=EXCLUDED.standard_cost,tax_rate_id=EXCLUDED.tax_rate_id,
             item_nature=EXCLUDED.item_nature,is_active=true,deleted_at=NULL,
             updated_at=now() RETURNING id`,
          [
            businessId,
            categoryByCode.get(categoryCode),
            unit.id,
            sku,
            name,
            `${name} POS workflow fixture`,
            cost,
            tax.id,
            nature,
            owner.id,
          ],
        );
        const stockLocationId = locationByCode.get(stationCode)!;
        await manager.query(
          `INSERT INTO product_branches(
             business_id,product_id,branch_id,is_available,minimum_stock,
             preferred_stock_location_id
           ) VALUES($1,$2,$3,true,10,$4)
           ON CONFLICT(product_id,branch_id) DO UPDATE SET
             is_available=true,minimum_stock=10,
             preferred_stock_location_id=EXCLUDED.preferred_stock_location_id,
             updated_at=now()`,
          [businessId, product.id, branch.id, stockLocationId],
        );
        const [existingPrice] = await manager.query(
          `SELECT id FROM product_prices
           WHERE business_id=$1 AND product_id=$2 AND price_list_id=$3
             AND branch_id=$4 AND unit_id=$5 LIMIT 1`,
          [businessId, product.id, priceList.id, branch.id, unit.id],
        );
        if (existingPrice) {
          await manager.query(
            `UPDATE product_prices SET selling_price=$2,tax_inclusive=true,
             is_active=true,updated_at=now() WHERE id=$1`,
            [existingPrice.id, sellingPrice],
          );
        } else {
          await manager.query(
            `INSERT INTO product_prices(
               business_id,product_id,price_list_id,branch_id,unit_id,
               selling_price,tax_inclusive,is_active,created_by
             ) VALUES($1,$2,$3,$4,$5,$6,true,true,$7)`,
            [
              businessId,
              product.id,
              priceList.id,
              branch.id,
              unit.id,
              sellingPrice,
              owner.id,
            ],
          );
        }
        await manager.query(
          `INSERT INTO inventory_balances(
             business_id,branch_id,stock_location_id,product_id,
             quantity_on_hand,reserved_quantity,available_quantity,
             average_unit_cost,inventory_value
           ) VALUES($1,$2,$3,$4,$5,0,$5,$6,round($5::numeric*$6::numeric,2))
           ON CONFLICT(business_id,stock_location_id,product_id) DO NOTHING`,
          [businessId, branch.id, stockLocationId, product.id, quantity, cost],
        );
        await manager.query(
          `INSERT INTO menu_items(
             business_id,menu_id,menu_category_id,product_id,
             preparation_station_id,display_name,description,display_order,
             is_available,is_active
           ) VALUES($1,$2,$3,$4,$5,$6,$7,10,true,true)
           ON CONFLICT(menu_id,product_id) DO UPDATE SET
             menu_category_id=EXCLUDED.menu_category_id,
             preparation_station_id=EXCLUDED.preparation_station_id,
             display_name=EXCLUDED.display_name,description=EXCLUDED.description,
             is_available=true,is_active=true,deleted_at=NULL,updated_at=now()`,
          [
            businessId,
            menu.id,
            menuCategoryByCode.get(menuCategoryCode),
            product.id,
            stationByCode.get(stationCode),
            name,
            `${name} prepared by ${stationCode.toLowerCase()}`,
          ],
        );
      }

      // Fixture stock is owner-contributed opening inventory, not a receipt.
      // Keep the asset and equity journal in this same transaction so a seed
      // cannot leave on-hand quantities without a matching double entry.
      const openingValue = fixtures.reduce((sum, fixture) => sum + fixture[7] * fixture[8], 0);
      const [openingClock] = await manager.query(
        `SELECT to_char(min(created_at) AT TIME ZONE $2,'YYYY-MM-DD') posting_date
         FROM products WHERE business_id=$1 AND description LIKE '%POS workflow fixture'`,
        [businessId, 'Africa/Dar_es_Salaam'],
      );
      await ensureDemoOpeningInventory(
        manager, businessId, branch.id, owner.id, openingValue,
        openingClock.posting_date ?? new Date().toISOString().slice(0, 10),
      );

      const [ownerRole] = await manager.query(
        `SELECT id FROM roles WHERE business_id=$1 AND code='OWNER' AND is_active=true`,
        [businessId],
      );
      if (ownerRole) {
        await manager.query(
          `INSERT INTO role_permissions(role_id,permission_id)
           SELECT $1,p.id FROM permissions p
           WHERE p.scope IN('BUSINESS','BRANCH') AND p.is_active=true
           ON CONFLICT DO NOTHING`,
          [ownerRole.id],
        );

        const [discountWorkflow] = await manager.query(
          `INSERT INTO approval_workflows(
             business_id,branch_id,code,name,description,document_type,
             trigger_type,threshold_percentage,priority,is_active,created_by
           ) VALUES($1,NULL,'POS_EXCESS_DISCOUNT','Excessive POS Discount',
             'Approval required above the configured POS discount limit',
             'SALES_DISCOUNT','PERCENTAGE_THRESHOLD',10,100,true,$2)
           ON CONFLICT(business_id,code) DO UPDATE SET
             threshold_percentage=10,is_active=true,updated_at=now()
           RETURNING id`,
          [businessId, owner.id],
        );
        await manager.query(
          `INSERT INTO approval_workflow_steps(
             workflow_id,step_number,name,approver_type,required_permission,
             minimum_approvals,allow_self_approval,rejection_ends_workflow,is_active
           ) VALUES($1,1,'Management approval','PERMISSION','approvals.approve',
             1,false,true,true)
           ON CONFLICT(workflow_id,step_number) DO UPDATE SET
             name=EXCLUDED.name,approver_type=EXCLUDED.approver_type,
             role_id=NULL,user_id=NULL,
             required_permission=EXCLUDED.required_permission,
             allow_self_approval=false,is_active=true,updated_at=now()`,
          [discountWorkflow.id],
        );
      }

      const [limitedUser] = await manager.query(
        `INSERT INTO users(
           first_name,last_name,email,platform_role,email_verified_at,
           mfa_enabled,is_active
         ) VALUES('POS','Limited Tester',$1,'STANDARD_USER',now(),false,true)
         ON CONFLICT(email) DO UPDATE SET is_active=true,updated_at=now()
         RETURNING id,email`,
        [`pos.limited.${businessId}@test.grillq.local`],
      );
      const [limitedMembership] = await manager.query(
        `INSERT INTO business_users(
           business_id,user_id,default_branch_id,is_owner,is_active
         ) VALUES($1,$2,$3,false,true)
         ON CONFLICT(business_id,user_id) DO UPDATE SET
           default_branch_id=EXCLUDED.default_branch_id,is_owner=false,
           is_active=true,updated_at=now() RETURNING id`,
        [businessId, limitedUser.id, branch.id],
      );
      await manager.query(
        `INSERT INTO business_user_branches(business_user_id,branch_id,is_active)
         VALUES($1,$2,true) ON CONFLICT(business_user_id,branch_id)
         DO UPDATE SET is_active=true`,
        [limitedMembership.id, branch.id],
      );
      const [limitedRole] = await manager.query(
        `INSERT INTO roles(
           business_id,name,code,description,is_system_role,is_editable,is_active
         ) VALUES($1,'POS Read-only Tester','POS_TEST_LIMITED',
           'Workflow fixture without void permission',false,true,true)
         ON CONFLICT(business_id,code) DO UPDATE SET is_active=true,updated_at=now()
         RETURNING id`,
        [businessId],
      );
      await manager.query(
        `DELETE FROM role_permissions WHERE role_id=$1`,
        [limitedRole.id],
      );
      await manager.query(
        `INSERT INTO role_permissions(role_id,permission_id)
         SELECT $1,id FROM permissions WHERE code IN('sales.orders.view')
         ON CONFLICT DO NOTHING`,
        [limitedRole.id],
      );
      await manager.query(
        `INSERT INTO user_roles(business_user_id,role_id,branch_id,is_active)
         SELECT $1,$2,$3,true WHERE NOT EXISTS(
           SELECT 1 FROM user_roles WHERE business_user_id=$1 AND role_id=$2
             AND branch_id=$3 AND is_active=true AND revoked_at IS NULL
         )`,
        [limitedMembership.id, limitedRole.id, branch.id],
      );

      console.log(
        JSON.stringify(
          {
            businessId,
            business: business.name,
            branchId: branch.id,
            branch: branch.name,
            ownerEmail: owner.email,
            limitedUserId: limitedUser.id,
            limitedMembershipId: limitedMembership.id,
            tables: 12,
            menuItems: fixtures.length,
          },
          null,
          2,
        ),
      );
    });
  } finally {
    if (dataSource.isInitialized) await dataSource.destroy();
  }
}

seed().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
