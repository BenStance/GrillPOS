import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { DataSource } from 'typeorm';
import { AuditService } from '../audit/audit.service.js';
import {
  PlatformBroadcastDto,
  PlatformAuditQueryDto,
  PlatformUsersQueryDto,
  PlatformUserStatusFilter,
  PlatformUserUpdateDto,
  PlatformRoleUpdateDto,
} from './dto/platform.dto.js';

@Injectable()
export class PlatformService {
  constructor(
    private readonly db: DataSource,
    private readonly audit: AuditService,
  ) {}

  async dashboard() {
    const [businesses, users, subscriptions, payments] = await Promise.all([
      this.db.query(
        `SELECT count(*)::int total,
          count(*) FILTER (WHERE status='PENDING_APPROVAL')::int "pendingApproval",
          count(*) FILTER (WHERE status='APPROVED')::int approved,
          count(*) FILTER (WHERE status='SUSPENDED')::int suspended
         FROM businesses WHERE deleted_at IS NULL`,
      ),
      this.db.query(
        `SELECT count(*)::int total,
          count(*) FILTER (WHERE is_active=true)::int active,
          count(*) FILTER (WHERE platform_role='PLATFORM_ADMIN')::int "platformAdmins"
         FROM users`,
      ),
      this.db.query(
        `SELECT count(*) FILTER (WHERE status IN ('TRIAL_ACTIVE','ACTIVE'))::int active,
          count(*) FILTER (WHERE status='TRIAL_ACTIVE')::int trials,
          count(*) FILTER (WHERE status IN ('TRIAL_EXPIRED','EXPIRED','SUSPENDED','REJECTED'))::int "requiresAttention"
         FROM subscriptions`,
      ),
      this.db.query(
        `SELECT count(*) FILTER (WHERE status='PENDING_APPROVAL')::int pending,
          coalesce(sum(amount) FILTER (WHERE status='APPROVED'),0)::numeric approved
         FROM subscription_payment_submissions`,
      ),
    ]);
    return {
      businesses: businesses[0],
      users: users[0],
      subscriptions: subscriptions[0],
      payments: payments[0],
    };
  }

  async users(query: PlatformUsersQueryDto) {
    const conditions: string[] = [];
    const parameters: unknown[] = [];
    if (query.search?.trim()) {
      parameters.push(`%${query.search.trim()}%`);
      conditions.push(
        `(u.first_name ILIKE $${parameters.length} OR u.last_name ILIKE $${parameters.length} OR u.email ILIKE $${parameters.length} OR u.phone ILIKE $${parameters.length})`,
      );
    }
    if (query.businessId) {
      parameters.push(query.businessId);
      conditions.push(
        `EXISTS(SELECT 1 FROM business_users scoped_bu WHERE scoped_bu.user_id=u.id AND scoped_bu.business_id=$${parameters.length})`,
      );
    }
    if (query.status !== PlatformUserStatusFilter.ALL) {
      parameters.push(query.status === PlatformUserStatusFilter.ACTIVE);
      conditions.push(`u.is_active=$${parameters.length}`);
    }
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const countParameters = [...parameters];
    parameters.push(query.limit, (query.page - 1) * query.limit);
    const [items, count] = await Promise.all([
      this.db.query(
        `SELECT u.id,u.first_name "firstName",u.last_name "lastName",u.email,u.phone,
          u.platform_role "platformRole",u.is_active "isActive",
          u.email_verified_at "emailVerifiedAt",u.last_login_at "lastLoginAt",u.created_at "createdAt",
          coalesce(jsonb_agg(DISTINCT jsonb_build_object(
            'businessId',b.id,'businessName',b.name,'businessStatus',b.status,
            'isOwner',bu.is_owner,'membershipActive',bu.is_active
          )) FILTER (WHERE b.id IS NOT NULL),'[]'::jsonb) businesses
         FROM users u
         LEFT JOIN business_users bu ON bu.user_id=u.id
         LEFT JOIN businesses b ON b.id=bu.business_id AND b.deleted_at IS NULL
         ${where}
         GROUP BY u.id
         ORDER BY u.created_at DESC
         LIMIT $${parameters.length - 1} OFFSET $${parameters.length}`,
        parameters,
      ),
      this.db.query(
        `SELECT count(*)::int total FROM users u ${where}`,
        countParameters,
      ),
    ]);
    return {
      items,
      meta: {
        page: query.page,
        limit: query.limit,
        total: count[0]?.total ?? 0,
        totalPages: Math.ceil((count[0]?.total ?? 0) / query.limit),
      },
    };
  }

