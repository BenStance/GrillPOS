import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { AuditService } from '../audit/audit.service.js';
import { DashboardSupportService } from './dashboard-support.service.js';
import {
  DashboardGroupBy,
  DashboardPeriod,
  type DashboardFilterDto,
  type DashboardTrendDto,
  type PlatformActivityDto,
} from './dto/dashboard-filter.dto.js';

@Injectable()
export class PlatformDashboardService {
  constructor(
    private readonly db: DataSource,
    private readonly support: DashboardSupportService,
    private readonly audit: AuditService,
  ) {}

  async summary(actorId: string, query: DashboardFilterDto) {
    const range = this.support.resolve(query, DashboardPeriod.THIS_MONTH);
    const cacheKey = `platform:summary:${JSON.stringify(this.support.period(range))}`;
    const result = await this.support.cached(cacheKey, 120_000, async () => {
      const [businesses, subscriptions, users, branches, revenue, actions] =
        await Promise.all([
          this.db.query(
            `SELECT count(*)::int total,
              count(*) FILTER(WHERE status='APPROVED')::int approved,
              count(*) FILTER(WHERE status='PENDING_APPROVAL')::int "pendingApproval",
              count(*) FILTER(WHERE status='REJECTED')::int rejected,
              count(*) FILTER(WHERE status='SUSPENDED')::int suspended,
              count(*) FILTER(WHERE created_at >= $1 AND created_at < $2)::int "newThisPeriod"
             FROM businesses WHERE deleted_at IS NULL`,
            [range.from, range.toExclusive],
          ),
          this.db.query(
            `WITH latest AS (
              SELECT DISTINCT ON (s.business_id) s.*
              FROM subscriptions s
              JOIN businesses b ON b.id=s.business_id AND b.deleted_at IS NULL
              ORDER BY s.business_id,s.created_at DESC,s.updated_at DESC,s.id DESC
            )
            SELECT
              count(*) FILTER(WHERE status='ACTIVE' AND expires_at>now())::int active,
              count(*) FILTER(WHERE status='TRIAL_ACTIVE' AND trial_ends_at>now())::int "trialActive",
              count(*) FILTER(WHERE status='TRIAL_EXPIRED' OR (status='TRIAL_ACTIVE' AND trial_ends_at<=now()))::int "trialExpired",
              count(*) FILTER(WHERE status='EXPIRED' OR (status='ACTIVE' AND expires_at<=now()))::int expired,
              count(*) FILTER(WHERE status='PAYMENT_PENDING')::int "paymentPending",
              count(*) FILTER(WHERE status='ACTIVE' AND expires_at>now() AND expires_at<=now()+interval '7 days')::int "expiringWithin7Days"
             FROM latest`,
          ),
          this.db.query(
            `SELECT count(*)::int total,
              count(*) FILTER(WHERE is_active=true)::int active,
              count(*) FILTER(WHERE is_active=false)::int inactive,
              count(*) FILTER(WHERE created_at >= $1 AND created_at < $2)::int "newThisPeriod"
             FROM users`,
            [range.from, range.toExclusive],
          ),
          this.db.query(
            `SELECT count(*)::int total,
              count(*) FILTER(WHERE status='ACTIVE')::int active
             FROM branches WHERE deleted_at IS NULL`,
          ),
          this.db.query(
            `SELECT
              coalesce(sum(amount) FILTER(WHERE reviewed_at >= $1 AND reviewed_at < $2),0) current,
              coalesce(sum(amount) FILTER(WHERE reviewed_at >= $3 AND reviewed_at < $4),0) previous
             FROM subscription_payment_submissions
             WHERE status='APPROVED'`,
            [
              range.from,
              range.toExclusive,
              range.previousFrom,
              range.previousToExclusive,
            ],
          ),
          this.db.query(
            `SELECT
              (SELECT count(*)::int FROM businesses WHERE deleted_at IS NULL AND status='PENDING_APPROVAL') "businessApprovals",
              (SELECT count(*)::int FROM subscription_payment_submissions WHERE status='PENDING_APPROVAL') "paymentApprovals",
              (SELECT count(*)::int FROM notification_deliveries WHERE status='FAILED') "failedNotifications"`,
          ),
        ]);
      return {
        period: this.support.period(range),
        businesses: businesses[0],
        subscriptions: subscriptions[0],
        users: users[0],
        branches: branches[0],
        subscriptionRevenue: this.support.statistic(
          revenue[0]?.current,
          revenue[0]?.previous,
        ),
        pendingActions: actions[0],
      };
    });
    await this.audit.record({
      userId: actorId,
      action: 'PLATFORM_DASHBOARD_VIEWED',
      module: 'Platform',
      entityType: 'PlatformDashboard',
      eventCategory: 'SYSTEM',
    });
    return result;
  }

