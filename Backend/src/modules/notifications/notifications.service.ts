import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import type { AuthUser } from '../../common/interfaces/auth-user.interface.js';
import { EmailService } from '../email/email.service.js';
import type { NotificationQueryDto } from './dto/notification.dto.js';

type PreferenceInput = {
  eventType?: unknown;
  inAppEnabled?: unknown;
  emailEnabled?: unknown;
};

@Injectable()
export class NotificationsService {
  constructor(
    private readonly db: DataSource,
    private readonly email: EmailService,
  ) {}

  private scope(user: AuthUser, platform: boolean, alias = 'n') {
    return platform
      ? { sql: `${alias}.user_id=$1`, values: [user.sub] }
      : {
          sql: `${alias}.business_id=$1 AND ${alias}.user_id=$2`,
          values: [user.businessId, user.sub],
        };
  }

  async inbox(user: AuthUser, query: NotificationQueryDto, platform = false) {
    const page = query.page ?? 1;
    const limit = Math.min(query.limit ?? 20, 100);
    const scope = this.scope(user, platform);
    const values: unknown[] = [...scope.values];
    const filters = [scope.sql, 'n.archived_at IS NULL'];

    if (query.search?.trim()) {
      values.push(`%${query.search.trim()}%`);
      filters.push(
        `(n.title ILIKE $${values.length} OR n.message ILIKE $${values.length})`,
      );
    }
    if (query.severity) {
      values.push(query.severity);
      filters.push(`n.severity=$${values.length}::notification_severity`);
    }
    if (query.unreadOnly) filters.push('n.read_at IS NULL');

    const where = filters.join(' AND ');
    const [{ total }] = await this.db.query(
      `SELECT count(*)::int total FROM notifications n WHERE ${where}`,
      values,
    );
    const listValues = [...values, limit, (page - 1) * limit];
    const items = await this.db.query(
      `SELECT n.id,n.business_id "businessId",n.branch_id "branchId",
              n.user_id "userId",n.event_type "eventType",n.severity,
              n.title,n.message,n.reference_type "referenceType",
              n.reference_id "referenceId",n.action_url "actionUrl",
              n.read_at "readAt",n.archived_at "archivedAt",
              n.created_at "createdAt",b.name "businessName"
       FROM notifications n
       LEFT JOIN businesses b ON b.id=n.business_id
       WHERE ${where}
       ORDER BY n.created_at DESC
       LIMIT $${listValues.length - 1} OFFSET $${listValues.length}`,
      listValues,
    );
    const count = Number(total);
    return {
      items,
      meta: { page, limit, total: count, totalPages: Math.ceil(count / limit) },
    };
  }

  async unread(user: AuthUser, platform = false) {
    const scope = this.scope(user, platform);
    const [{ count }] = await this.db.query(
      `SELECT count(*)::int count FROM notifications n
       WHERE ${scope.sql} AND n.archived_at IS NULL AND n.read_at IS NULL`,
      scope.values,
    );
    return { count: Number(count) };
  }

  async get(user: AuthUser, id: string, platform = false) {
    const scope = this.scope(user, platform);
    const values = [...scope.values, id];
    const [notification] = await this.db.query(
      `SELECT n.id,n.business_id "businessId",n.branch_id "branchId",
              n.user_id "userId",n.event_type "eventType",n.severity,
              n.title,n.message,n.reference_type "referenceType",
              n.reference_id "referenceId",n.action_url "actionUrl",
              n.read_at "readAt",n.archived_at "archivedAt",
              n.created_at "createdAt",b.name "businessName"
       FROM notifications n
       LEFT JOIN businesses b ON b.id=n.business_id
       WHERE ${scope.sql} AND n.id=$${values.length}`,
      values,
    );
    if (!notification) throw new NotFoundException('Notification not found');
    return notification;
  }

  async mark(user: AuthUser, id: string, archive = false, platform = false) {
    const scope = this.scope(user, platform);
    const values = [...scope.values, id];
    const [notification] = await this.db.query(
      `UPDATE notifications n
       SET ${archive ? 'archived_at=now()' : 'read_at=coalesce(read_at,now())'}
       WHERE ${scope.sql} AND n.id=$${values.length}
       RETURNING n.id,n.business_id "businessId",n.branch_id "branchId",
                 n.user_id "userId",n.event_type "eventType",n.severity,
                 n.title,n.message,n.reference_type "referenceType",
                 n.reference_id "referenceId",n.action_url "actionUrl",
                 n.read_at "readAt",n.archived_at "archivedAt",
                 n.created_at "createdAt"`,
      values,
    );
    if (!notification) throw new NotFoundException('Notification not found');
    return notification;
  }

  async readAll(user: AuthUser, platform = false) {
    const scope = this.scope(user, platform);
    const result = await this.db.query(
      `UPDATE notifications n SET read_at=coalesce(read_at,now())
       WHERE ${scope.sql} AND n.archived_at IS NULL AND n.read_at IS NULL
       RETURNING n.id`,
      scope.values,
    );
    return { updated: result.length };
  }

