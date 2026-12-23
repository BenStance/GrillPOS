import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import { AuditService } from '../audit/audit.service.js';
import {
  Permission,
  PermissionScope,
} from '../permissions/entities/permission.entity.js';
import type { RoleDto, UpdateRoleDto } from './dto/role.dto.js';
import { Role, RolePermission } from './entities/role.entities.js';
const code = (v: string) => v.trim().toUpperCase().replace(/[ -]+/g, '_');
@Injectable()
export class RolesService {
  constructor(
    private db: DataSource,
    @InjectRepository(Role) private roles: Repository<Role>,
    @InjectRepository(Permission) private permissions: Repository<Permission>,
    private audit: AuditService,
  ) {}
  list(businessId: string) {
    return this.roles.find({ where: { businessId }, order: { name: 'ASC' } });
  }
  async get(businessId: string, id: string) {
    const r = await this.roles.findOneBy({ businessId, id });
    if (!r) throw new NotFoundException('Role not found');
    const permissions = await this.db.query(
      `SELECT p.id,p.code,p.name,p.module,p.description,p.scope,
        p.is_active "isActive",p.created_at "createdAt",p.updated_at "updatedAt"
       FROM permissions p JOIN role_permissions rp ON rp.permission_id=p.id
       WHERE rp.role_id=$1 ORDER BY p.code`,
      [id],
    );
    return { ...r, permissions };
  }
  async getPermissions(businessId: string, id: string) {
    return (await this.get(businessId, id)).permissions;
  }
  async create(
    userId: string,
    businessId: string,
    dto: RoleDto,
    branchId?: string | null,
  ) {
    if (await this.roles.existsBy({ businessId, code: code(dto.code) }))
      throw new ConflictException('Role code already exists');
    return this.db
      .transaction(async (m) => {
        const role = await m.getRepository(Role).save(
          m.getRepository(Role).create({
            ...dto,
            businessId,
            code: code(dto.code),
            createdBy: userId,
            updatedBy: userId,
          }),
        );
        await this.sync(m, userId, role, dto.permissionIds, branchId);
        return role;
      })
      .then(async (r) => {
        await this.audit.record({
          businessId,
          userId,
          action: 'ROLE_CREATED',
          entityType: 'Role',
          entityId: r.id,
        });
        return this.get(businessId, r.id);
      });
  }
  async update(
    userId: string,
    businessId: string,
    id: string,
    dto: RoleDto,
    branchId?: string | null,
  ) {
    const role = await this.roles.findOneBy({ businessId, id });
    if (!role) throw new NotFoundException('Role not found');
    if (role.isSystemRole && !role.isEditable)
      throw new ForbiddenException('System role is not editable');
    if (role.isSystemRole) await this.assertOwner(userId, businessId);
    return this.db
      .transaction(async (m) => {
        Object.assign(role, {
          name: dto.name,
          description: dto.description ?? null,
          updatedBy: userId,
        });
        await m.getRepository(Role).save(role);
        await this.sync(m, userId, role, dto.permissionIds, branchId);
      })
      .then(() => this.get(businessId, id));
  }
  async patch(
    userId: string,
    businessId: string,
    id: string,
    dto: UpdateRoleDto,
  ) {
    const role = await this.roles.findOneBy({ businessId, id });
    if (!role) throw new NotFoundException('Role not found');
    if (role.isSystemRole) {
      await this.assertOwner(userId, businessId);
    }
    if (dto.name !== undefined) role.name = dto.name.trim();
    if (dto.description !== undefined)
      role.description = dto.description.trim() || null;
    role.updatedBy = userId;
    await this.roles.save(role);
    await this.audit.record({
      businessId,
      userId,
      action: 'ROLE_UPDATED',
      entityType: 'Role',
      entityId: id,
    });
    return this.get(businessId, id);
  }
  async setPermissions(
    userId: string,
    businessId: string,
    id: string,
    ids: string[],
    branchId?: string | null,
  ) {
    const role = await this.roles.findOneBy({ businessId, id, isActive: true });
    if (!role) throw new NotFoundException('Role not found');
    if (role.code === 'OWNER')
      throw new ForbiddenException('Owner permissions are fixed');
    if (role.isSystemRole) await this.assertOwner(userId, businessId);
    await this.db.transaction((m) =>
      this.sync(m, userId, role, ids, branchId),
    );
    await this.audit.record({
      businessId,
      userId,
      action: 'ROLE_PERMISSIONS_CHANGED',
      entityType: 'Role',
      entityId: id,
    });
    return this.get(businessId, id);
  }
  private async sync(
    m: any,
    userId: string,
    role: Role,
    ids: string[],
    branchId?: string | null,
  ) {
    const unique = [...new Set(ids)];
    const perms = unique.length
      ? await m
          .getRepository(Permission)
          .findBy({ id: In(unique), isActive: true })
      : [];
    if (perms.length !== unique.length)
      throw new NotFoundException('One or more permissions are invalid');
    if (
      role.businessId &&
      perms.some((p: Permission) => p.scope === PermissionScope.PLATFORM)
    )
      throw new ForbiddenException(
        'Platform permissions cannot be assigned to Business roles',
      );
    const actorIsOwner = await this.isOwner(userId, role.businessId!, m);
    if (role.code === 'OWNER' && !actorIsOwner)
      throw new ForbiddenException('Only an owner can manage the Owner role');
    if (!actorIsOwner && unique.length) {
      const allowed: Array<{ id: string }> = await m.query(
        `SELECT DISTINCT p.id FROM business_users bu
         JOIN user_roles ur ON ur.business_user_id=bu.id AND ur.is_active=true AND ur.revoked_at IS NULL
         JOIN roles r ON r.id=ur.role_id AND r.business_id=bu.business_id AND r.is_active=true
         JOIN role_permissions rp ON rp.role_id=r.id
         JOIN permissions p ON p.id=rp.permission_id AND p.is_active=true
         WHERE bu.business_id=$1 AND bu.user_id=$2 AND bu.is_active=true
           AND (ur.branch_id IS NULL OR ur.branch_id=$3)`,
        [role.businessId, userId, branchId ?? null],
      );
      const allowedIds = new Set(allowed.map((p) => p.id));
      if (unique.some((id) => !allowedIds.has(id)))
        throw new ForbiddenException(
          'Roles cannot grant permissions the current user does not have',
        );
    }
    await m.getRepository(RolePermission).delete({ roleId: role.id });
    if (perms.length)
      await m.getRepository(RolePermission).insert(
        perms.map((p: Permission) => ({
          roleId: role.id,
          permissionId: p.id,
          grantedBy: userId,
        })),
      );
  }
  async status(
    userId: string,
    businessId: string,
    id: string,
    isActive: boolean,
  ) {
    const r = await this.roles.findOneBy({ businessId, id });
    if (!r) throw new NotFoundException('Role not found');
    if (r.isSystemRole && !isActive)
      throw new ForbiddenException('Standard roles cannot be deactivated');
    r.isActive = isActive;
    await this.roles.save(r);
    await this.audit.record({
      businessId,
      userId,
      action: 'ROLE_STATUS_CHANGED',
      entityType: 'Role',
      entityId: id,
    });
    return r;
  }
  private async isOwner(userId: string, businessId: string, manager = this.db) {
    const rows = await manager.query(
      `SELECT 1 FROM business_users bu
       JOIN user_roles ur ON ur.business_user_id=bu.id AND ur.is_active=true AND ur.revoked_at IS NULL
       JOIN roles r ON r.id=ur.role_id AND r.business_id=bu.business_id AND r.is_active=true
       WHERE bu.business_id=$1 AND bu.user_id=$2 AND bu.is_active=true AND r.code='OWNER'
       LIMIT 1`,
      [businessId, userId],
    );
    return rows.length > 0;
  }
  private async assertOwner(userId: string, businessId: string) {
    if (!(await this.isOwner(userId, businessId)))
      throw new ForbiddenException('Only an owner can manage standard roles');
  }
}
