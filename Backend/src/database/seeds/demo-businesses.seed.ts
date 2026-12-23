import 'dotenv/config';
import * as argon2 from 'argon2';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import dataSource from '../data-source.js';

type BusinessStatus =
  | 'PENDING_APPROVAL'
  | 'APPROVED'
  | 'REJECTED'
  | 'SUSPENDED';
type SubscriptionStatus =
  | 'PENDING_BUSINESS_APPROVAL'
  | 'TRIAL_ACTIVE'
  | 'PAYMENT_PENDING'
  | 'ACTIVE'
  | 'EXPIRED'
  | 'REJECTED';
type BillingCycle = 'MONTHLY' | 'ANNUAL';

type DemoBusiness = {
  code: string;
  name: string;
  legalName: string;
  registrationNumber: string;
  tin: string;
  vrn?: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  region: string;
  owner: { firstName: string; lastName: string; email: string; phone: string };
  status: BusinessStatus;
  plan: 'STARTER' | 'BASIC' | 'PROFESSIONAL' | 'PREMIUM';
  billingCycle: BillingCycle;
  subscriptionStatus: SubscriptionStatus;
  subscriptionCount: number;
};

const password = process.env.DEMO_BUSINESS_PASSWORD ?? 'GrillQDemo@2026';

const businesses: DemoBusiness[] = [
  { code: 'DEMO_SAVANNA', name: 'Savanna Flame Bar & Grill', legalName: 'Savanna Flame Hospitality Limited', registrationNumber: 'BRELA-159204', tin: '119-842-601', vrn: '40-028451-X', email: 'hello@savannaflame.demo', phone: '+255 754 210 801', address: 'Plot 18, Mwai Kibaki Road', city: 'Dar es Salaam', region: 'Dar es Salaam', owner: { firstName: 'Asha', lastName: 'Mwakalinga', email: 'owner.savanna@demo.grillq.co.tz', phone: '+255 713 410 101' }, status: 'APPROVED', plan: 'STARTER', billingCycle: 'MONTHLY', subscriptionStatus: 'ACTIVE', subscriptionCount: 3 },
  { code: 'DEMO_BAHARI', name: 'Bahari Bites & Lounge', legalName: 'Bahari Bites Company Limited', registrationNumber: 'BRELA-208731', tin: '132-670-418', email: 'info@baharibites.demo', phone: '+255 682 554 120', address: 'Slipway Road, Masaki', city: 'Dar es Salaam', region: 'Dar es Salaam', owner: { firstName: 'Neema', lastName: 'Msuya', email: 'owner.bahari@demo.grillq.co.tz', phone: '+255 746 220 302' }, status: 'APPROVED', plan: 'BASIC', billingCycle: 'ANNUAL', subscriptionStatus: 'ACTIVE', subscriptionCount: 2 },
  { code: 'DEMO_KILI', name: 'Kilimanjaro Ember Grill', legalName: 'Kilimanjaro Ember Foods Limited', registrationNumber: 'BRELA-317642', tin: '143-290-765', vrn: '40-071923-P', email: 'reservations@kiliember.demo', phone: '+255 688 430 177', address: 'Simeon Road, Kijenge', city: 'Arusha', region: 'Arusha', owner: { firstName: 'Baraka', lastName: 'Mollel', email: 'owner.kili@demo.grillq.co.tz', phone: '+255 712 986 411' }, status: 'APPROVED', plan: 'PROFESSIONAL', billingCycle: 'MONTHLY', subscriptionStatus: 'ACTIVE', subscriptionCount: 4 },
  { code: 'DEMO_LAKESIDE', name: 'Mwanza Lakeside Tavern', legalName: 'Lakeside Tavern Tanzania Limited', registrationNumber: 'BRELA-426580', tin: '154-881-209', email: 'welcome@lakesidetavern.demo', phone: '+255 758 114 902', address: 'Capri Point, Lake Drive', city: 'Mwanza', region: 'Mwanza', owner: { firstName: 'Joseph', lastName: 'Magesa', email: 'owner.lakeside@demo.grillq.co.tz', phone: '+255 765 340 215' }, status: 'APPROVED', plan: 'PREMIUM', billingCycle: 'ANNUAL', subscriptionStatus: 'ACTIVE', subscriptionCount: 3 },
  { code: 'DEMO_DODOMA', name: 'Dodoma Smokehouse', legalName: 'Capital Smokehouse Limited', registrationNumber: 'BRELA-535194', tin: '165-402-873', email: 'orders@dodomasmoke.demo', phone: '+255 677 330 188', address: 'Area D, Nyerere Square Road', city: 'Dodoma', region: 'Dodoma', owner: { firstName: 'Rehema', lastName: 'Mhando', email: 'owner.dodoma@demo.grillq.co.tz', phone: '+255 714 552 008' }, status: 'APPROVED', plan: 'BASIC', billingCycle: 'MONTHLY', subscriptionStatus: 'TRIAL_ACTIVE', subscriptionCount: 1 },
  { code: 'DEMO_ZANZIBAR', name: 'Zanzibar Spice & Grill', legalName: 'Spice Island Grill Limited', registrationNumber: 'ZANZ-2026-0814', tin: '176-913-540', vrn: '50-019842-Q', email: 'karibu@spicegrill.demo', phone: '+255 773 810 224', address: 'Forodhani, Mizingani Road', city: 'Zanzibar City', region: 'Mjini Magharibi', owner: { firstName: 'Salim', lastName: 'Juma', email: 'owner.zanzibar@demo.grillq.co.tz', phone: '+255 777 441 620' }, status: 'APPROVED', plan: 'PROFESSIONAL', billingCycle: 'MONTHLY', subscriptionStatus: 'PAYMENT_PENDING', subscriptionCount: 2 },
  { code: 'DEMO_MBEYA', name: 'Mbeya Highland Barbecue', legalName: 'Highland Barbecue Tanzania Limited', registrationNumber: 'BRELA-648320', tin: '187-524-196', email: 'contact@highlandbbq.demo', phone: '+255 693 771 440', address: 'Forest New Area, Block T', city: 'Mbeya', region: 'Mbeya', owner: { firstName: 'Eliza', lastName: 'Mwakipesile', email: 'owner.mbeya@demo.grillq.co.tz', phone: '+255 752 130 447' }, status: 'APPROVED', plan: 'STARTER', billingCycle: 'MONTHLY', subscriptionStatus: 'EXPIRED', subscriptionCount: 3 },
  { code: 'DEMO_MOROGORO', name: 'Morogoro Garden Grill', legalName: 'Morogoro Garden Hospitality Limited', registrationNumber: 'BRELA-752901', tin: '198-135-762', email: 'garden@morogrill.demo', phone: '+255 689 225 390', address: 'Old Dar es Salaam Road, Kihonda', city: 'Morogoro', region: 'Morogoro', owner: { firstName: 'Daniel', lastName: 'Mkude', email: 'owner.morogoro@demo.grillq.co.tz', phone: '+255 716 985 037' }, status: 'SUSPENDED', plan: 'PREMIUM', billingCycle: 'ANNUAL', subscriptionStatus: 'EXPIRED', subscriptionCount: 2 },
  { code: 'DEMO_TANGA', name: 'Tanga Coastal Tavern', legalName: 'Tanga Coastal Tavern Limited', registrationNumber: 'BRELA-864125', tin: '209-746-318', email: 'hello@tangacoastal.demo', phone: '+255 676 908 115', address: 'Raskazone, Ocean Drive', city: 'Tanga', region: 'Tanga', owner: { firstName: 'Zawadi', lastName: 'Mbarouk', email: 'owner.tanga@demo.grillq.co.tz', phone: '+255 748 613 221' }, status: 'PENDING_APPROVAL', plan: 'STARTER', billingCycle: 'MONTHLY', subscriptionStatus: 'PENDING_BUSINESS_APPROVAL', subscriptionCount: 1 },
  { code: 'DEMO_IRINGA', name: 'Iringa Sunset Bar & Grill', legalName: 'Sunset Iringa Hospitality Limited', registrationNumber: 'BRELA-975430', tin: '210-357-984', email: 'sunset@iringagrill.demo', phone: '+255 687 440 812', address: 'Gangilonga Hill Road', city: 'Iringa', region: 'Iringa', owner: { firstName: 'Happiness', lastName: 'Mbilinyi', email: 'owner.iringa@demo.grillq.co.tz', phone: '+255 759 407 182' }, status: 'REJECTED', plan: 'BASIC', billingCycle: 'MONTHLY', subscriptionStatus: 'REJECTED', subscriptionCount: 1 },
];

