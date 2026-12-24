import { RequiresPlanFeature } from '../../../common/decorators/requires-plan-feature.decorator.js';
import { PlanFeatureGuard } from '../../../common/guards/plan-feature.guard.js';
import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Res,
  UploadedFile,
  UseInterceptors,
  UseGuards,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { createReadStream } from 'node:fs';
import type { Response } from 'express';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../../common/decorators/current-user.decorator.js';
import { Permissions } from '../../../common/decorators/permissions.decorator.js';
import { JwtAuthGuard } from '../../../common/guards/jwt-auth.guard.js';
import { PermissionsGuard } from '../../../common/guards/permissions.guard.js';
import { TenantGuard } from '../../../common/guards/tenant.guard.js';
import { SubscriptionGuard } from '../../../common/guards/subscription.guard.js';
import type { AuthUser } from '../../../common/interfaces/auth-user.interface.js';
import { CreateProductDto } from './dto/create-product.dto.js';
import { ProductQueryDto } from './dto/product-query.dto.js';
import { UpdateProductDto } from './dto/update-product.dto.js';
import { ProductsService } from './products.service.js';
import {
  productImageUpload,
  type ProductImageFile,
} from './product-image.storage.js';
@ApiTags('Products')
@ApiBearerAuth()
@RequiresPlanFeature('products')
@UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionsGuard, PlanFeatureGuard)
@Controller('products')
export class ProductsController {
  constructor(private service: ProductsService) {}
  @Permissions('products.manage') @Post() create(
    @CurrentUser() u: AuthUser,
    @Body() d: CreateProductDto,
  ) {
    return this.service.create(u, d);
  }
  @Permissions('products.view') @Get() list(
    @CurrentUser() u: AuthUser,
    @Query() q: ProductQueryDto,
  ) {
    return this.service.findAll(u, q);
  }
  @Permissions('products.view') @Get(':id') one(
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.findOne(u, id);
  }
  @Permissions('products.manage') @Patch(':id') update(
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() d: UpdateProductDto,
  ) {
    return this.service.update(u, id, d);
  }
  @Permissions('products.manage')
  @Post(':id/image')
  @UseInterceptors(FileInterceptor('image', productImageUpload))
  imageUpload(
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @UploadedFile() file?: ProductImageFile,
  ) {
    return this.service.attachImage(u, id, file);
  }
  @Permissions('products.view') @Get(':id/image') async image(
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Res() response: Response,
  ) {
    const image = await this.service.image(u, id);
    response.setHeader('Content-Type', image.contentType);
    response.setHeader('Cache-Control', 'private, max-age=300');
    createReadStream(image.path).pipe(response);
  }
}
