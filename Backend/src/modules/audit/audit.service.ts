import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { requestContext } from '../../common/context/request-context.js';
import { AuditSanitizerService } from './audit-sanitizer.service.js';
import { AuditLog } from './entities/audit-log.entity.js';
export type AuditInput = Partial<AuditLog> &
  Pick<AuditLog, 'action' | 'entityType'>;
@Injectable()
export class AuditService {
  constructor(
    @InjectRepository(AuditLog) private logs: Repository<AuditLog>,
    private sanitizer: AuditSanitizerService,
  ) {}
  record(input: AuditInput, manager?: EntityManager) {
    const ctx = requestContext.getStore();
    const repo = manager?.getRepository(AuditLog) ?? this.logs;
    const safe = {
      ...input,
      action: input.action.toUpperCase(),
      module: input.module ?? input.entityType,
      oldValues: this.sanitizer.sanitize(input.oldValues),
      newValues: this.sanitizer.sanitize(input.newValues),
      metadata: this.sanitizer.sanitize(input.metadata),
      requestId: input.requestId ?? ctx?.requestId ?? null,
      correlationId: input.correlationId ?? ctx?.correlationId ?? null,
      ipAddress: input.ipAddress ?? ctx?.ipAddress ?? null,
      userAgent: input.userAgent ?? ctx?.userAgent ?? null,
    };
    return repo.save(repo.create(safe));
  }
}
