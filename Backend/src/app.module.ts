import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';
import configuration from './config/configuration.js';
import { envValidationSchema } from './config/env.validation.js';
import { DatabaseModule } from './database/database.module.js';
import { HealthModule } from './health/health.module.js';
import { RequestLoggerMiddleware } from './common/middleware/request-logger.middleware.js';
import { ProductsModule } from './modules/catalog/products/products.module.js';
import { AuditModule } from './modules/audit/audit.module.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { BranchesModule } from './modules/branches/branches.module.js';
import { BusinessesModule } from './modules/businesses/businesses.module.js';
import { EmailModule } from './modules/email/email.module.js';
import { StockLocationsModule } from './modules/stock-locations/stock-locations.module.js';
import { SubscriptionsModule } from './modules/subscriptions/subscriptions.module.js';
import { PermissionsModule } from './modules/permissions/permissions.module.js';
import { RolesModule } from './modules/roles/roles.module.js';
import { SettingsModule } from './modules/settings/settings.module.js';
import { TaxRatesModule } from './modules/tax-rates/tax-rates.module.js';
import { NumberSequencesModule } from './modules/number-sequences/number-sequences.module.js';
import { CatalogueModule } from './modules/catalogue/catalogue.module.js';
import { UsersModule } from './modules/users/users.module.js';
import { SuppliersModule } from './modules/suppliers/suppliers.module.js';
import { CustomerGroupsModule } from './modules/customer-groups/customer-groups.module.js';
import { InventoryModule } from './modules/inventory/inventory.module.js';
import { PurchasingModule } from './modules/purchasing/purchasing.module.js';
import { MenusModule } from './modules/menus/menus.module.js';
import { ServiceTablesModule } from './modules/service-tables/service-tables.module.js';
import { ShiftsModule } from './modules/shifts/shifts.module.js';
import { SalesModule } from './modules/sales/sales.module.js';
import { FulfilmentModule } from './modules/fulfilment/fulfilment.module.js';
import { ExpensesModule } from './modules/expenses/expenses.module.js';
import { ReportsModule } from './modules/reports/reports.module.js';
import { ApprovalsModule } from './modules/approvals/approvals.module.js';
import { ControlledConsumptionModule } from './modules/controlled-consumption/controlled-consumption.module.js';
import { BeverageControlModule } from './modules/beverage-control/beverage-control.module.js';
import { InventoryVarianceModule } from './modules/inventory-variance/inventory-variance.module.js';
import { NotificationsModule } from './modules/notifications/notifications.module.js';
import { AccountsPayableModule } from './modules/accounts-payable/accounts-payable.module.js';
import { PaymentReconciliationModule } from './modules/payment-reconciliation/payment-reconciliation.module.js';
import { AccountingModule } from './modules/accounting/accounting.module.js';
import { AdvancedReportingModule } from './modules/advanced-reporting/advanced-reporting.module.js';
import { MultiBranchModule } from './modules/multi-branch/multi-branch.module.js';
import { PlatformModule } from './modules/platform/platform.module.js';
import { DashboardModule } from './modules/dashboard/dashboard.module.js';
@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration],
      validationSchema: envValidationSchema,
    }),
    ThrottlerModule.forRoot([{ ttl: 60000, limit: 100 }]),
    DatabaseModule,
    AuditModule,
    EmailModule,
    AuthModule,
    BusinessesModule,
    SubscriptionsModule,
    BranchesModule,
    StockLocationsModule,
    PermissionsModule,
    RolesModule,
    SettingsModule,
    TaxRatesModule,
    NumberSequencesModule,
    CatalogueModule,
    UsersModule,
    ProductsModule,
    SuppliersModule,
    CustomerGroupsModule,
    InventoryModule,
    PurchasingModule,
    MenusModule,
    ServiceTablesModule,
    ShiftsModule,
    SalesModule,
    FulfilmentModule,
    ExpensesModule,
    ReportsModule,
    ApprovalsModule,
    ControlledConsumptionModule,
    BeverageControlModule,
    InventoryVarianceModule,
    NotificationsModule,
    AccountsPayableModule,
    PaymentReconciliationModule,
    AccountingModule,
    AdvancedReportingModule,
    MultiBranchModule,
    PlatformModule,
    DashboardModule,
    HealthModule,
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(RequestLoggerMiddleware).forRoutes('{*path}');
  }
}
