import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { AuditService } from '../audit/audit.service.js';
import type { AuthUser } from '../../common/interfaces/auth-user.interface.js';

const DOCS = new Set([
  'PURCHASE_ORDER',
  'SALES_DISCOUNT',
  'SALES_VOID',
  'STOCK_ADJUSTMENT',
  'CONTROLLED_CONSUMPTION',
  'PRODUCTION_ORDER',
  'MEAT_PROCESSING',
  'EXPENSE',
  'FUTURE_SUPPLIER_PAYMENT',
  'FUTURE_GENERAL_JOURNAL',
  'BEVERAGE_DISCARD',
  'INVENTORY_VARIANCE_RESOLUTION',
  'SUPPLIER_CREDIT_NOTE',
  'SUPPLIER_PAYMENT',
  'PAYMENT_RECONCILIATION',
]);
@Injectable()
export class ApprovalsService {
  constructor(
    private db: DataSource,
    private audit: AuditService,
  ) {}
  async workflows(b: string, branch: string | null) {
    return this.db.query(
      `SELECT w.*,coalesce(json_agg(s ORDER BY s.step_number) FILTER(WHERE s.id IS NOT NULL),'[]') steps FROM approval_workflows w LEFT JOIN approval_workflow_steps s ON s.workflow_id=w.id WHERE w.business_id=$1 AND(w.branch_id IS NULL OR w.branch_id=$2) GROUP BY w.id ORDER BY w.priority DESC,w.name`,
      [b, branch],
    );
  }
  async workflow(b: string, id: string) {
    const [w] = await this.db.query(
      `SELECT * FROM approval_workflows WHERE business_id=$1 AND id=$2`,
      [b, id],
    );
    if (!w) throw new NotFoundException('Approval workflow not found');
    w.steps = await this.db.query(
      `SELECT * FROM approval_workflow_steps WHERE workflow_id=$1 ORDER BY step_number`,
      [id],
    );
    return w;
  }
  async createWorkflow(b: string, u: AuthUser, body: any) {
    if (!DOCS.has(body.documentType) || !body.code || !body.name)
      throw new BadRequestException('Invalid workflow configuration');
    const steps = Array.isArray(body.steps) ? body.steps : [];
    if (
      !steps.length ||
      steps.some(
        (s: any, i: number) =>
          s.stepNumber !== i + 1 ||
          !s.name ||
          !['ROLE', 'USER', 'PERMISSION'].includes(s.approverType),
      )
    )
      throw new BadRequestException(
        'Sequential valid workflow steps are required',
      );
    if (body.branchId) {
      const [branch] = await this.db.query(
        `SELECT 1 FROM branches WHERE id=$1 AND business_id=$2 AND status='ACTIVE'`,
        [body.branchId, b],
      );
      if (!branch)
        throw new BadRequestException(
          'Branch does not belong to this business',
        );
    }
    for (const step of steps) {
      if (step.roleId) {
        const [role] = await this.db.query(
          `SELECT 1 FROM roles WHERE id=$1 AND business_id=$2`,
          [step.roleId, b],
        );
        if (!role)
          throw new BadRequestException(
            'Approver role does not belong to this business',
          );
      }
      if (step.userId) {
        const [member] = await this.db.query(
          `SELECT 1 FROM business_users WHERE user_id=$1 AND business_id=$2 AND is_active=true`,
          [step.userId, b],
        );
        if (!member)
          throw new BadRequestException(
            'Approver user does not belong to this business',
          );
      }
    }
    return this.db.transaction(async (m) => {
      const [w] = await m.query(
        `INSERT INTO approval_workflows(business_id,branch_id,code,name,description,document_type,trigger_type,threshold_amount,threshold_percentage,threshold_quantity,condition_config,priority,effective_from,effective_to,created_by) VALUES($1,$2,$3,$4,$5,$6::approval_document_type,$7::approval_trigger_type,$8,$9,$10,$11,$12,$13,$14,$15) RETURNING *`,
        [
          b,
          body.branchId ?? null,
          body.code,
          body.name,
          body.description ?? null,
          body.documentType,
          body.triggerType ?? 'ALWAYS',
          body.thresholdAmount ?? null,
          body.thresholdPercentage ?? null,
          body.thresholdQuantity ?? null,
          body.conditionConfig ?? null,
          body.priority ?? 0,
          body.effectiveFrom ?? null,
          body.effectiveTo ?? null,
          u.sub,
        ],
      );
      for (const s of steps)
        await m.query(
          `INSERT INTO approval_workflow_steps(workflow_id,step_number,name,approver_type,role_id,user_id,required_permission,minimum_approvals,allow_self_approval,rejection_ends_workflow) VALUES($1,$2,$3,$4::approval_step_approver_type,$5,$6,$7,$8,$9,$10)`,
          [
            w.id,
            s.stepNumber,
            s.name,
            s.approverType,
            s.roleId ?? null,
            s.userId ?? null,
            s.requiredPermission ?? null,
            s.minimumApprovals ?? 1,
            s.allowSelfApproval ?? false,
            s.rejectionEndsWorkflow ?? true,
          ],
        );
      await this.audit.record(
        {
          businessId: b,
          userId: u.sub,
          action: 'APPROVAL_WORKFLOW_CREATED',
          module: 'APPROVALS',
          entityType: 'approval_workflow',
          entityId: w.id,
          eventCategory: 'CONFIGURATION',
          newValues: { code: w.code, documentType: w.document_type },
        },
        m,
      );
      w.steps = await m.query(
        `SELECT * FROM approval_workflow_steps WHERE workflow_id=$1 ORDER BY step_number`,
        [w.id],
      );
      return w;
    });
  }
  async updateWorkflow(b: string, u: AuthUser, id: string, body: any) {
    const [w] = await this.db.query(
      `SELECT * FROM approval_workflows WHERE business_id=$1 AND id=$2`,
      [b, id],
    );
    if (!w) throw new NotFoundException('Approval workflow not found');
    const [active] = await this.db.query(
      `SELECT 1 FROM approval_requests WHERE workflow_id=$1 AND status IN('PENDING','IN_REVIEW','RETURNED') LIMIT 1`,
      [id],
    );
    if (active)
      throw new ConflictException(
        'Workflow with active requests cannot be edited',
      );
    await this.db.query(
      `UPDATE approval_workflows SET name=coalesce($3,name),description=coalesce($4,description),priority=coalesce($5,priority),is_active=coalesce($6,is_active),updated_by=$2,updated_at=now() WHERE business_id=$1 AND id=$7`,
      [
        b,
        u.sub,
        body.name ?? null,
        body.description ?? null,
        body.priority ?? null,
        body.isActive ?? null,
        id,
      ],
    );
    return this.workflow(b, id);
  }
  async status(b: string, u: AuthUser, id: string, isActive: boolean) {
    const r = await this.db.query(
      `UPDATE approval_workflows SET is_active=$3,updated_by=$2,updated_at=now() WHERE business_id=$1 AND id=$4 RETURNING *`,
      [b, u.sub, isActive, id],
    );
    if (!r[0]) throw new NotFoundException('Approval workflow not found');
    await this.audit.record({
      businessId: b,
      userId: u.sub,
      action: 'APPROVAL_WORKFLOW_UPDATED',
      module: 'APPROVALS',
      entityType: 'approval_workflow',
      entityId: id,
      eventCategory: 'CONFIGURATION',
      newValues: { isActive },
    });
    return r[0];
  }
  async listRequests(b: string, u: AuthUser, pending = false) {
    if (pending)
      return this.db.query(
        `SELECT ar.* FROM approval_requests ar JOIN approval_workflow_steps ws ON ws.workflow_id=ar.workflow_id AND ws.step_number=ar.current_step_number WHERE ar.business_id=$1 AND ar.status IN('PENDING','IN_REVIEW') AND (ws.user_id=$2 OR (ws.required_permission IS NOT NULL AND EXISTS(SELECT 1 FROM user_roles ur JOIN role_permissions rp ON rp.role_id=ur.role_id JOIN permissions p ON p.id=rp.permission_id WHERE ur.business_user_id=$2 AND p.code=ws.required_permission AND ur.is_active=true)) OR (ws.role_id IS NOT NULL AND EXISTS(SELECT 1 FROM user_roles ur WHERE ur.business_user_id=$2 AND ur.role_id=ws.role_id AND ur.is_active=true))) ORDER BY ar.submitted_at`,
        [b, u.membershipId],
      );
    return this.db.query(
      `SELECT * FROM approval_requests WHERE business_id=$1 ORDER BY submitted_at DESC LIMIT 100`,
      [b],
    );
  }
  async request(b: string, id: string) {
    const [r] = await this.db.query(
      `SELECT * FROM approval_requests WHERE business_id=$1 AND id=$2`,
      [b, id],
    );
    if (!r) throw new NotFoundException('Approval request not found');
    r.actions = await this.db.query(
      `SELECT * FROM approval_actions WHERE approval_request_id=$1 ORDER BY action_at`,
      [id],
    );
    r.steps = await this.db.query(
      `SELECT * FROM approval_workflow_steps WHERE workflow_id=$1 ORDER BY step_number`,
      [r.workflow_id],
    );
    return r;
  }
  async action(
    b: string,
    u: AuthUser,
    id: string,
    kind: 'APPROVED' | 'REJECTED' | 'RETURNED' | 'CANCELLED',
    comments?: string,
  ) {
    if (['REJECTED', 'RETURNED'].includes(kind) && !comments?.trim())
      throw new BadRequestException('Comments are required');
    return this.db.transaction(async (m) => {
      const [r] = await m.query(
        `SELECT ar.*,ws.id step_id,ws.minimum_approvals,ws.allow_self_approval,ws.rejection_ends_workflow FROM approval_requests ar LEFT JOIN approval_workflow_steps ws ON ws.workflow_id=ar.workflow_id AND ws.step_number=ar.current_step_number WHERE ar.business_id=$1 AND ar.id=$2 FOR UPDATE OF ar`,
        [b, id],
      );
      if (!r) throw new NotFoundException('Approval request not found');
      if (r.branch_id) {
        const [branchAccess] = await m.query(
          `SELECT 1 WHERE $2::uuid IS NULL OR EXISTS(SELECT 1 FROM business_user_branches bub WHERE bub.business_user_id=$1 AND bub.branch_id=$2 AND bub.is_active=true)`,
          [u.membershipId, r.branch_id],
        );
        if (!branchAccess && u.platformRole !== 'PLATFORM_ADMIN')
          throw new ForbiddenException('Approval branch access denied');
      }
      if (!['PENDING', 'IN_REVIEW', 'RETURNED'].includes(r.status))
        throw new ConflictException('Approval request is no longer active');
      const [eligible] = await m.query(
        `SELECT 1 FROM approval_workflow_steps ws WHERE ws.id=$1 AND (ws.user_id=$2 OR (ws.role_id IS NOT NULL AND EXISTS(SELECT 1 FROM user_roles ur WHERE ur.business_user_id=$3 AND ur.role_id=ws.role_id AND ur.is_active=true AND ur.revoked_at IS NULL)) OR (ws.required_permission IS NOT NULL AND EXISTS(SELECT 1 FROM user_roles ur JOIN role_permissions rp ON rp.role_id=ur.role_id JOIN permissions p ON p.id=rp.permission_id WHERE ur.business_user_id=$3 AND ur.is_active=true AND ur.revoked_at IS NULL AND p.code=ws.required_permission AND p.is_active=true)))`,
        [r.step_id, u.sub, u.membershipId],
      );
      if (!eligible && u.platformRole !== 'PLATFORM_ADMIN')
        throw new ForbiddenException(
          'User is not eligible for this approval step',
        );
      if (r.submitted_by === u.sub && !r.allow_self_approval) {
        await this.audit.record(
          {
            businessId: b,
            userId: u.sub,
            action: 'APPROVAL_SELF_APPROVAL_DENIED',
            module: 'APPROVALS',
            entityType: 'approval_request',
            entityId: id,
            eventCategory: 'SECURITY',
            outcome: 'DENIED',
          },
          m,
        );
        throw new ForbiddenException(
          'Maker-checker rule prevents self approval',
        );
      }
      if (kind === 'APPROVED') {
        const [already] = await m.query(
          `SELECT 1 FROM approval_actions WHERE approval_request_id=$1 AND step_number=$2 AND action='APPROVED' AND action_by=$3`,
          [id, r.current_step_number, u.sub],
        );
        if (already)
          throw new ConflictException('User already approved this step');
      }
      await m.query(
        `INSERT INTO approval_actions(approval_request_id,workflow_step_id,step_number,action,action_by,comments) VALUES($1,$2,$3,$4::approval_action_type,$5,$6)`,
        [id, r.step_id, r.current_step_number, kind, u.sub, comments ?? null],
      );
      let status =
        kind === 'REJECTED'
          ? 'REJECTED'
          : kind === 'RETURNED'
            ? 'RETURNED'
            : kind === 'CANCELLED'
              ? 'CANCELLED'
              : r.status;
      if (kind === 'APPROVED') {
        const [{ count }] = await m.query(
          `SELECT count(*)::int count FROM approval_actions WHERE approval_request_id=$1 AND step_number=$2 AND action='APPROVED'`,
          [id, r.current_step_number],
        );
        if (Number(count) >= r.minimum_approvals) {
          const [next] = await m.query(
            `SELECT step_number FROM approval_workflow_steps WHERE workflow_id=$1 AND step_number>$2 AND is_active=true ORDER BY step_number LIMIT 1`,
            [r.workflow_id, r.current_step_number],
          );
          if (next) {
            await m.query(
              `UPDATE approval_requests SET current_step_number=$2,status='IN_REVIEW',version=version+1,updated_at=now() WHERE id=$1`,
              [id, next.step_number],
            );
          } else {
            status = 'APPROVED';
            await m.query(
              `UPDATE approval_requests SET status='APPROVED',completed_at=now(),version=version+1,updated_at=now() WHERE id=$1`,
              [id],
            );
          }
        }
      }
      if (status !== 'IN_REVIEW' && kind !== 'APPROVED')
        await m.query(
          `UPDATE approval_requests SET status=$2::approval_request_status,completed_at=CASE WHEN $2 IN('REJECTED','CANCELLED') THEN now() ELSE completed_at END,updated_at=now() WHERE id=$1`,
          [id, status],
        );
      if (kind === 'APPROVED' && status === 'APPROVED')
        await this.updateSourceApproval(
          m,
          r.document_type,
          r.document_id,
          'APPROVED',
        );
      if (kind === 'REJECTED' || kind === 'RETURNED')
        await this.updateSourceApproval(
          m,
          r.document_type,
          r.document_id,
          status,
        );
      await this.audit.record(
        {
          businessId: b,
          userId: u.sub,
          action: `APPROVAL_REQUEST_${kind}`,
          module: 'APPROVALS',
          entityType: 'approval_request',
          entityId: id,
          eventCategory: 'TRANSACTION',
          reason: comments,
          newValues: { status },
        },
        m,
      );
      return this.requestWithManager(m, b, id);
    });
  }
  private async requestWithManager(m: EntityManager, b: string, id: string) {
    const [r] = await m.query(
      `SELECT * FROM approval_requests WHERE business_id=$1 AND id=$2`,
      [b, id],
    );
    r.actions = await m.query(
      `SELECT * FROM approval_actions WHERE approval_request_id=$1 ORDER BY action_at`,
      [id],
    );
    return r;
  }
  private async updateSourceApproval(
    m: EntityManager,
    type: string,
    id: string,
    status: string,
  ) {
    const table =
      type === 'PURCHASE_ORDER'
        ? 'purchase_orders'
        : type === 'EXPENSE'
          ? 'expenses'
          : type === 'STOCK_ADJUSTMENT'
            ? 'stock_adjustments'
            : type === 'CONTROLLED_CONSUMPTION'
              ? 'controlled_consumptions'
              : null;
    const operationalStatus = ['controlled_consumptions'].includes(table ?? '')
      ? `,status='APPROVED'`
      : '';
    if (table)
      await m.query(
        `UPDATE ${table} SET approval_status=$2::phase_approval_status${operationalStatus},updated_at=now() WHERE id=$1`,
        [id, status],
      );
  }
  async submitSource(
    b: string,
    branch: string | null,
    u: AuthUser,
    type: 'PURCHASE_ORDER' | 'STOCK_ADJUSTMENT' | 'EXPENSE',
    id: string,
  ) {
    if (!branch) throw new BadRequestException('Branch context required');
    const table =
      type === 'PURCHASE_ORDER'
        ? 'purchase_orders'
        : type === 'EXPENSE'
          ? 'expenses'
          : 'stock_adjustments';
    const [doc] = await this.db.query(
      `SELECT * FROM ${table} WHERE business_id=$1 AND id=$2${branch ? ' AND branch_id=$3' : ''}`,
      branch ? [b, id, branch] : [b, id],
    );
    if (!doc) throw new NotFoundException('Source document not found');
    if (doc.status === 'POSTED')
      throw new ConflictException('Posted document cannot be submitted');
    const amount = doc.total_amount ?? doc.amount ?? null;
    const result = await this.submit(
      b,
      u,
      type,
      id,
      branch,
      {
        documentNumber: doc.document_number,
        totalAmount: amount,
        reason: doc.reason,
      },
      amount,
    );
    if (result.required)
      await this.db.query(
        `UPDATE ${table} SET approval_status='PENDING',approval_request_id=$2,submitted_for_approval_at=now(),updated_at=now() WHERE business_id=$1 AND id=$3`,
        [b, result.request.id, id],
      );
    else
      await this.db.query(
        `UPDATE ${table} SET approval_status='NOT_REQUIRED',updated_at=now() WHERE business_id=$1 AND id=$2`,
        [b, id],
      );
    return result;
  }
  async submit(
    b: string,
    u: AuthUser,
    type: string,
    documentId: string,
    branchId: string | null,
    snapshot: any,
    amount?: string,
    quantity?: string,
  ) {
    if (!DOCS.has(type))
      throw new BadRequestException('Unsupported approval document type');
    return this.db.transaction(async (m) => {
      const [w] = await m.query(
        `SELECT * FROM approval_workflows WHERE business_id=$1 AND document_type=$2::approval_document_type AND is_active=true AND (branch_id=$3 OR branch_id IS NULL) AND (effective_from IS NULL OR effective_from<=now()) AND (effective_to IS NULL OR effective_to>now()) AND ((trigger_type='ALWAYS') OR (trigger_type='AMOUNT_THRESHOLD' AND $4::numeric>=threshold_amount) OR (trigger_type='QUANTITY_THRESHOLD' AND $5::numeric>=threshold_quantity)) ORDER BY (branch_id IS NOT NULL) DESC,priority DESC LIMIT 1`,
        [b, type, branchId, amount ?? 0, quantity ?? 0],
      );
      if (!w) return { required: false };
      const [exists] = await m.query(
        `SELECT id FROM approval_requests WHERE business_id=$1 AND document_type=$2::approval_document_type AND document_id=$3 AND status IN('PENDING','IN_REVIEW','RETURNED')`,
        [b, type, documentId],
      );
      if (exists)
        throw new ConflictException(
          'An active approval request already exists',
        );
      const [r] = await m.query(
        `INSERT INTO approval_requests(business_id,branch_id,workflow_id,document_type,document_id,document_reference,document_amount,document_quantity,subject_snapshot,submitted_by) VALUES($1,$2,$3,$4::approval_document_type,$5,$6,$7,$8,$9,$10) RETURNING *`,
        [
          b,
          branchId,
          w.id,
          type,
          documentId,
          snapshot?.documentNumber ?? documentId,
          amount ?? null,
          quantity ?? null,
          snapshot ?? {},
          u.sub,
        ],
      );
      await m.query(
        `INSERT INTO approval_actions(approval_request_id,workflow_step_id,step_number,action,action_by) SELECT $1,id,step_number,'SUBMITTED', $2 FROM approval_workflow_steps WHERE workflow_id=$3 AND step_number=1`,
        [r.id, u.sub, w.id],
      );
      await this.audit.record(
        {
          businessId: b,
          userId: u.sub,
          action: 'APPROVAL_REQUEST_SUBMITTED',
          module: 'APPROVALS',
          entityType: type,
          entityId: documentId,
          eventCategory: 'TRANSACTION',
          newValues: { approvalRequestId: r.id },
        },
        m,
      );
      return { required: true, request: r };
    });
  }
}