  preferences(user: AuthUser) {
    return this.db.query(
      `SELECT id,event_type "eventType",in_app_enabled "inAppEnabled",
              email_enabled "emailEnabled",created_at "createdAt",
              updated_at "updatedAt"
       FROM notification_preferences
       WHERE business_id=$1 AND user_id=$2 ORDER BY event_type`,
      [user.businessId, user.sub],
    );
  }

  async savePreferences(user: AuthUser, body: unknown) {
    const preferences = (body as { preferences?: unknown })?.preferences;
    if (!Array.isArray(preferences))
      throw new BadRequestException('preferences array is required');
    if (preferences.length > 100)
      throw new BadRequestException('A maximum of 100 preferences is allowed');
    for (const item of preferences as PreferenceInput[]) {
      if (
        typeof item.eventType !== 'string' ||
        !/^[A-Z0-9_]{2,100}$/.test(item.eventType)
      )
        throw new BadRequestException('Invalid preference event type');
      await this.db.query(
        `INSERT INTO notification_preferences(
           business_id,user_id,event_type,in_app_enabled,email_enabled
         ) VALUES($1,$2,$3,$4,$5)
         ON CONFLICT(business_id,user_id,event_type) DO UPDATE SET
           in_app_enabled=EXCLUDED.in_app_enabled,
           email_enabled=EXCLUDED.email_enabled,updated_at=now()`,
        [
          user.businessId,
          user.sub,
          item.eventType,
          item.inAppEnabled !== false,
          item.emailEnabled !== false,
        ],
      );
    }
    return this.preferences(user);
  }

  rules(businessId: string) {
    return this.db.query(
      `SELECT * FROM notification_rules WHERE business_id=$1 ORDER BY event_type,name`,
      [businessId],
    );
  }

  async getRule(businessId: string, id: string) {
    const [rule] = await this.db.query(
      `SELECT * FROM notification_rules WHERE business_id=$1 AND id=$2`,
      [businessId, id],
    );
    if (!rule) throw new NotFoundException('Notification rule not found');
    return rule;
  }

  createRule(businessId: string, body: unknown) {
    const dto = body as Record<string, unknown>;
    if (
      typeof dto.eventType !== 'string' ||
      typeof dto.name !== 'string' ||
      !['ROLE', 'USER', 'PERMISSION', 'DOCUMENT_PARTICIPANT'].includes(
        String(dto.recipientType),
      )
    )
      throw new BadRequestException('Invalid notification rule');
    return this.db
      .query(
        `INSERT INTO notification_rules(
           business_id,branch_id,event_type,name,severity,recipient_type,
           role_id,user_id,required_permission,in_app_enabled,email_enabled,
           threshold_config,cooldown_minutes
         ) VALUES($1,$2,$3,$4,$5::notification_severity,$6,$7,$8,$9,$10,$11,$12,$13)
         RETURNING *`,
        [
          businessId,
          dto.branchId ?? null,
          dto.eventType,
          dto.name,
          dto.severity ?? 'INFO',
          dto.recipientType,
          dto.roleId ?? null,
          dto.userId ?? null,
          dto.requiredPermission ?? null,
          dto.inAppEnabled !== false,
          dto.emailEnabled === true,
          dto.thresholdConfig ?? null,
          dto.cooldownMinutes ?? 0,
        ],
      )
      .then((rows) => rows[0]);
  }

  updateRule(businessId: string, id: string, body: unknown) {
    const dto = body as Record<string, unknown>;
    return this.db
      .query(
        `UPDATE notification_rules SET
           name=coalesce($3,name),in_app_enabled=coalesce($4,in_app_enabled),
           email_enabled=coalesce($5,email_enabled),
           cooldown_minutes=coalesce($6,cooldown_minutes),updated_at=now()
         WHERE business_id=$1 AND id=$2 RETURNING *`,
        [
          businessId,
          id,
          dto.name ?? null,
          dto.inAppEnabled ?? null,
          dto.emailEnabled ?? null,
          dto.cooldownMinutes ?? null,
        ],
      )
      .then((rows) => {
        if (!rows[0])
          throw new NotFoundException('Notification rule not found');
        return rows[0];
      });
  }

  ruleStatus(businessId: string, id: string, active: boolean) {
    return this.db
      .query(
        `UPDATE notification_rules SET is_active=$3,updated_at=now()
         WHERE business_id=$1 AND id=$2 RETURNING *`,
        [businessId, id, active],
      )
      .then((rows) => {
        if (!rows[0])
          throw new NotFoundException('Notification rule not found');
        return rows[0];
      });
  }

