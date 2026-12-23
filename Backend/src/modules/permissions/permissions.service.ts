import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Not, Repository } from 'typeorm';
import { Permission, PermissionScope } from './entities/permission.entity.js';
@Injectable()
export class PermissionsService {
  constructor(
    @InjectRepository(Permission) private repo: Repository<Permission>,
  ) {}
  async list() {
    return this.repo.find({
      where: { isActive: true, scope: Not(PermissionScope.PLATFORM) },
      order: { module: 'ASC', code: 'ASC' },
    });
  }

  async grouped() {
    const rows = await this.list();
    return Object.values(
      rows.reduce<
        Record<string, { module: string; permissions: Permission[] }>
      >((a, p) => {
        (a[p.module] ??= {
          module: p.module,
          permissions: [],
        }).permissions.push(p);
        return a;
      }, {}),
    );
  }
}
