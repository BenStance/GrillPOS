import { RequiresPlanFeature } from '../../common/decorators/requires-plan-feature.decorator.js';
import { PlanFeatureGuard } from '../../common/guards/plan-feature.guard.js';
import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Put, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentBranch } from '../../common/decorators/current-branch.decorator.js';
import { CurrentBusiness } from '../../common/decorators/current-business.decorator.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Permissions } from '../../common/decorators/permissions.decorator.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { TenantGuard } from '../../common/guards/tenant.guard.js';
import { SubscriptionGuard } from '../../common/guards/subscription.guard.js';
import { PermissionsGuard } from '../../common/guards/permissions.guard.js';
import { BranchAccessGuard } from '../../common/guards/branch-access.guard.js';
import type { AuthUser } from '../../common/interfaces/auth-user.interface.js';
import { ApprovalsService } from './approvals.service.js';
@ApiTags('Approvals') @ApiBearerAuth() @RequiresPlanFeature('approvals')
@UseGuards(JwtAuthGuard,TenantGuard,SubscriptionGuard,BranchAccessGuard,PermissionsGuard, PlanFeatureGuard) @Controller()
export class ApprovalsController {
  constructor(private s: ApprovalsService) {}
  @Get('approval-workflows') @Permissions('approval_workflows.view') workflows(@CurrentBusiness() b:string,@CurrentBranch() br:string|null){return this.s.workflows(b,br)}
  @Post('approval-workflows') @Permissions('approval_workflows.manage') create(@CurrentBusiness() b:string,@CurrentUser() u:AuthUser,@Body() d:any){return this.s.createWorkflow(b,u,d)}
  @Get('approval-workflows/:id') @Permissions('approval_workflows.view') getWorkflow(@CurrentBusiness() b:string,@Param('id',ParseUUIDPipe) id:string){return this.s.workflow(b,id)}
  @Put('approval-workflows/:id') @Permissions('approval_workflows.manage') update(@CurrentBusiness() b:string,@CurrentUser() u:AuthUser,@Param('id',ParseUUIDPipe) id:string,@Body() d:any){return this.s.updateWorkflow(b,u,id,d)}
  @Patch('approval-workflows/:id/status') @Permissions('approval_workflows.manage') setStatus(@CurrentBusiness() b:string,@CurrentUser() u:AuthUser,@Param('id',ParseUUIDPipe) id:string,@Body() d:any){return this.s.status(b,u,id,d.isActive===true)}
  @Get('approvals') @Permissions('approvals.view') list(@CurrentBusiness() b:string,@CurrentUser() u:AuthUser){return this.s.listRequests(b,u)}
  @Get('approvals/pending') @Permissions('approvals.view') pending(@CurrentBusiness() b:string,@CurrentUser() u:AuthUser){return this.s.listRequests(b,u,true)}
  @Get('approvals/:id') @Permissions('approvals.view') detail(@CurrentBusiness() b:string,@Param('id',ParseUUIDPipe) id:string){return this.s.request(b,id)}
  @Post('approvals/:id/approve') @Permissions('approvals.approve') approve(@CurrentBusiness() b:string,@CurrentUser() u:AuthUser,@Param('id',ParseUUIDPipe) id:string,@Body() d:any){return this.s.action(b,u,id,'APPROVED',d?.comments)}
  @Post('approvals/:id/reject') @Permissions('approvals.reject') reject(@CurrentBusiness() b:string,@CurrentUser() u:AuthUser,@Param('id',ParseUUIDPipe) id:string,@Body() d:any){return this.s.action(b,u,id,'REJECTED',d?.comments)}
  @Post('approvals/:id/return') @Permissions('approvals.return') ret(@CurrentBusiness() b:string,@CurrentUser() u:AuthUser,@Param('id',ParseUUIDPipe) id:string,@Body() d:any){return this.s.action(b,u,id,'RETURNED',d?.comments)}
  @Post('approvals/:id/cancel') @Permissions('approvals.cancel') cancel(@CurrentBusiness() b:string,@CurrentUser() u:AuthUser,@Param('id',ParseUUIDPipe) id:string,@Body() d:any){return this.s.action(b,u,id,'CANCELLED',d?.comments)}
  @Post('purchase-orders/:id/submit-for-approval') @Permissions('approvals.submit') purchase(@CurrentBusiness() b:string,@CurrentBranch() br:string|null,@CurrentUser() u:AuthUser,@Param('id',ParseUUIDPipe) id:string){return this.s.submitSource(b,br,u,'PURCHASE_ORDER',id)}
  @Post('stock-adjustments/:id/submit-for-approval') @Permissions('approvals.submit') adjustment(@CurrentBusiness() b:string,@CurrentBranch() br:string|null,@CurrentUser() u:AuthUser,@Param('id',ParseUUIDPipe) id:string){return this.s.submitSource(b,br,u,'STOCK_ADJUSTMENT',id)}
  @Post('expenses/:id/submit-for-approval') @Permissions('approvals.submit') expense(@CurrentBusiness() b:string,@CurrentBranch() br:string|null,@CurrentUser() u:AuthUser,@Param('id',ParseUUIDPipe) id:string){return this.s.submitSource(b,br,u,'EXPENSE',id)}
}
