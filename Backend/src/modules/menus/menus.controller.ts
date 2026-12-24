import { RequiresPlanFeature } from '../../common/decorators/requires-plan-feature.decorator.js';
import { PlanFeatureGuard } from '../../common/guards/plan-feature.guard.js';
import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentBusiness } from '../../common/decorators/current-business.decorator.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Permissions } from '../../common/decorators/permissions.decorator.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { PermissionsGuard } from '../../common/guards/permissions.guard.js';
import { SubscriptionGuard } from '../../common/guards/subscription.guard.js';
import { TenantGuard } from '../../common/guards/tenant.guard.js';
import type { AuthUser } from '../../common/interfaces/auth-user.interface.js';
import {
  BooleanDto,
  BranchesDto,
  CategoryDto,
  IngredientsDto,
  MenuDto,
  MenuItemDto,
  RecipeDto,
  StationDto,
} from './menu.dto.js';
import { MenusService } from './menus.service.js';
@ApiTags('Menus and Recipes')
@ApiBearerAuth()
@RequiresPlanFeature('menus_recipes')
@UseGuards(JwtAuthGuard, TenantGuard, SubscriptionGuard, PermissionsGuard, PlanFeatureGuard)
@Controller()
export class MenusController {
  constructor(private s: MenusService) {}
  @Get('preparation-stations')
  @Permissions('preparation_stations.view')
  stations(@CurrentBusiness() b: string) {
    return this.s.stations(b);
  }
  @Post('preparation-stations')
  @Permissions('preparation_stations.manage')
  createStation(@CurrentBusiness() b: string, @Body() d: StationDto) {
    return this.s.createStation(b, d);
  }
  @Get('preparation-stations/:id')
  @Permissions('preparation_stations.view')
  station(
    @CurrentBusiness() b: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.s.station(b, id);
  }
  @Put('preparation-stations/:id')
  @Permissions('preparation_stations.manage')
  updateStation(
    @CurrentBusiness() b: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() d: StationDto,
  ) {
    return this.s.updateStation(b, id, d);
  }
  @Patch('preparation-stations/:id/status')
  @Permissions('preparation_stations.manage')
  stationStatus(
    @CurrentBusiness() b: string,
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() d: BooleanDto,
  ) {
    return this.s.stationStatus(b, id, d.value, u.sub);
  }
  @Get('menus') @Permissions('menus.view') menus(@CurrentBusiness() b: string) {
    return this.s.menus(b);
  }
  @Post('menus') @Permissions('menus.manage') createMenu(
    @CurrentBusiness() b: string,
    @Body() d: MenuDto,
  ) {
    return this.s.createMenu(b, d);
  }
  @Get('menus/:id') @Permissions('menus.view') menu(
    @CurrentBusiness() b: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.s.menu(b, id);
  }
  @Put('menus/:id') @Permissions('menus.manage') updateMenu(
    @CurrentBusiness() b: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() d: MenuDto,
  ) {
    return this.s.updateMenu(b, id, d);
  }
  @Patch('menus/:id/status') @Permissions('menus.manage') menuStatus(
    @CurrentBusiness() b: string,
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() d: BooleanDto,
  ) {
    return this.s.toggle('menus', b, id, 'is_active', d.value, u.sub);
  }
  @Post('menus/:id/set-default') @Permissions('menus.manage') setDefault(
    @CurrentBusiness() b: string,
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.s.defaultMenu(b, id, u.sub);
  }
  @Put('menus/:id/branches') @Permissions('menus.manage') branches(
    @CurrentBusiness() b: string,
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() d: BranchesDto,
  ) {
    return this.s.branches(b, id, d, u.sub);
  }
  @Get('menus/:menuId/categories') @Permissions('menus.view') categories(
    @CurrentBusiness() b: string,
    @Param('menuId', ParseUUIDPipe) id: string,
  ) {
    return this.s.categories(b, id);
  }
  @Post('menus/:menuId/categories') @Permissions('menus.manage') category(
    @CurrentBusiness() b: string,
    @Param('menuId', ParseUUIDPipe) id: string,
    @Body() d: CategoryDto,
  ) {
    return this.s.category(b, id, d);
  }
  @Patch('menus/:menuId/categories/:id/status')
  @Permissions('menus.manage')
  categoryStatus(
    @CurrentBusiness() b: string,
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() d: BooleanDto,
  ) {
    return this.s.toggle('menu_categories', b, id, 'is_active', d.value, u.sub);
  }
  @Get('menus/:menuId/items') @Permissions('menus.view') items(
    @CurrentBusiness() b: string,
    @Param('menuId', ParseUUIDPipe) id: string,
  ) {
    return this.s.items(b, id);
  }
  @Post('menus/:menuId/items') @Permissions('menus.manage') item(
    @CurrentBusiness() b: string,
    @Param('menuId', ParseUUIDPipe) id: string,
    @Body() d: MenuItemDto,
  ) {
    return this.s.item(b, id, d);
  }
  @Get('menu-items/:id') @Permissions('menus.view') getItem(
    @CurrentBusiness() b: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.s.itemDetails(b, id);
  }
  @Patch('menu-items/:id/availability')
  @Permissions('menus.manage')
  availability(
    @CurrentBusiness() b: string,
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() d: BooleanDto,
  ) {
    return this.s.toggle('menu_items', b, id, 'is_available', d.value, u.sub);
  }
  @Patch('menu-items/:id/status') @Permissions('menus.manage') itemStatus(
    @CurrentBusiness() b: string,
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() d: BooleanDto,
  ) {
    return this.s.toggle('menu_items', b, id, 'is_active', d.value, u.sub);
  }
  @Get('menu-items/:menuItemId/recipes') @Permissions('recipes.view') recipes(
    @CurrentBusiness() b: string,
    @Param('menuItemId', ParseUUIDPipe) id: string,
  ) {
    return this.s.recipes(b, id);
  }
  @Post('menu-items/:menuItemId/recipes') @Permissions('recipes.manage') recipe(
    @CurrentBusiness() b: string,
    @CurrentUser() u: AuthUser,
    @Param('menuItemId', ParseUUIDPipe) id: string,
    @Body() d: RecipeDto,
  ) {
    return this.s.recipe(b, id, u.sub, d);
  }
  @Get('recipes/:id') @Permissions('recipes.view') getRecipe(
    @CurrentBusiness() b: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.s.recipeDetails(b, id);
  }
  @Put('recipes/:id/ingredients') @Permissions('recipes.manage') ingredients(
    @CurrentBusiness() b: string,
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() d: IngredientsDto,
  ) {
    return this.s.ingredients(b, id, d, u.sub);
  }
  @Post('recipes/:id/activate') @Permissions('recipes.manage') activate(
    @CurrentBusiness() b: string,
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.s.activate(b, id, u.sub);
  }
  @Get('recipes/:id/cost') @Permissions('recipe_costs.view') cost(
    @CurrentBusiness() b: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.s.cost(b, id);
  }
}