const daysFromNow = (days: number) =>
  new Date(Date.now() + days * 86_400_000);

const fixtureUuid = (prefix: '2' | '3' | '4', business: number, slot: number) =>
  `${prefix}0000000-0000-4000-8000-${String(business).padStart(2, '0')}${String(slot).padStart(10, '0')}`;

const creationAgeDays = [1, 3, 5, 7, 9, 14, 25, 45, 80, 150];
const proofStorageKey = 'demo-subscription-payment-proof.png';
const proofFile = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64',
);

async function seed() {
  if (process.env.NODE_ENV === 'production')
    throw new Error('Demo business fixtures cannot be seeded in production');

  const proofDirectory = resolve(
    process.env.SUBSCRIPTION_PROOF_DIR ?? 'uploads/subscription-proofs',
  );
  await mkdir(proofDirectory, { recursive: true, mode: 0o700 });
  await writeFile(resolve(proofDirectory, proofStorageKey), proofFile, {
    mode: 0o600,
  });

  await dataSource.initialize();
  try {
    const passwordHash = await argon2.hash(password);
    await dataSource.transaction(async (manager) => {
      const plans = await manager.query(
        `SELECT id,code,monthly_price,annual_price FROM subscription_plans
         WHERE code=ANY($1::text[]) AND is_active=true`,
        [['STARTER', 'BASIC', 'PROFESSIONAL', 'PREMIUM']],
      );
      const planByCode = new Map<string, Record<string, unknown>>(
        plans.map((plan: Record<string, unknown>) => [String(plan.code), plan]),
      );
      if (planByCode.size !== 4)
        throw new Error(
          'Starter, Basic, Professional and Premium plans are required. Run npm run seed first.',
        );
      const [platformAdmin] = await manager.query(
        `SELECT id FROM users WHERE platform_role='PLATFORM_ADMIN' AND is_active=true ORDER BY created_at LIMIT 1`,
      );

      for (const [businessIndex, fixture] of businesses.entries()) {
        const createdAt = daysFromNow(-creationAgeDays[businessIndex]);
        const [business] = await manager.query(
          `INSERT INTO businesses(
             name,legal_name,code,registration_number,tin,vrn,email,phone,address,city,region,
             currency_code,timezone,status,trial_consumed,approved_at,rejected_at,rejection_reason,created_at
           ) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'TZS','Africa/Dar_es_Salaam',$12::business_status,$13,$14,$15,$16,$17)
           ON CONFLICT(code) DO UPDATE SET
             name=EXCLUDED.name,legal_name=EXCLUDED.legal_name,registration_number=EXCLUDED.registration_number,
             tin=EXCLUDED.tin,vrn=EXCLUDED.vrn,email=EXCLUDED.email,phone=EXCLUDED.phone,address=EXCLUDED.address,
             city=EXCLUDED.city,region=EXCLUDED.region,status=EXCLUDED.status,trial_consumed=EXCLUDED.trial_consumed,
             approved_at=EXCLUDED.approved_at,rejected_at=EXCLUDED.rejected_at,rejection_reason=EXCLUDED.rejection_reason,
             created_at=EXCLUDED.created_at,deleted_at=NULL,updated_at=now()
           RETURNING id`,
          [
            fixture.name, fixture.legalName, fixture.code, fixture.registrationNumber,
            fixture.tin, fixture.vrn ?? null, fixture.email, fixture.phone, fixture.address,
            fixture.city, fixture.region, fixture.status,
            !['PENDING_APPROVAL', 'REJECTED'].includes(fixture.status),
            ['APPROVED', 'SUSPENDED'].includes(fixture.status) ? daysFromNow(-Math.max(creationAgeDays[businessIndex] - 1, 0)) : null,
            fixture.status === 'REJECTED' ? daysFromNow(-4) : null,
            fixture.status === 'REJECTED' ? 'Demo fixture: registration documents require correction' : null,
            createdAt,
          ],
        );

        const [owner] = await manager.query(
          `INSERT INTO users(first_name,last_name,email,phone,password_hash,platform_role,email_verified_at,mfa_enabled,is_active,failed_login_attempts,locked_until)
           VALUES($1,$2,$3,$4,$5,'STANDARD_USER',now(),true,true,0,NULL)
           ON CONFLICT(email) DO UPDATE SET first_name=EXCLUDED.first_name,last_name=EXCLUDED.last_name,
             phone=EXCLUDED.phone,password_hash=EXCLUDED.password_hash,platform_role='STANDARD_USER',
             email_verified_at=now(),mfa_enabled=true,is_active=true,failed_login_attempts=0,locked_until=NULL,updated_at=now()
           RETURNING id`,
          [fixture.owner.firstName, fixture.owner.lastName, fixture.owner.email, fixture.owner.phone, passwordHash],
        );

        const [branch] = await manager.query(
          `INSERT INTO branches(business_id,code,name,phone,email,address,city,region,timezone,is_main_branch,status)
           VALUES($1,'MAIN',$2,$3,$4,$5,$6,$7,'Africa/Dar_es_Salaam',true,'ACTIVE')
           ON CONFLICT(business_id,code) DO UPDATE SET name=EXCLUDED.name,phone=EXCLUDED.phone,email=EXCLUDED.email,
             address=EXCLUDED.address,city=EXCLUDED.city,region=EXCLUDED.region,is_main_branch=true,status='ACTIVE',deleted_at=NULL,updated_at=now()
           RETURNING id`,
          [business.id, `${fixture.name} - Main Branch`, fixture.phone, fixture.email, fixture.address, fixture.city, fixture.region],
        );

        const [membership] = await manager.query(
          `INSERT INTO business_users(business_id,user_id,default_branch_id,is_owner,is_active)
           VALUES($1,$2,$3,true,true)
           ON CONFLICT(business_id,user_id) DO UPDATE SET default_branch_id=EXCLUDED.default_branch_id,
             is_owner=true,is_active=true,updated_at=now() RETURNING id`,
          [business.id, owner.id, branch.id],
        );

        const [role] = await manager.query(
          `INSERT INTO roles(business_id,name,code,description,is_system_role,is_editable,is_active)
           VALUES($1,'Owner','OWNER','Business owner with full tenant access',true,false,true)
           ON CONFLICT(business_id,code) DO UPDATE SET name='Owner',is_system_role=true,is_editable=false,is_active=true,updated_at=now()
           RETURNING id`,
          [business.id],
        );
        await manager.query(
          `INSERT INTO role_permissions(role_id,permission_id)
           SELECT $1,p.id FROM permissions p WHERE p.scope IN('BUSINESS','BRANCH') AND p.is_active=true
           ON CONFLICT DO NOTHING`,
          [role.id],
        );
        await manager.query(
          `INSERT INTO user_roles(business_user_id,role_id,is_active)
           SELECT $1,$2,true WHERE NOT EXISTS(
             SELECT 1 FROM user_roles WHERE business_user_id=$1 AND role_id=$2 AND branch_id IS NULL AND is_active=true
           )`,
          [membership.id, role.id],
        );

        for (let slot = 1; slot <= fixture.subscriptionCount; slot++) {
          const isCurrent = slot === fixture.subscriptionCount;
          const planCode = isCurrent
            ? fixture.plan
            : (['STARTER', 'BASIC', 'PROFESSIONAL', 'PREMIUM'] as const)[
                (businessIndex + slot - 1) % 4
              ];
          const plan = planByCode.get(planCode)!;
          const cycle: BillingCycle = isCurrent ? fixture.billingCycle : 'MONTHLY';
          const status: SubscriptionStatus = isCurrent
            ? fixture.subscriptionStatus
            : 'EXPIRED';
          const age = (fixture.subscriptionCount - slot) * 38;
          let startsAt: Date | null = daysFromNow(-age - 35);
          let expiresAt: Date | null = daysFromNow(-age - 5);
          let trialStartedAt: Date | null = null;
          let trialEndsAt: Date | null = null;
          let isTrial = false;

          if (isCurrent && status === 'ACTIVE') {
            startsAt = daysFromNow(cycle === 'ANNUAL' ? -120 : -10);
            expiresAt = daysFromNow(cycle === 'ANNUAL' ? 245 : 20);
          } else if (isCurrent && status === 'TRIAL_ACTIVE') {
            isTrial = true;
            startsAt = trialStartedAt = daysFromNow(-3);
            expiresAt = trialEndsAt = daysFromNow(11);
          } else if (isCurrent && status === 'EXPIRED') {
            startsAt = daysFromNow(cycle === 'ANNUAL' ? -395 : -45);
            expiresAt = daysFromNow(-30);
          } else if (isCurrent && ['PAYMENT_PENDING', 'PENDING_BUSINESS_APPROVAL', 'REJECTED'].includes(status)) {
            startsAt = null;
            expiresAt = null;
          }

          const subscriptionId = fixtureUuid('2', businessIndex + 1, slot);
          await manager.query(
            `INSERT INTO subscriptions(
               id,business_id,plan_id,billing_cycle,status,starts_at,expires_at,is_trial,
               trial_started_at,trial_ends_at,approved_at,created_at,updated_at
             ) VALUES($1,$2,$3,$4::billing_period,$5::subscription_status,$6,$7,$8,$9,$10,$11,$12,$12)
             ON CONFLICT(id) DO UPDATE SET plan_id=EXCLUDED.plan_id,billing_cycle=EXCLUDED.billing_cycle,
               status=EXCLUDED.status,starts_at=EXCLUDED.starts_at,expires_at=EXCLUDED.expires_at,
               is_trial=EXCLUDED.is_trial,trial_started_at=EXCLUDED.trial_started_at,
               trial_ends_at=EXCLUDED.trial_ends_at,approved_at=EXCLUDED.approved_at,
               created_at=EXCLUDED.created_at,updated_at=now()`,
            [
              subscriptionId, business.id, plan.id, cycle, status, startsAt, expiresAt,
              isTrial, trialStartedAt, trialEndsAt,
              ['ACTIVE', 'EXPIRED'].includes(status) ? startsAt : null,
              daysFromNow(-(fixture.subscriptionCount - slot) * 40 - 1),
            ],
          );

          if (status === 'ACTIVE' || (!isCurrent && status === 'EXPIRED') || (isCurrent && status === 'EXPIRED')) {
            const amount = cycle === 'ANNUAL' ? plan.annual_price : plan.monthly_price;
            await manager.query(
              `INSERT INTO subscription_payments(id,subscription_id,amount,payment_method,payment_reference,paid_at,notes,recorded_by)
               VALUES($1,$2,$3,'BANK_TRANSFER',$4,$5,'Development demonstration payment',$6)
               ON CONFLICT(id) DO UPDATE SET amount=EXCLUDED.amount,payment_reference=EXCLUDED.payment_reference,
                 paid_at=EXCLUDED.paid_at,notes=EXCLUDED.notes`,
              [fixtureUuid('3', businessIndex + 1, slot), subscriptionId, amount, `DEMO-${fixture.code}-${slot}`, startsAt ?? daysFromNow(-30), owner.id],
            );
          }

          if (['ACTIVE', 'EXPIRED', 'PAYMENT_PENDING', 'REJECTED'].includes(status)) {
            const submissionStatus =
              status === 'PAYMENT_PENDING'
                ? 'PENDING_APPROVAL'
                : status === 'REJECTED'
                  ? 'REJECTED'
                  : 'APPROVED';
            const amount = cycle === 'ANNUAL' ? plan.annual_price : plan.monthly_price;
            const submittedAt = daysFromNow(
              -(fixture.subscriptionCount - slot) * 40 - 2,
            );
            const reviewed = submissionStatus !== 'PENDING_APPROVAL';
            await manager.query(
              `INSERT INTO subscription_payment_submissions(
                 id,business_id,subscription_id,plan_id,billing_cycle,amount,currency,
                 payment_reference,payment_date,proof_storage_key,proof_original_name,
                 proof_mime_type,proof_size,status,submitted_by,submitted_at,reviewed_by,
                 reviewed_at,rejection_reason,created_at,updated_at
               ) VALUES($1,$2,$3,$4,$5::billing_period,$6,'TZS',$7,$8,$9,$10,'image/png',$11,
                 $12::payment_submission_status,$13,$14,$15,$16,$17,$14,$14)
               ON CONFLICT(id) DO UPDATE SET plan_id=EXCLUDED.plan_id,billing_cycle=EXCLUDED.billing_cycle,
                 amount=EXCLUDED.amount,payment_reference=EXCLUDED.payment_reference,
                 payment_date=EXCLUDED.payment_date,proof_storage_key=EXCLUDED.proof_storage_key,
                 proof_original_name=EXCLUDED.proof_original_name,proof_mime_type=EXCLUDED.proof_mime_type,
                 proof_size=EXCLUDED.proof_size,status=EXCLUDED.status,submitted_by=EXCLUDED.submitted_by,
                 submitted_at=EXCLUDED.submitted_at,reviewed_by=EXCLUDED.reviewed_by,
                 reviewed_at=EXCLUDED.reviewed_at,rejection_reason=EXCLUDED.rejection_reason,
                 created_at=EXCLUDED.created_at,updated_at=now()`,
              [
                fixtureUuid('4', businessIndex + 1, slot), business.id,
                subscriptionId, plan.id, cycle, amount,
                `DEMO-PAY-${fixture.code}-${slot}`,
                submittedAt.toISOString().slice(0, 10), proofStorageKey,
                `${fixture.code.toLowerCase()}-payment-proof.png`, proofFile.length,
                submissionStatus, owner.id, submittedAt,
                reviewed ? (platformAdmin?.id ?? owner.id) : null,
                reviewed ? daysFromNow(-(fixture.subscriptionCount - slot) * 40 - 1) : null,
                submissionStatus === 'REJECTED'
                  ? 'Demo fixture: payment reference could not be verified'
                  : null,
              ],
            );
          }
        }
      }
    });

    console.log(`Seeded ${businesses.length} demo businesses successfully.`);
    console.log(`Shared password: ${password}`);
    console.table(
      businesses.map((business) => ({
        business: business.name,
        email: business.owner.email,
        plan: business.plan,
        subscription: business.subscriptionStatus,
        history: business.subscriptionCount,
      })),
    );
  } finally {
    if (dataSource.isInitialized) await dataSource.destroy();
  }
}

seed().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