  async revenueTrend(query: DashboardTrendDto) {
    const range = this.support.resolve(query, DashboardPeriod.THIS_YEAR);
    const group = this.grouping(query.groupBy ?? DashboardGroupBy.MONTH);
    return this.support.cached(
      `platform:revenue-trend:${group.unit}:${JSON.stringify(this.support.period(range))}`,
      120_000,
      async () => {
        const rows = await this.db.query(
          `SELECT to_char(date_trunc('${group.unit}',reviewed_at AT TIME ZONE $3),'${group.format}') label,
            coalesce(sum(amount) FILTER(WHERE billing_cycle='MONTHLY'),0) monthly,
            coalesce(sum(amount) FILTER(WHERE billing_cycle='ANNUAL'),0) annual,
            coalesce(sum(amount),0) total
           FROM subscription_payment_submissions
           WHERE status='APPROVED' AND reviewed_at >= $1 AND reviewed_at < $2
           GROUP BY date_trunc('${group.unit}',reviewed_at AT TIME ZONE $3)
           ORDER BY date_trunc('${group.unit}',reviewed_at AT TIME ZONE $3)`,
          [range.from, range.toExclusive, range.timezone],
        );
        return {
          currency: range.currency,
          recognitionRule:
            'Approved subscription revenue is recognized at reviewedAt.',
          labels: rows.map((row: { label: string }) => row.label),
          datasets: [
            {
              key: 'monthly',
              label: 'Monthly subscriptions',
              data: rows.map((row: { monthly: unknown }) =>
                this.support.number(row.monthly),
              ),
            },
            {
              key: 'annual',
              label: 'Annual subscriptions',
              data: rows.map((row: { annual: unknown }) =>
                this.support.number(row.annual),
              ),
            },
            {
              key: 'total',
              label: 'Total subscription revenue',
              data: rows.map((row: { total: unknown }) =>
                this.support.number(row.total),
              ),
            },
          ],
        };
      },
    );
  }