  async user(id: string) {
    const [row] = await this.db.query(
      `SELECT u.id,u.first_name "firstName",u.last_name "lastName",u.email,u.phone,
        u.platform_role "platformRole",u.is_active "isActive",
        u.email_verified_at "emailVerifiedAt",u.last_login_at "lastLoginAt",u.created_at "createdAt",
        coalesce(jsonb_agg(DISTINCT jsonb_build_object(
          'businessId',b.id,'businessName',b.name,'businessStatus',b.status,
          'isOwner',bu.is_owner,'membershipActive',bu.is_active
        )) FILTER (WHERE b.id IS NOT NULL),'[]'::jsonb) businesses
       FROM users u
       LEFT JOIN business_users bu ON bu.user_id=u.id
       LEFT JOIN businesses b ON b.id=bu.business_id AND b.deleted_at IS NULL
       WHERE u.id=$1 GROUP BY u.id`,
      [id],
    );
    if (!row) throw new NotFoundException('User not found');
    return row;
  }

  async updateUser(
    actorId: string,
    id: string,
    dto: PlatformUserUpdateDto,
  ) {
    const current = await this.user(id);
    const [updated] = await this.db.query(
      `UPDATE users
       SET first_name=$2,last_name=$3,phone=$4,updated_at=now()
       WHERE id=$1 RETURNING id`,
      [
        id,
        dto.firstName.trim(),
        dto.lastName.trim(),
        dto.phone?.trim() || null,
      ],
    );
    if (!updated) throw new NotFoundException('User not found');
    await this.audit.record({
      userId: actorId,
      action: 'PLATFORM_USER_UPDATED',
      module: 'Platform',
      entityType: 'User',
      entityId: id,
      eventCategory: 'SECURITY',
      oldValues: {
        firstName: current.firstName,
        lastName: current.lastName,
        phone: current.phone,
      },
      newValues: {
        firstName: dto.firstName.trim(),
        lastName: dto.lastName.trim(),
        phone: dto.phone?.trim() || null,
      },
    });
    return this.user(id);
  }

  async setUserStatus(actorId: string, id: string, isActive: boolean) {
    if (actorId === id && !isActive)
      throw new ForbiddenException(
        'Platform administrators cannot deactivate their own account',
      );
    const target = await this.db.transaction(async (manager) => {
      await manager.query(
        `SELECT pg_advisory_xact_lock(hashtext('platform-user-status'))`,
      );
      const [lockedTarget] = await manager.query(
        `SELECT id,email,is_active "isActive",platform_role "platformRole" FROM users WHERE id=$1 FOR UPDATE`,
        [id],
      );
      if (!lockedTarget) throw new NotFoundException('User not found');
      if (lockedTarget.isActive === isActive) return lockedTarget;
      if (!isActive && lockedTarget.platformRole === 'PLATFORM_ADMIN') {
        const [{ total }] = await manager.query(
          `SELECT count(*)::int total FROM users WHERE platform_role='PLATFORM_ADMIN' AND is_active=true`,
        );
        if (Number(total) <= 1)
          throw new BadRequestException(
            'The last active platform administrator cannot be deactivated',
          );
      }
      if (!isActive) {
        const orphanedBusinesses = await manager.query(
          `SELECT b.name
           FROM business_users target_membership
           JOIN businesses b ON b.id=target_membership.business_id
           WHERE target_membership.user_id=$1
             AND target_membership.is_owner=true
             AND target_membership.is_active=true
             AND NOT EXISTS(
               SELECT 1 FROM business_users another
               JOIN users another_user ON another_user.id=another.user_id AND another_user.is_active=true
               WHERE another.business_id=target_membership.business_id
                 AND another.user_id<>$1
                 AND another.is_owner=true
                 AND another.is_active=true
             )
           LIMIT 1`,
          [id],
        );
        if (orphanedBusinesses[0])
          throw new BadRequestException(
            `Cannot deactivate the only active owner of ${orphanedBusinesses[0].name}`,
          );
      }
      await manager.query(
        `UPDATE users SET is_active=$2,updated_at=now() WHERE id=$1`,
        [id, isActive],
      );
      if (!isActive)
        await manager.query(
          `UPDATE refresh_tokens SET revoked_at=coalesce(revoked_at,now()) WHERE user_id=$1`,
          [id],
        );
      return lockedTarget;
    });
    await this.audit.record({
      userId: actorId,
      action: isActive
        ? 'PLATFORM_USER_ACTIVATED'
        : 'PLATFORM_USER_DEACTIVATED',
      module: 'Platform',
      entityType: 'User',
      entityId: id,
      eventCategory: 'SECURITY',
      severity: isActive ? 'INFO' : 'WARNING',
      oldValues: { isActive: target.isActive },
      newValues: { isActive },
    });
    return this.user(id);
  }

