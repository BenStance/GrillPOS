import {
  Body,
  Controller,
  Get,
  Header,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Put,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentBusiness } from '../../common/decorators/current-business.decorator.js';
import { RequirePermissions } from '../../common/decorators/permissions.decorator.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { PermissionsGuard } from '../../common/guards/permissions.guard.js';
import { SubscriptionGuard } from '../../common/guards/subscription.guard.js';
import { TenantGuard } from '../../common/guards/tenant.guard.js';
import {
  NumberSequenceDto,
  NumberSequencePreviewQueryDto,
  SequenceStatusDto,
} from './dto/number-sequence.dto.js';
import { NumberSequencesService } from './number-sequences.service.js';
@ApiTags('Number Sequences')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionsGuard)
@Controller('number-sequences')
export class NumberSequencesController {
  constructor(private s: NumberSequencesService) {}
  @RequirePermissions('number_sequences.view') @Get() list(
    @CurrentBusiness() b: string,
  ) {
    return this.s.list(b);
  }
  @Header('Cache-Control', 'no-store')
  @Get('preview') preview(@CurrentBusiness() b: string, @Query() q: NumberSequencePreviewQueryDto) {
    return this.s.preview(b, q.documentType, q.branchId);
  }
  @RequirePermissions('number_sequences.view') @Get(':id') get(
    @CurrentBusiness() b: string,
    @Param('id', ParseUUIDPipe) i: string,
  ) {
    return this.s.get(b, i);
  }
  @RequirePermissions('number_sequences.manage') @Post() create(
    @CurrentBusiness() b: string,
    @Body() d: NumberSequenceDto,
  ) {
    return this.s.save(b, d);
  }
  @RequirePermissions('number_sequences.manage') @Put(':id') update(
    @CurrentBusiness() b: string,
    @Param('id', ParseUUIDPipe) i: string,
    @Body() d: NumberSequenceDto,
  ) {
    return this.s.save(b, d, i);
  }
  @RequirePermissions('number_sequences.manage') @Patch(':id/status') status(
    @CurrentBusiness() b: string,
    @Param('id', ParseUUIDPipe) i: string,
    @Body() d: SequenceStatusDto,
  ) {
    return this.s.status(b, i, d.isActive);
  }
}