  async businessGrowth(query: DashboardTrendDto) {
    const range = this.support.resolve(query, DashboardPeriod.THIS_YEAR);
    const group = this.grouping(query.groupBy ?? DashboardGroupBy.MONTH);
    const rows = await this.db.query(
      `WITH series AS (
        SELECT generate_series(
          date_trunc('${group.unit}',$1::timestamptz AT TIME ZONE $3),
          date_trunc('${group.unit}',least($2::timestamptz,now()) AT TIME ZONE $3),
          $4::interval
        ) bucket
      ), grouped AS (
        SELECT date_trunc('${group.unit}',created_at AT TIME ZONE $3) bucket,
          count(*)::int registered,
          count(*) FILTER(WHERE status='APPROVED')::int approved,
          count(*) FILTER(WHERE status='REJECTED')::int rejected
        FROM businesses
        WHERE deleted_at IS NULL AND created_at >= $1 AND created_at < $2
        GROUP BY 1
      ), baseline AS (
        SELECT count(*)::int value FROM businesses
        WHERE deleted_at IS NULL AND created_at < $1
      )
      SELECT to_char(series.bucket,'${group.format}') label,
        coalesce(grouped.registered,0)::int registered,
        coalesce(grouped.approved,0)::int approved,
        coalesce(grouped.rejected,0)::int rejected,
        (SELECT value FROM baseline)+sum(coalesce(grouped.registered,0)) OVER(ORDER BY series.bucket)::int cumulative
      FROM series LEFT JOIN grouped USING(bucket) ORDER BY series.bucket`,
      [range.from, range.toExclusive, range.timezone, group.interval],
    );
    return {
      labels: rows.map((row: { label: string }) => row.label),
      datasets: [
        {
          key: 'registered',
          label: 'New registrations',
          data: rows.map((row: { registered: unknown }) =>
            this.support.number(row.registered),
          ),
        },
        {
          key: 'approved',
          label: 'Approved businesses',
          data: rows.map((row: { approved: unknown }) =>
            this.support.number(row.approved),
          ),
        },
        {
          key: 'rejected',
          label: 'Rejected businesses',
          data: rows.map((row: { rejected: unknown }) =>
            this.support.number(row.rejected),
          ),
        },
        {
          key: 'cumulative',
          label: 'Total businesses',
          data: rows.map((row: { cumulative: unknown }) =>
            this.support.number(row.cumulative),
          ),
        },
      ],
    };
  }

  async subscriptionDistribution() {
    const [plans, cycles] = await Promise.all([
      this.db.query(
        `WITH latest AS (
          SELECT DISTINCT ON (business_id) * FROM subscriptions
          ORDER BY business_id,created_at DESC,updated_at DESC,id DESC
         )
         SELECT p.id "planId",p.code,p.name label,count(*)::int value
         FROM latest s JOIN subscription_plans p ON p.id=s.plan_id
         JOIN businesses b ON b.id=s.business_id AND b.status='APPROVED' AND b.deleted_at IS NULL
         WHERE s.status IN('ACTIVE','TRIAL_ACTIVE')
           AND CASE WHEN s.status='TRIAL_ACTIVE' THEN s.trial_ends_at ELSE s.expires_at END>now()
         GROUP BY p.id ORDER BY value DESC,p.name`,
      ),
      this.db.query(
        `WITH latest AS (
          SELECT DISTINCT ON (business_id) * FROM subscriptions
          ORDER BY business_id,created_at DESC,updated_at DESC,id DESC
         )
         SELECT count(*) FILTER(WHERE billing_cycle='MONTHLY')::int monthly,
          count(*) FILTER(WHERE billing_cycle='ANNUAL')::int annual
         FROM latest s JOIN businesses b ON b.id=s.business_id
         WHERE b.status='APPROVED' AND b.deleted_at IS NULL
           AND s.status IN('ACTIVE','TRIAL_ACTIVE')
           AND CASE WHEN s.status='TRIAL_ACTIVE' THEN s.trial_ends_at ELSE s.expires_at END>now()`,
      ),
    ]);
    const total = plans.reduce(
      (sum: number, row: { value: unknown }) =>
        sum + this.support.number(row.value),
      0,
    );
    return {
      total,
      items: plans.map((row: Record<string, unknown>) => ({
        ...row,
        value: this.support.number(row.value),
        percentage:
          total === 0
            ? 0
            : Math.round((this.support.number(row.value) / total) * 10000) /
              100,
      })),
      billingCycles: cycles[0] ?? { monthly: 0, annual: 0 },
    };
  }