  async broadcast(actorId: string, dto: PlatformBroadcastDto) {
    if (dto.businessIds?.length) {
      const [{ total }] = await this.db.query(
        `SELECT count(*)::int total FROM businesses WHERE id=ANY($1::uuid[]) AND deleted_at IS NULL`,
        [dto.businessIds],
      );
      if (Number(total) !== dto.businessIds.length)
        throw new BadRequestException('One or more businesses are invalid');
    }

    const broadcastId = randomUUID();
    const rows = await this.db.query(
      `INSERT INTO notifications(
        business_id,branch_id,user_id,event_type,severity,title,message,
        reference_type,reference_id,action_url,deduplication_key
       )
       SELECT bu.business_id,NULL,u.id,'PLATFORM_BROADCAST','INFO',$1,$2,
         'PlatformBroadcast',$3,$4,$5 || ':' || bu.business_id || ':' || u.id
       FROM business_users bu
       JOIN users u ON u.id=bu.user_id AND u.is_active=true
       JOIN businesses b ON b.id=bu.business_id AND b.deleted_at IS NULL
       WHERE bu.is_active=true
         AND ($6::text='ALL_USERS' OR bu.is_owner=true)
         AND ($7::uuid[] IS NULL OR bu.business_id=ANY($7::uuid[]))
       ON CONFLICT DO NOTHING
       RETURNING id`,
      [
        dto.title.trim(),
        dto.message.trim(),
        broadcastId,
        dto.actionUrl?.trim() || null,
        `platform-broadcast:${broadcastId}`,
        dto.audience,
        dto.businessIds?.length ? dto.businessIds : null,
      ],
    );
    await this.audit.record({
      userId: actorId,
      action: 'PLATFORM_NOTIFICATION_BROADCAST',
      module: 'Platform',
      entityType: 'PlatformBroadcast',
      entityId: broadcastId,
      eventCategory: 'SYSTEM',
      newValues: {
        title: dto.title.trim(),
        audience: dto.audience,
        businessIds: dto.businessIds ?? [],
        recipientCount: rows.length,
      },
    });
    return { id: broadcastId, recipientCount: rows.length };
  }

  async roles() {
    return this.db.query(
      `SELECT r.id,r.business_id "businessId",b.name "businessName",r.code,r.name,r.description,
       r.is_system_role "isSystemRole",r.is_editable "isEditable",r.is_active "isActive",r.created_at "createdAt",r.updated_at "updatedAt",
       coalesce(jsonb_agg(jsonb_build_object('id',p.id,'code',p.code,'name',p.name,'module',p.module,'description',p.description,'scope',p.scope,'isActive',p.is_active,'createdAt',p.created_at) ORDER BY p.module,p.code) FILTER(WHERE p.id IS NOT NULL),'[]'::jsonb) permissions
       FROM roles r
       LEFT JOIN businesses b ON b.id=r.business_id AND b.deleted_at IS NULL
       LEFT JOIN role_permissions rp ON rp.role_id=r.id
       LEFT JOIN permissions p ON p.id=rp.permission_id
       WHERE r.business_id IS NULL OR b.id IS NOT NULL
       GROUP BY r.id,b.id ORDER BY b.name NULLS FIRST,r.name,r.code`,
    );
  }

  async role(id: string) {
    const item = (await this.roles()).find((role: { id: string }) => role.id === id);
    if (!item) throw new NotFoundException('Platform role not found');
    return item;
  }

  async updateRole(actorId: string, id: string, dto: PlatformRoleUpdateDto) {
    const current = await this.role(id);
    if (dto.name === undefined && dto.description === undefined)
      throw new BadRequestException('Provide a name or description to update');
    await this.db.query(
      `UPDATE roles SET name=COALESCE($2,name),description=CASE WHEN $3::boolean THEN $4 ELSE description END,
       updated_by=$5,updated_at=now() WHERE id=$1`,
      [
        id,
        dto.name?.trim() || null,
        dto.description !== undefined,
        dto.description?.trim() || null,
        actorId,
      ],
    );
    await this.audit.record({
      userId: actorId,
      businessId: current.businessId,
      action: 'PLATFORM_ROLE_UPDATED',
      module: 'Platform',
      entityType: 'Role',
      entityId: id,
      oldValues: { name: current.name, description: current.description },
      newValues: {
        name: dto.name ?? current.name,
        description:
          dto.description === undefined
            ? current.description
            : dto.description,
      },
    });
    return this.role(id);
  }

