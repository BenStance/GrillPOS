import 'dotenv/config';
import * as argon2 from 'argon2';
import dataSource from '../data-source.js';
async function seed() {
  const email = process.env.DEV_ADMIN_EMAIL?.trim().toLowerCase(),
    password = process.env.DEV_ADMIN_PASSWORD,
    first = process.env.DEV_ADMIN_FIRST_NAME,
    last = process.env.DEV_ADMIN_LAST_NAME;
  if (!email || !password || !first || !last)
    throw new Error('All DEV_ADMIN_* variables are required');
  await dataSource.initialize();
  const platformPermissions = [
    'platform.dashboard.view',
    'platform.businesses.manage',
    'platform.users.view',
    'platform.users.manage',
    'platform.subscriptions.manage',
    'platform.settings.manage',
    'platform.notifications.broadcast',
    'platform.audit.view',
    'platform.roles.view',
    'platform.roles.manage',
    'platform.permissions.view',
  ];
  for (const code of platformPermissions)
    await dataSource.query(
      `INSERT INTO permissions(code,name,module,scope,description)
       VALUES($1,$2,'platform','PLATFORM','Platform administration permission')
       ON CONFLICT(code) DO UPDATE SET scope='PLATFORM',is_active=true,updated_at=now()`,
      [code, code.replaceAll('.', ' ')],
    );
  await dataSource.query(
    `INSERT INTO roles(business_id,name,code,description,is_system_role,is_editable,is_active)
     SELECT NULL,'Platform Admin','PLATFORM_ADMIN','Global GrillQ platform administrator',true,false,true
     WHERE NOT EXISTS(SELECT 1 FROM roles WHERE business_id IS NULL AND code='PLATFORM_ADMIN')`,
  );
  await dataSource.query(
    `UPDATE roles SET name='Platform Admin',description='Global GrillQ platform administrator',is_system_role=true,is_editable=false,is_active=true,updated_at=now()
     WHERE business_id IS NULL AND code='PLATFORM_ADMIN'`,
  );
  await dataSource.query(
    `INSERT INTO role_permissions(role_id,permission_id)
     SELECT r.id,p.id FROM roles r CROSS JOIN permissions p
     WHERE r.business_id IS NULL AND r.code='PLATFORM_ADMIN' AND p.scope='PLATFORM'
     ON CONFLICT DO NOTHING`,
  );
  await dataSource.query(
    `INSERT INTO users(first_name,last_name,email,password_hash,platform_role,email_verified_at,mfa_enabled,is_active,failed_login_attempts,locked_until)
     VALUES($1,$2,$3,$4,'PLATFORM_ADMIN',now(),true,true,0,NULL)
     ON CONFLICT(email) DO UPDATE SET
       first_name=EXCLUDED.first_name,
       last_name=EXCLUDED.last_name,
       password_hash=EXCLUDED.password_hash,
       platform_role='PLATFORM_ADMIN',
       email_verified_at=COALESCE(users.email_verified_at,now()),
       mfa_enabled=true,
       is_active=true,
       failed_login_attempts=0,
       locked_until=NULL,
       updated_at=now()`,
    [first, last, email, await argon2.hash(password)],
  );
  await dataSource.destroy();
}
seed().catch((e) => {
  console.error(e);
  process.exit(1);
});