  async subscriptionStatus() {
    const [row] = await this.db.query(
      `WITH latest AS (
        SELECT DISTINCT ON (s.business_id) s.*
        FROM subscriptions s
        JOIN businesses b ON b.id=s.business_id AND b.deleted_at IS NULL
        ORDER BY s.business_id,s.created_at DESC,s.updated_at DESC,s.id DESC
       )
       SELECT
        count(*) FILTER(WHERE status='TRIAL_ACTIVE' AND trial_ends_at>now())::int "TRIAL_ACTIVE",
        count(*) FILTER(WHERE status='TRIAL_EXPIRED' OR (status='TRIAL_ACTIVE' AND trial_ends_at<=now()))::int "TRIAL_EXPIRED",
        count(*) FILTER(WHERE status='ACTIVE' AND expires_at>now())::int "ACTIVE",
        count(*) FILTER(WHERE status='PAYMENT_PENDING')::int "PAYMENT_PENDING",
        count(*) FILTER(WHERE status='EXPIRED' OR (status='ACTIVE' AND expires_at<=now()))::int "EXPIRED",
        count(*) FILTER(WHERE status='SUSPENDED')::int "SUSPENDED",
        count(*) FILTER(WHERE status='REJECTED')::int "REJECTED",
        count(*) FILTER(WHERE status='PENDING_BUSINESS_APPROVAL')::int "PENDING_BUSINESS_APPROVAL"
       FROM latest`,
    );
    const labels: Record<string, string> = {
      TRIAL_ACTIVE: 'Trial active',
      TRIAL_EXPIRED: 'Trial expired',
      ACTIVE: 'Active paid',
      PAYMENT_PENDING: 'Payment pending',
      EXPIRED: 'Expired',
      SUSPENDED: 'Suspended',
      REJECTED: 'Rejected',
      PENDING_BUSINESS_APPROVAL: 'Pending business approval',
    };
    const total = Object.keys(labels).reduce(
      (sum, key) => sum + this.support.number(row?.[key]),
      0,
    );
    return {
      total,
      items: Object.entries(labels).map(([key, label]) => ({
        key,
        label,
        value: this.support.number(row?.[key]),
        percentage:
          total === 0
            ? 0
            : Math.round((this.support.number(row?.[key]) / total) * 10000) /
              100,
      })),
    };
  }

  async revenueByPlan(query: DashboardFilterDto) {
    const range = this.support.resolve(query, DashboardPeriod.THIS_YEAR);
    const rows = await this.db.query(
      `SELECT p.id "planId",p.name "planName",coalesce(sum(ps.amount),0) revenue,
        count(ps.id)::int payments
       FROM subscription_payment_submissions ps
       JOIN subscription_plans p ON p.id=ps.plan_id
       WHERE ps.status='APPROVED' AND ps.reviewed_at >= $1 AND ps.reviewed_at < $2
       GROUP BY p.id ORDER BY revenue DESC`,
      [range.from, range.toExclusive],
    );
    const total = rows.reduce(
      (sum: number, row: { revenue: unknown }) =>
        sum + this.support.number(row.revenue),
      0,
    );
    return {
      currency: range.currency,
      items: rows.map((row: Record<string, unknown>) => ({
        ...row,
        revenue: this.support.number(row.revenue),
        payments: this.support.number(row.payments),
        percentage:
          total === 0
            ? 0
            : Math.round((this.support.number(row.revenue) / total) * 10000) /
              100,
      })),
    };
  }

  async recentActivity(query: PlatformActivityDto) {
    const range = this.support.resolve(query, DashboardPeriod.THIS_MONTH);
    const actions = [
      'BUSINESS_REGISTERED',
      'BUSINESS_REGISTRATION_SUBMITTED',
      'BUSINESS_APPROVED',
      'BUSINESS_REJECTED',
      'BUSINESS_SUSPENDED',
      'SUBSCRIPTION_PAYMENT_SUBMITTED',
      'SUBSCRIPTION_PAYMENT_APPROVED',
      'SUBSCRIPTION_PAYMENT_REJECTED',
      'SUBSCRIPTION_ACTIVATED',
      'SUBSCRIPTION_EXPIRED',
    ];
    const items = await this.db.query(
      `SELECT a.id,a.action,a.entity_type "entityType",a.entity_id "entityId",
        a.outcome,a.severity,a.created_at "createdAt",
        b.id "businessId",b.name "businessName"
       FROM audit_logs a LEFT JOIN businesses b ON b.id=a.business_id
       WHERE a.action=ANY($1::varchar[]) AND a.created_at >= $2 AND a.created_at < $3
       ORDER BY a.created_at DESC LIMIT $4`,
      [actions, range.from, range.toExclusive, query.limit],
    );
    return { items, limit: query.limit };
  }

