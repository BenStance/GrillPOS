import { RequiresPlanFeature } from '../../common/decorators/requires-plan-feature.decorator.js';
import { PlanFeatureGuard } from '../../common/guards/plan-feature.guard.js';
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentBusiness } from '../../common/decorators/current-business.decorator.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { RequirePermissions } from '../../common/decorators/permissions.decorator.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { PermissionsGuard } from '../../common/guards/permissions.guard.js';
import { SubscriptionGuard } from '../../common/guards/subscription.guard.js';
import { TenantGuard } from '../../common/guards/tenant.guard.js';
import type { AuthUser } from '../../common/interfaces/auth-user.interface.js';
import {
  CategoryDto,
  ConversionDto,
  PriceDto,
  PriceListDto,
  UnitDto,
} from './dto/catalogue.dto.js';
import { CatalogueService } from './catalogue.service.js';
@ApiTags('Catalogue')
@ApiBearerAuth()
@RequiresPlanFeature('products')
@UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionsGuard, PlanFeatureGuard)
@Controller()
export class CatalogueController {
  constructor(private s: CatalogueService) {}
  @RequirePermissions('categories.view') @Get('product-categories') cats(
    @CurrentBusiness() b: string,
  ) {
    return this.s.listCategories(b);
  }
  @RequirePermissions('categories.view') @Get('product-categories/:id') cat(
    @CurrentBusiness() b: string,
    @Param('id', ParseUUIDPipe) i: string,
  ) {
    return this.s.category(b, i);
  }
  @RequirePermissions('categories.manage')
  @Post('product-categories')
  createCat(@CurrentBusiness() b: string, @Body() d: CategoryDto) {
    return this.s.saveCategory(b, d);
  }
  @RequirePermissions('categories.manage')
  @Put('product-categories/:id')
  updateCat(
    @CurrentBusiness() b: string,
    @Param('id', ParseUUIDPipe) i: string,
    @Body() d: CategoryDto,
  ) {
    return this.s.saveCategory(b, d, i);
  }
  @RequirePermissions('categories.manage')
  @Delete('product-categories/:id')
  deleteCat(
    @CurrentBusiness() b: string,
    @Param('id', ParseUUIDPipe) i: string,
  ) {
    return this.s.deleteCategory(b, i);
  }
  @RequirePermissions('units.view') @Get('units-of-measure') units(
    @CurrentBusiness() b: string,
  ) {
    return this.s.listUnits(b);
  }
  @RequirePermissions('units.manage') @Post('units-of-measure') createUnit(
    @CurrentBusiness() b: string,
    @Body() d: UnitDto,
  ) {
    return this.s.saveUnit(b, d);
  }
  @RequirePermissions('units.manage') @Put('units-of-measure/:id') updateUnit(
    @CurrentBusiness() b: string,
    @Param('id', ParseUUIDPipe) i: string,
    @Body() d: UnitDto,
  ) {
    return this.s.saveUnit(b, d, i);
  }
  @RequirePermissions('products.view')
  @Get('products/:productId/unit-conversions')
  conversions(
    @CurrentBusiness() b: string,
    @Param('productId', ParseUUIDPipe) p: string,
  ) {
    return this.s.conversions(b, p);
  }
  @RequirePermissions('products.manage')
  @Post('products/:productId/unit-conversions')
  createConversion(
    @CurrentBusiness() b: string,
    @Param('productId', ParseUUIDPipe) p: string,
    @Body() d: ConversionDto,
  ) {
    return this.s.saveConversion(b, p, d);
  }
  @RequirePermissions('products.manage')
  @Put('products/:productId/unit-conversions/:id')
  updateConversion(
    @CurrentBusiness() b: string,
    @Param('productId', ParseUUIDPipe) p: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() d: ConversionDto,
  ) {
    return this.s.saveConversion(b, p, d, id);
  }
  @RequirePermissions('products.manage')
  @Delete('products/:productId/unit-conversions/:id')
  deleteConversion(
    @CurrentBusiness() b: string,
    @Param('productId', ParseUUIDPipe) p: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.s.deactivateConversion(b, p, id);
  }
  @RequirePermissions('prices.view') @Get('price-lists') lists(
    @CurrentBusiness() b: string,
  ) {
    return this.s.listPriceLists(b);
  }
  @RequirePermissions('prices.manage') @Post('price-lists') createList(
    @CurrentBusiness() b: string,
    @Body() d: PriceListDto,
  ) {
    return this.s.savePriceList(b, d);
  }
  @RequirePermissions('prices.manage') @Put('price-lists/:id') updateList(
    @CurrentBusiness() b: string,
    @Param('id', ParseUUIDPipe) i: string,
    @Body() d: PriceListDto,
  ) {
    return this.s.savePriceList(b, d, i);
  }
  @RequirePermissions('prices.view') @Get('products/:productId/prices') prices(
    @CurrentBusiness() b: string,
    @Param('productId', ParseUUIDPipe) p: string,
  ) {
    return this.s.productPrices(b, p);
  }
  @RequirePermissions('prices.manage')
  @Post('products/:productId/prices')
  createPrice(
    @CurrentUser() u: AuthUser,
    @CurrentBusiness() b: string,
    @Param('productId', ParseUUIDPipe) p: string,
    @Body() d: PriceDto,
  ) {
    return this.s.savePrice(u.sub, b, p, d);
  }
  @RequirePermissions('prices.manage')
  @Put('products/:productId/prices/:id')
  updatePrice(
    @CurrentUser() u: AuthUser,
    @CurrentBusiness() b: string,
    @Param('productId', ParseUUIDPipe) p: string,
    @Param('id', ParseUUIDPipe) i: string,
    @Body() d: PriceDto,
  ) {
    return this.s.savePrice(u.sub, b, p, d, i);
  }
  @RequirePermissions('prices.view')
  @Get('products/:productId/effective-price')
  effective(
    @CurrentBusiness() b: string,
    @Param('productId', ParseUUIDPipe) p: string,
    @Query('branchId', ParseUUIDPipe) br: string,
    @Query('unitId', ParseUUIDPipe) u: string,
    @Query('priceListId', ParseUUIDPipe) l: string,
  ) {
    return this.s.effective(b, p, br, u, l);
  }
}