  async setRolePermissions(actorId: string, id: string, permissionIds: string[]) {
    const current = await this.role(id);
    if (current.code === 'OWNER')
      throw new ForbiddenException('Owner permissions are fixed to full business access');
    const uniqueIds = [...new Set(permissionIds)];
    const permissions: Array<{ id: string; code: string }> = uniqueIds.length
      ? await this.db.query(
          `SELECT id,code FROM permissions WHERE id=ANY($1::uuid[]) AND is_active=true
             AND (($2::uuid IS NULL AND scope='PLATFORM') OR ($2::uuid IS NOT NULL AND scope IN ('BUSINESS','BRANCH')))`,
          [uniqueIds, current.businessId],
        )
      : [];
    if (permissions.length !== uniqueIds.length)
      throw new BadRequestException(
        current.businessId
          ? 'Only active business or branch permissions may be assigned'
          : 'Only active platform permissions may be assigned',
      );
    const codes = new Set(permissions.map((permission) => permission.code));
    if (current.code === 'PLATFORM_ADMIN') {
      for (const required of [
        'platform.roles.view',
        'platform.roles.manage',
        'platform.permissions.view',
      ]) {
        if (!codes.has(required))
          throw new BadRequestException(
            `Protected platform role must retain ${required}`,
          );
      }
    }
    await this.db.transaction(async (manager) => {
      await manager.query(`DELETE FROM role_permissions WHERE role_id=$1`, [id]);
      if (uniqueIds.length) {
        await manager.query(
          `INSERT INTO role_permissions(role_id,permission_id,granted_by)
           SELECT $1,id,$3 FROM permissions WHERE id=ANY($2::uuid[])`,
          [id, uniqueIds, actorId],
        );
      }
      await manager.query(
        `UPDATE roles SET updated_by=$2,updated_at=now() WHERE id=$1`,
        [id, actorId],
      );
    });
    await this.audit.record({
      userId: actorId,
      businessId: current.businessId,
      action: 'PLATFORM_ROLE_PERMISSIONS_CHANGED',
      module: 'Platform',
      entityType: 'Role',
      entityId: id,
      oldValues: { permissionCodes: current.permissions.map((p: { code: string }) => p.code) },
      newValues: { permissionCodes: permissions.map((permission) => permission.code) },
    });
    return this.role(id);
  }

  permissions() {
    return this.db.query(
      `SELECT id,code,name,module,description,scope,is_active "isActive",created_at "createdAt",updated_at "updatedAt"
       FROM permissions ORDER BY scope,module,code`,
    );
  }

  async auditLogs(query: PlatformAuditQueryDto) {
    const where: string[] = [];
    const params: unknown[] = [];
    if (query.search?.trim()) { params.push(`%${query.search.trim()}%`); where.push(`(a.action ILIKE $${params.length} OR a.entity_type ILIKE $${params.length} OR a.entity_reference ILIKE $${params.length})`); }
    if (query.action?.trim()) { params.push(query.action.trim().toUpperCase()); where.push(`a.action=$${params.length}`); }
    if (query.businessId) { params.push(query.businessId); where.push(`a.business_id=$${params.length}`); }
    if (query.userId) { params.push(query.userId); where.push(`a.user_id=$${params.length}`); }
    const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const countParams = [...params];
    params.push(query.limit, (query.page - 1) * query.limit);
    const [items, count] = await Promise.all([
      this.db.query(`SELECT a.id,a.business_id "businessId",b.name "businessName",a.user_id "userId",concat_ws(' ',u.first_name,u.last_name) "userName",a.action,a.module,a.entity_type "entityType",a.entity_id "entityId",a.entity_reference "entityReference",a.event_category "eventCategory",a.outcome,a.severity,a.reason,a.created_at "createdAt" FROM audit_logs a LEFT JOIN businesses b ON b.id=a.business_id LEFT JOIN users u ON u.id=a.user_id ${clause} ORDER BY a.created_at DESC LIMIT $${params.length - 1} OFFSET $${params.length}`, params),
      this.db.query(`SELECT count(*)::int total FROM audit_logs a ${clause}`, countParams),
    ]);
    const total = Number(count[0]?.total ?? 0);
    return { items, meta: { page: query.page, limit: query.limit, total, totalPages: Math.ceil(total / query.limit) } };
  }

  async auditLog(id: string) {
    const [item] = await this.db.query(`SELECT a.id,a.business_id "businessId",b.name "businessName",a.user_id "userId",concat_ws(' ',u.first_name,u.last_name) "userName",a.action,a.module,a.entity_type "entityType",a.entity_id "entityId",a.entity_reference "entityReference",a.event_category "eventCategory",a.outcome,a.severity,a.reason,a.old_values "oldValues",a.new_values "newValues",a.metadata,a.request_id "requestId",a.correlation_id "correlationId",a.created_at "createdAt" FROM audit_logs a LEFT JOIN businesses b ON b.id=a.business_id LEFT JOIN users u ON u.id=a.user_id WHERE a.id=$1`, [id]);
    if (!item) throw new NotFoundException('Audit log not found');
    return item;
  }
}