  emit(
    businessId: string | null,
    eventType: string,
    eventId: string,
    payload: unknown,
  ) {
    return this.db
      .query(
        `INSERT INTO notification_outbox(business_id,event_type,event_id,payload)
         VALUES($1,$2,$3,$4) ON CONFLICT(event_type,event_id) DO NOTHING
         RETURNING *`,
        [businessId, eventType, eventId, payload],
      )
      .then((rows) => rows[0] ?? null);
  }

  async process(limit = 20) {
    const rows = await this.db.transaction(async (manager) => {
      const queued = await manager.query(
        `SELECT * FROM notification_outbox
         WHERE status='PENDING' AND coalesce(next_attempt_at,now())<=now()
         ORDER BY created_at LIMIT $1 FOR UPDATE SKIP LOCKED`,
        [Math.min(limit, 100)],
      );
      if (queued.length)
        await manager.query(
          `UPDATE notification_outbox SET status='PROCESSING',attempts=attempts+1
           WHERE id=ANY($1::uuid[])`,
          [queued.map((item: { id: string }) => item.id)],
        );
      return queued;
    });

    for (const outbox of rows) {
      try {
        const rules = await this.db.query(
          `SELECT * FROM notification_rules
           WHERE business_id IS NOT DISTINCT FROM $1 AND event_type=$2 AND is_active=true`,
          [outbox.business_id, outbox.event_type],
        );
        for (const rule of rules) {
          let users: Array<{ id: string; email: string }> = [];
          if (rule.user_id)
            users = await this.db.query(
              `SELECT id,email FROM users WHERE id=$1 AND is_active=true`,
              [rule.user_id],
            );
          else if (rule.required_permission)
            users = await this.db.query(
              `SELECT DISTINCT u.id,u.email FROM users u
               JOIN business_users bu ON bu.user_id=u.id
               JOIN user_roles ur ON ur.business_user_id=bu.id
               JOIN role_permissions rp ON rp.role_id=ur.role_id
               JOIN permissions p ON p.id=rp.permission_id
               WHERE bu.business_id=$1 AND p.code=$2 AND u.is_active=true`,
              [outbox.business_id, rule.required_permission],
            );
          for (const user of users) {
            const key = `${outbox.event_type}:${outbox.event_id}:${user.id}`;
            const [notification] = await this.db.query(
              `INSERT INTO notifications(
                 business_id,branch_id,user_id,event_type,severity,title,message,
                 reference_type,reference_id,deduplication_key
               ) VALUES($1,$2,$3,$4,$5::notification_severity,$6,$7,$8,$9,$10)
               ON CONFLICT DO NOTHING RETURNING *`,
              [
                outbox.business_id,
                rule.branch_id,
                user.id,
                outbox.event_type,
                rule.severity,
                rule.name,
                String(
                  outbox.payload?.message ??
                    'Operational event requires attention',
                ),
                outbox.payload?.referenceType ?? null,
                outbox.payload?.referenceId ?? null,
                key,
              ],
            );
            if (notification && rule.email_enabled) {
              const message = String(outbox.payload?.message ?? rule.name);
              const delivered = await this.email.send(user.email, {
                subject: rule.name,
                text: message,
                html: `<p>${message.replace(/[&<>"']/g, '')}</p>`,
              });
              await this.db.query(
                `INSERT INTO notification_deliveries(
                   notification_id,channel,recipient_address,status,attempts,sent_at
                 ) VALUES($1,'EMAIL',$2,$3,1,
                   CASE WHEN $3='SENT' THEN now() ELSE NULL END)`,
                [notification.id, user.email, delivered ? 'SENT' : 'FAILED'],
              );
            }
          }
        }
        await this.db.query(
          `UPDATE notification_outbox SET status='COMPLETED',processed_at=now()
           WHERE id=$1`,
          [outbox.id],
        );
      } catch (error) {
        await this.db.query(
          `UPDATE notification_outbox SET
             status=CASE WHEN attempts>=5 THEN 'FAILED' ELSE 'PENDING' END,
             last_error=$2,next_attempt_at=now()+interval '5 minutes'
           WHERE id=$1`,
          [outbox.id, String(error).slice(0, 500)],
        );
      }
    }
    return { processed: rows.length };
  }

  deliveries(businessId: string) {
    return this.db.query(
      `SELECT d.*,n.business_id,n.event_type FROM notification_deliveries d
       JOIN notifications n ON n.id=d.notification_id
       WHERE n.business_id=$1 ORDER BY d.created_at DESC LIMIT 100`,
      [businessId],
    );
  }

  retry(businessId: string, id: string) {
    return this.db
      .query(
        `UPDATE notification_deliveries d
         SET status='PENDING',attempts=0,last_error=NULL,updated_at=now()
         FROM notifications n
         WHERE d.id=$2 AND n.id=d.notification_id AND n.business_id=$1
         RETURNING d.*`,
        [businessId, id],
      )
      .then((rows) => {
        if (!rows[0]) throw new NotFoundException('Delivery not found');
        return rows[0];
      });
  }
}