  async attentionItems() {
    const [businesses, payments, trials, subscriptions, failed] =
      await Promise.all([
        this.db.query(
          `SELECT id,name,email,created_at "createdAt",count(*) OVER()::int total
           FROM businesses WHERE deleted_at IS NULL AND status='PENDING_APPROVAL'
           ORDER BY created_at LIMIT 5`,
        ),
        this.db.query(
          `SELECT ps.id,ps.business_id "businessId",b.name "businessName",ps.amount,ps.currency,
            ps.submitted_at "submittedAt",count(*) OVER()::int total
           FROM subscription_payment_submissions ps JOIN businesses b ON b.id=ps.business_id
           WHERE ps.status='PENDING_APPROVAL' ORDER BY ps.submitted_at LIMIT 5`,
        ),
        this.db.query(
          `SELECT s.id,s.business_id "businessId",b.name "businessName",s.trial_ends_at "expiresAt",
            count(*) OVER()::int total
           FROM subscriptions s JOIN businesses b ON b.id=s.business_id
           WHERE s.status='TRIAL_ACTIVE' AND s.trial_ends_at>now()
             AND s.trial_ends_at<=now()+interval '7 days'
           ORDER BY s.trial_ends_at LIMIT 5`,
        ),
        this.db.query(
          `SELECT s.id,s.business_id "businessId",b.name "businessName",s.expires_at "expiresAt",
            count(*) OVER()::int total
           FROM subscriptions s JOIN businesses b ON b.id=s.business_id
           WHERE s.status='ACTIVE' AND s.expires_at>now()
             AND s.expires_at<=now()+interval '7 days'
           ORDER BY s.expires_at LIMIT 5`,
        ),
        this.db.query(
          `SELECT d.id,n.title,n.event_type "eventType",d.attempts,d.updated_at "updatedAt",
            count(*) OVER()::int total
           FROM notification_deliveries d JOIN notifications n ON n.id=d.notification_id
           WHERE d.status='FAILED' ORDER BY d.updated_at DESC LIMIT 5`,
        ),
      ]);
    return {
      businessesPendingApproval: this.limited(businesses),
      paymentsPendingApproval: this.limited(payments, ['amount']),
      trialsExpiringSoon: this.limited(trials),
      subscriptionsExpiringSoon: this.limited(subscriptions),
      failedNotifications: this.limited(failed),
    };
  }

  private limited(rows: Array<Record<string, unknown>>, numeric: string[] = []) {
    return {
      total: this.support.number(rows[0]?.total),
      items: rows.map(({ total: _total, ...row }) => {
        for (const key of numeric) row[key] = this.support.number(row[key]);
        return row;
      }),
    };
  }

  private grouping(groupBy: DashboardGroupBy) {
    const groups = {
      [DashboardGroupBy.HOUR]: { unit: 'hour', format: 'YYYY-MM-DD HH24:00', interval: '1 hour' },
      [DashboardGroupBy.DAY]: { unit: 'day', format: 'YYYY-MM-DD', interval: '1 day' },
      [DashboardGroupBy.WEEK]: { unit: 'week', format: 'IYYY-"W"IW', interval: '1 week' },
      [DashboardGroupBy.MONTH]: { unit: 'month', format: 'YYYY-MM', interval: '1 month' },
      [DashboardGroupBy.YEAR]: { unit: 'year', format: 'YYYY', interval: '1 year' },
    } as const;
    return groups[groupBy];
  }
}
