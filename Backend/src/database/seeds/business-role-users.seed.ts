import 'dotenv/config';
import * as argon2 from 'argon2';
import dataSource from '../data-source.js';

const BUSINESS_ID =
  process.env.BUSINESS_ROLE_USERS_BUSINESS_ID ??
  '959c5833-badd-4f89-a994-04c5fb51bfe4';
const OWNER_EMAIL =
  process.env.BUSINESS_ROLE_USERS_OWNER_EMAIL ?? '23ycnsale@gmail.com';
const STAFF_PASSWORD = 'GrillQRole@2026';
const EMAIL_SUFFIX =
  process.env.BUSINESS_ROLE_USERS_EMAIL_SUFFIX ?? BUSINESS_ID.slice(0, 8);
const staffEmail = (role: string) =>
  `${role}.${EMAIL_SUFFIX}@demo.grillq.local`;

const staffUsers = [
  {
    roleCode: 'MANAGER',
    firstName: 'Demo',
    lastName: 'Manager',
    email: staffEmail('manager'),
  },
  {
    roleCode: 'CASHIER',
    firstName: 'Demo',
    lastName: 'Cashier',
    email: staffEmail('cashier'),
  },
  {
    roleCode: 'WAITER',
    firstName: 'Demo',
    lastName: 'Waiter',
    email: staffEmail('waiter'),
  },
  {
    roleCode: 'BARTENDER',
    firstName: 'Demo',
    lastName: 'Bartender',
    email: staffEmail('bartender'),
  },
  {
    roleCode: 'STOREKEEPER',
    firstName: 'Demo',
    lastName: 'Storekeeper',
    email: staffEmail('storekeeper'),
  },
  {
    roleCode: 'KITCHEN_STAFF',
    firstName: 'Demo',
    lastName: 'Kitchen Staff',
    email: staffEmail('kitchen'),
  },
  {
    roleCode: 'ACCOUNTANT',
    firstName: 'Demo',
    lastName: 'Accountant',
    email: staffEmail('accountant'),
  },
] as const;

async function seedBusinessRoleUsers() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Demo role users cannot be seeded in production');
  }

  await dataSource.initialize();
  try {
    const passwordHash = await argon2.hash(STAFF_PASSWORD);

    const result = await dataSource.transaction(async (manager) => {
      const [business] = await manager.query(
        `SELECT id,name FROM businesses
         WHERE id=$1 AND deleted_at IS NULL`,
        [BUSINESS_ID],
      );
      if (!business) {
        throw new Error(`Business ${BUSINESS_ID} was not found`);
      }

      const [branch] = await manager.query(
        `SELECT id,name FROM branches
         WHERE business_id=$1 AND status='ACTIVE' AND deleted_at IS NULL
         ORDER BY is_main_branch DESC,created_at ASC LIMIT 1`,
        [BUSINESS_ID],
      );
      if (!branch) {
        throw new Error(`Business ${BUSINESS_ID} has no active branch`);
      }

      const [owner] = await manager.query(
        `SELECT u.id,u.email,bu.id business_user_id
         FROM users u
         JOIN business_users bu ON bu.user_id=u.id
         WHERE lower(u.email)=lower($1) AND bu.business_id=$2
           AND bu.is_owner=true AND u.is_active=true AND bu.is_active=true`,
        [OWNER_EMAIL, BUSINESS_ID],
      );
      if (!owner) {
        throw new Error(
          `Existing owner ${OWNER_EMAIL} is not an active owner of business ${BUSINESS_ID}`,
        );
      }

      await manager.query(
        `INSERT INTO business_user_branches(
           business_user_id,branch_id,is_default,is_active,assigned_by
         ) VALUES($1,$2,true,true,$3)
         ON CONFLICT(business_user_id,branch_id) DO UPDATE SET
           is_default=true,is_active=true,assigned_by=EXCLUDED.assigned_by`,
        [owner.business_user_id, branch.id, owner.id],
      );

      const seeded: Array<{ role: string; email: string; password: string }> =
        [];
      for (const fixture of staffUsers) {
        const [role] = await manager.query(
          `SELECT id FROM roles
           WHERE business_id=$1 AND code=$2 AND is_active=true`,
          [BUSINESS_ID, fixture.roleCode],
        );
        if (!role) {
          throw new Error(`Required role ${fixture.roleCode} is missing`);
        }

        const [user] = await manager.query(
          `INSERT INTO users(
             first_name,last_name,email,password_hash,platform_role,
             email_verified_at,mfa_enabled,is_active,password_changed_at
           ) VALUES($1,$2,$3,$4,'STANDARD_USER',now(),true,true,now())
           ON CONFLICT(email) DO UPDATE SET
             first_name=EXCLUDED.first_name,last_name=EXCLUDED.last_name,
             password_hash=EXCLUDED.password_hash,platform_role='STANDARD_USER',
             email_verified_at=COALESCE(users.email_verified_at,now()),
             mfa_enabled=true,is_active=true,failed_login_attempts=0,
             locked_until=NULL,password_changed_at=now(),updated_at=now()
           RETURNING id,email`,
          [fixture.firstName, fixture.lastName, fixture.email, passwordHash],
        );

        const [membership] = await manager.query(
          `INSERT INTO business_users(
             business_id,user_id,default_branch_id,is_owner,is_active
           ) VALUES($1,$2,$3,false,true)
           ON CONFLICT(business_id,user_id) DO UPDATE SET
             default_branch_id=EXCLUDED.default_branch_id,is_owner=false,
             is_active=true,updated_at=now()
           RETURNING id`,
          [BUSINESS_ID, user.id, branch.id],
        );

        await manager.query(
          `INSERT INTO business_user_branches(
             business_user_id,branch_id,is_default,is_active,assigned_by
           ) VALUES($1,$2,true,true,$3)
           ON CONFLICT(business_user_id,branch_id) DO UPDATE SET
             is_default=true,is_active=true,assigned_by=EXCLUDED.assigned_by`,
          [membership.id, branch.id, owner.id],
        );

        await manager.query(
          `UPDATE user_roles SET is_active=false,revoked_at=now()
           WHERE business_user_id=$1 AND is_active=true
             AND (role_id IS DISTINCT FROM $2 OR branch_id IS DISTINCT FROM $3)`,
          [membership.id, role.id, branch.id],
        );
        await manager.query(
          `INSERT INTO user_roles(
             business_user_id,role_id,branch_id,assigned_by,is_active
           ) SELECT $1,$2,$3,$4,true
           WHERE NOT EXISTS(
             SELECT 1 FROM user_roles
             WHERE business_user_id=$1 AND role_id=$2 AND branch_id=$3
               AND is_active=true AND revoked_at IS NULL
           )`,
          [membership.id, role.id, branch.id, owner.id],
        );

        seeded.push({
          role: fixture.roleCode,
          email: user.email,
          password: STAFF_PASSWORD,
        });
      }

      return { business, branch, seeded };
    });

    console.log(
      `Seeded ${result.seeded.length} role users for ${result.business.name} (${result.business.id}) at ${result.branch.name}.`,
    );
    console.table([
      {
        role: 'OWNER',
        email: OWNER_EMAIL,
        password: '(existing password unchanged)',
      },
      ...result.seeded,
    ]);
  } finally {
    await dataSource.destroy();
  }
}

seedBusinessRoleUsers().catch((error) => {
  console.error(error);
  process.exit(1);
});
