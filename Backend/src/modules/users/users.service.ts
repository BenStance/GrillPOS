import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import type { AuthUser } from '../../common/interfaces/auth-user.interface.js';
import { AuditService } from '../audit/audit.service.js';
import type {
  UpdateUserDto,
  UserQueryDto,
} from './dto/user-access.dto.js';
@Injectable()
export class UsersService {
  constructor(
    private db: DataSource,
    private audit: AuditService,
  ) {}
  async list(b: string, query: UserQueryDto) {
    const page = query.page ?? 1;
    const limit = Math.min(query.limit ?? 20, 100);
    const search = query.search?.trim() || null;
    const active =
      query.status === 'ACTIVE'
        ? true
        : query.status === 'INACTIVE'
          ? false
          : null;
    const where = `bu.business_id=$1
      AND ($2::text IS NULL OR u.first_name ILIKE '%'||$2||'%' OR u.last_name ILIKE '%'||$2||'%' OR u.email ILIKE '%'||$2||'%' OR COALESCE(u.phone,'') ILIKE '%'||$2||'%')
      AND ($3::boolean IS NULL OR bu.is_active=$3)`;
    const [items, totalRows] = await Promise.all([
      this.db.query(
        `SELECT u.id,u.first_name "firstName",u.last_name "lastName",u.email,u.phone,
          u.email_verified_at "emailVerifiedAt",u.last_login_at "lastLoginAt",
          bu.id "membershipId",bu.is_owner "isOwner",bu.is_active "isActive",
          bu.default_branch_id "defaultBranchId",bu.joined_at "joinedAt",
          COALESCE((SELECT json_agg(json_build_object('roleId',r.id,'code',r.code,'name',r.name,'branchId',ur.branch_id) ORDER BY r.name)
            FROM user_roles ur JOIN roles r ON r.id=ur.role_id
            WHERE ur.business_user_id=bu.id AND ur.is_active=true),'[]') roles
         FROM business_users bu JOIN users u ON u.id=bu.user_id
         WHERE ${where}
         ORDER BY u.first_name,u.last_name,u.id LIMIT $4 OFFSET $5`,
        [b, search, active, limit, (page - 1) * limit],
      ),
      this.db.query(
        `SELECT count(*)::int total FROM business_users bu JOIN users u ON u.id=bu.user_id WHERE ${where}`,
        [b, search, active],
      ),
    ]);
    const total = Number(totalRows[0]?.total ?? 0);
    return {
      items,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }
  async get(b: string, id: string) {
    const rows = await this.db.query(
      `SELECT u.id,u.first_name "firstName",u.last_name "lastName",u.email,u.phone,
        u.email_verified_at "emailVerifiedAt",u.last_login_at "lastLoginAt",u.created_at "createdAt",
        bu.id "membershipId",bu.is_owner "isOwner",bu.is_active "isActive",
        bu.default_branch_id "defaultBranchId",bu.joined_at "joinedAt",
        COALESCE((SELECT json_agg(json_build_object('branchId',bub.branch_id,'name',br.name,'code',br.code,'isDefault',bub.is_default,'isActive',bub.is_active) ORDER BY bub.is_default DESC,br.name) FROM business_user_branches bub JOIN branches br ON br.id=bub.branch_id WHERE bub.business_user_id=bu.id),'[]') branches,
        COALESCE((SELECT json_agg(json_build_object('roleId',ur.role_id,'code',r.code,'name',r.name,'branchId',ur.branch_id) ORDER BY r.name) FROM user_roles ur JOIN roles r ON r.id=ur.role_id WHERE ur.business_user_id=bu.id AND ur.is_active=true),'[]') roles
       FROM business_users bu JOIN users u ON u.id=bu.user_id WHERE bu.business_id=$1 AND u.id=$2`,
      [b, id],
    );
    if (!rows[0]) throw new NotFoundException('User not found');
    return rows[0];
  }
  async getRoles(b: string, id: string) {
    return (await this.get(b, id)).roles;
  }
  async getBranches(b: string, id: string) {
    return (await this.get(b, id)).branches;
  }
  async update(actor: AuthUser, b: string, id: string, dto: UpdateUserDto) {
    await this.get(b, id);
    const [identity] = await this.db.query(
      `SELECT u.platform_role "platformRole",
        (SELECT count(*)::int FROM business_users WHERE user_id=u.id) memberships
       FROM users u WHERE u.id=$1`,
      [id],
    );
    if (identity?.platformRole === 'PLATFORM_ADMIN' && actor.sub !== id)
      throw new ForbiddenException(
        'Platform administrator profiles cannot be edited by a business',
      );
    if (Number(identity?.memberships ?? 0) > 1 && actor.sub !== id)
      throw new ForbiddenException(
        'A user shared by multiple businesses must update their own profile',
      );
    const [updated] = await this.db.query(
      `UPDATE users SET first_name=$3,last_name=$4,phone=$5,updated_at=now()
       WHERE id=$2 AND EXISTS(SELECT 1 FROM business_users WHERE business_id=$1 AND user_id=$2)
       RETURNING id`,
      [b, id, dto.firstName.trim(), dto.lastName.trim(), dto.phone?.trim() || null],
    );
    if (!updated) throw new NotFoundException('User not found');
    await this.audit.record({
      businessId: b,
      userId: actor.sub,
      action: 'USER_PROFILE_UPDATED',
      entityType: 'User',
      entityId: id,
    });
    return this.get(b, id);
  }
  async status(actor: AuthUser, b: string, id: string, active: boolean) {
    const target = await this.get(b, id);
    if (!active && actor.sub === id)
      throw new BadRequestException('Users cannot deactivate themselves');
    if (!active && target.isOwner) {
      const n = await this.db.query(
        `SELECT count(*)::int n FROM business_users WHERE business_id=$1 AND is_owner=true AND is_active=true`,
        [b],
      );
      if (n[0].n <= 1)
        throw new BadRequestException(
          'Last active owner cannot be deactivated',
        );
    }
    await this.db.query(
      `UPDATE business_users SET is_active=$3,updated_at=now() WHERE business_id=$1 AND user_id=$2`,
      [b, id, active],
    );
    await this.audit.record({
      businessId: b,
      userId: actor.sub,
      action: active ? 'USER_ACTIVATED' : 'USER_DEACTIVATED',
      entityType: 'User',
      entityId: id,
    });
    return this.get(b, id);
  }
  async branches(
    actor: AuthUser,
    b: string,
    id: string,
    branchIds: string[],
    defaultId: string,
  ) {
    const target = await this.get(b, id);
    const valid = await this.db.query(
      `SELECT id FROM branches WHERE business_id=$1 AND id=ANY($2::uuid[]) AND status='ACTIVE'`,
      [b, branchIds],
    );
    if (valid.length !== branchIds.length || !branchIds.includes(defaultId))
      throw new BadRequestException('Invalid Branch assignment');
    await this.db.transaction(async (m) => {
      // A single-branch transfer moves the existing branch-scoped role with
      // the employee. Multi-branch assignments retain their explicit scopes.
      const previousBranches = await m.query(
        'SELECT branch_id FROM business_user_branches WHERE business_user_id=$1 AND is_active=true FOR UPDATE',
        [target.membershipId],
      );
      if (previousBranches.length === 1 && branchIds.length === 1 &&
          previousBranches[0].branch_id !== defaultId) {
        await m.query(
          'UPDATE user_roles SET branch_id=$3 WHERE business_user_id=$1 AND branch_id=$2 AND is_active=true AND revoked_at IS NULL',
          [target.membershipId, previousBranches[0].branch_id, defaultId],
        );
      }
      await m.query(
        `DELETE FROM business_user_branches WHERE business_user_id=$1`,
        [target.membershipId],
      );
      for (const br of branchIds)
        await m.query(
          `INSERT INTO business_user_branches(business_user_id,branch_id,is_default,assigned_by) VALUES($1,$2,$3,$4)`,
          [target.membershipId, br, br === defaultId, actor.sub],
        );
      await m.query(
        `UPDATE business_users SET default_branch_id=$2 WHERE id=$1`,
        [target.membershipId, defaultId],
      );
    });
    await this.audit.record({
      businessId: b,
      userId: actor.sub,
      action: 'USER_BRANCHES_CHANGED',
      entityType: 'User',
      entityId: id,
    });
    return this.get(b, id);
  }
  async roles(
    actor: AuthUser,
    b: string,
    id: string,
    assignments: { roleId: string; branchId?: string | null }[],
  ) {
    if (actor.sub === id)
      throw new ForbiddenException('Users cannot change their own roles');
    const target = await this.get(b, id);
    const uniqueAssignments = new Set(
      assignments.map((a) => `${a.roleId}:${a.branchId ?? 'ALL'}`),
    );
    if (uniqueAssignments.size !== assignments.length)
      throw new BadRequestException('Duplicate role assignment');
    const roleIds = [...new Set(assignments.map((a) => a.roleId))];
    const branchIds = [
      ...new Set(
        assignments
          .map((a) => a.branchId)
          .filter((id): id is string => Boolean(id)),
      ),
    ];
    const [validRoles, validBranches, actorOwnerRows] = await Promise.all([
      roleIds.length
        ? this.db.query(
            `SELECT id,code FROM roles WHERE business_id=$1 AND is_active=true AND id=ANY($2::uuid[])`,
            [b, roleIds],
          )
        : [],
      branchIds.length
        ? this.db.query(
            `SELECT id FROM branches WHERE business_id=$1 AND status='ACTIVE' AND deleted_at IS NULL AND id=ANY($2::uuid[])`,
            [b, branchIds],
          )
        : [],
      this.db.query(
        `SELECT 1 FROM business_users bu
         JOIN user_roles ur ON ur.business_user_id=bu.id AND ur.is_active=true AND ur.revoked_at IS NULL
         JOIN roles r ON r.id=ur.role_id AND r.business_id=bu.business_id AND r.is_active=true
         WHERE bu.business_id=$1 AND bu.user_id=$2 AND bu.is_active=true AND r.code='OWNER' LIMIT 1`,
        [b, actor.sub],
      ),
    ]);
    if (validRoles.length !== roleIds.length)
      throw new BadRequestException('Invalid role assignment');
    if (validBranches.length !== branchIds.length)
      throw new BadRequestException('Invalid role branch assignment');
    const ownerRequested = validRoles.some(
      (role: { code: string }) => role.code === 'OWNER',
    );
    if (ownerRequested !== Boolean(target.isOwner) && !actorOwnerRows.length)
      throw new ForbiddenException(
        'Only an owner can grant or remove the Owner role',
      );
    if (!actorOwnerRows.length && roleIds.length) {
      const actorPermissions: Array<{ id: string }> = await this.db.query(
        `SELECT DISTINCT p.id FROM business_users bu
         JOIN user_roles ur ON ur.business_user_id=bu.id AND ur.is_active=true AND ur.revoked_at IS NULL
         JOIN roles r ON r.id=ur.role_id AND r.business_id=bu.business_id AND r.is_active=true
         JOIN role_permissions rp ON rp.role_id=r.id
         JOIN permissions p ON p.id=rp.permission_id AND p.is_active=true
         WHERE bu.business_id=$1 AND bu.user_id=$2 AND bu.is_active=true
           AND (ur.branch_id IS NULL OR ur.branch_id=$3)`,
        [b, actor.sub, actor.branchId ?? null],
      );
      const requestedPermissions: Array<{ id: string }> = await this.db.query(
        `SELECT DISTINCT rp.permission_id id FROM role_permissions rp
         JOIN roles r ON r.id=rp.role_id
         JOIN permissions p ON p.id=rp.permission_id AND p.is_active=true
         WHERE r.business_id=$1 AND r.id=ANY($2::uuid[]) AND r.is_active=true`,
        [b, roleIds],
      );
      const allowedIds = new Set(actorPermissions.map((permission) => permission.id));
      if (requestedPermissions.some((permission) => !allowedIds.has(permission.id)))
        throw new ForbiddenException(
          'Users cannot assign roles containing permissions they do not have',
        );
    }
    if (target.isOwner && !ownerRequested) {
      const owners = await this.db.query(
        `SELECT count(DISTINCT bu.id)::int n FROM business_users bu
         JOIN user_roles ur ON ur.business_user_id=bu.id AND ur.is_active=true AND ur.revoked_at IS NULL
         JOIN roles r ON r.id=ur.role_id AND r.business_id=bu.business_id AND r.is_active=true
         WHERE bu.business_id=$1 AND bu.is_active=true AND r.code='OWNER'`,
        [b],
      );
      if (Number(owners[0]?.n ?? 0) <= 1)
        throw new BadRequestException('Last active owner role cannot be removed');
    }
    await this.db.transaction(async (m) => {
      await m.query(
        `UPDATE user_roles SET is_active=false,revoked_at=now() WHERE business_user_id=$1 AND is_active=true`,
        [target.membershipId],
      );
      for (const a of assignments)
        await m.query(
          `INSERT INTO user_roles(business_user_id,role_id,branch_id,assigned_by) VALUES($1,$2,$3,$4)`,
          [target.membershipId, a.roleId, a.branchId ?? null, actor.sub],
        );
      await m.query(
        `UPDATE business_users SET is_owner=$2,updated_at=now() WHERE id=$1`,
        [target.membershipId, ownerRequested],
      );
    });
    await this.audit.record({
      businessId: b,
      userId: actor.sub,
      action: 'USER_ROLES_CHANGED',
      entityType: 'User',
      entityId: id,
    });
    return this.get(b, id);
  }
}
