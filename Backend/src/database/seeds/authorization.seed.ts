import 'dotenv/config';
import dataSource from '../data-source.js';
import { ensureStandardAuthorization } from '../../modules/roles/standard-authorization.js';

async function seedAuthorization() {
  await dataSource.initialize();
  try {
    await dataSource.query(
      `INSERT INTO permissions(code,name,module,scope,description)
       VALUES('platform.roles.manage','Manage platform roles','platform','PLATFORM','Manage platform role metadata and permission grants')
       ON CONFLICT(code) DO UPDATE SET name=EXCLUDED.name,module='platform',scope='PLATFORM',is_active=true,updated_at=now()`,
    );
    await dataSource.query(
      `INSERT INTO role_permissions(role_id,permission_id)
       SELECT r.id,p.id FROM roles r JOIN permissions p ON p.code='platform.roles.manage'
       WHERE r.business_id IS NULL AND r.code='PLATFORM_ADMIN' AND r.is_active=true
       ON CONFLICT DO NOTHING`,
    );
    const permissionCount = await dataSource.query(
      `SELECT count(*)::int count FROM permissions
       WHERE is_active=true AND scope IN ('BUSINESS','BRANCH')`,
    );
    if (Number(permissionCount[0]?.count ?? 0) === 0) {
      throw new Error('Business permissions are missing; run npm run seed first');
    }
    const businesses: Array<{ id: string }> = await dataSource.query(
      `SELECT id FROM businesses WHERE deleted_at IS NULL ORDER BY created_at`,
    );
    for (const business of businesses) {
      await dataSource.transaction(async (manager) => {
        await ensureStandardAuthorization(manager, business.id);
        await manager.query(
          `INSERT INTO user_roles(business_user_id,role_id)
           SELECT bu.id,r.id FROM business_users bu
           JOIN roles r ON r.business_id=bu.business_id AND r.code='OWNER'
           WHERE bu.business_id=$1 AND bu.is_owner=true AND bu.is_active=true
             AND NOT EXISTS(
               SELECT 1 FROM user_roles ur WHERE ur.business_user_id=bu.id
                 AND ur.role_id=r.id AND ur.branch_id IS NULL
                 AND ur.is_active=true AND ur.revoked_at IS NULL
             )`,
          [business.id],
        );
      });
    }
    console.log(
      `Authorization seed complete for ${businesses.length} businesses.`,
    );
  } finally {
    await dataSource.destroy();
  }
}

seedAuthorization().catch((error) => {
  console.error(error);
  process.exit(1);
});
