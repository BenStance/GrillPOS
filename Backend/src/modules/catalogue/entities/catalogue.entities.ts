import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from 'typeorm';
export enum CategoryType {
  BEVERAGE = 'BEVERAGE',
  FOOD = 'FOOD',
  MEAT = 'MEAT',
  INGREDIENT = 'INGREDIENT',
  CONSUMABLE = 'CONSUMABLE',
  OTHER = 'OTHER',
}
export enum UnitType {
  COUNT = 'COUNT',
  WEIGHT = 'WEIGHT',
  VOLUME = 'VOLUME',
}
export enum ItemNature {
  BEVERAGE = 'BEVERAGE',
  FOOD = 'FOOD',
  MEAT = 'MEAT',
  OTHER = 'OTHER',
}
@Entity('product_categories')
@Unique(['businessId', 'code'])
@Index(['businessId', 'code'])
export class ProductCategory {
  @PrimaryGeneratedColumn('uuid') id!: string;
  @Column({ name: 'business_id', type: 'uuid' }) businessId!: string;
  @Column({ name: 'parent_id', type: 'uuid', nullable: true }) parentId!:
    string | null;
  @Column({ length: 50 }) code!: string;
  @Column({ length: 150 }) name!: string;
  @Column({ type: 'text', nullable: true }) description!: string | null;
  @Column({ name: 'category_type', type: 'enum', enum: CategoryType })
  categoryType!: CategoryType;
  @Column({ name: 'display_order', default: 0 }) displayOrder!: number;
  @Column({ name: 'is_active', default: true }) isActive!: boolean;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt!: Date | null;
}
@Entity('units_of_measure')
@Index(['businessId', 'code'], { unique: true })
export class UnitOfMeasure {
  @PrimaryGeneratedColumn('uuid') id!: string;
  @Column({ name: 'business_id', type: 'uuid', nullable: true }) businessId!:
    string | null;
  @Column({ length: 30 }) code!: string;
  @Column({ length: 100 }) name!: string;
  @Column({ length: 20 }) symbol!: string;
  @Column({ name: 'unit_type', type: 'enum', enum: UnitType })
  unitType!: UnitType;
  @Column({ name: 'decimal_precision', default: 4 }) decimalPrecision!: number;
  @Column({ name: 'is_system_unit', default: false }) isSystemUnit!: boolean;
  @Column({ name: 'is_active', default: true }) isActive!: boolean;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
@Entity('product_branches')
@Unique(['productId', 'branchId'])
@Index(['branchId', 'isAvailable'])
export class ProductBranch {
  @PrimaryGeneratedColumn('uuid') id!: string;
  @Column({ name: 'business_id', type: 'uuid' }) businessId!: string;
  @Column({ name: 'product_id', type: 'uuid' }) productId!: string;
  @Column({ name: 'branch_id', type: 'uuid' }) branchId!: string;
  @Column({ name: 'is_available', default: true }) isAvailable!: boolean;
  @Column({
    name: 'minimum_stock',
    type: 'numeric',
    precision: 18,
    scale: 4,
    nullable: true,
  })
  minimumStock!: string | null;
  @Column({ name: 'preferred_stock_location_id', type: 'uuid', nullable: true })
  preferredStockLocationId!: string | null;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
@Entity('product_unit_conversions')
@Unique(['productId', 'fromUnitId', 'toUnitId'])
@Index(['productId', 'isActive'])
export class ProductUnitConversion {
  @PrimaryGeneratedColumn('uuid') id!: string;
  @Column({ name: 'business_id', type: 'uuid' }) businessId!: string;
  @Column({ name: 'product_id', type: 'uuid' }) productId!: string;
  @Column({ name: 'from_unit_id', type: 'uuid' }) fromUnitId!: string;
  @Column({ name: 'to_unit_id', type: 'uuid' }) toUnitId!: string;
  @Column({
    name: 'conversion_factor',
    type: 'numeric',
    precision: 18,
    scale: 6,
  })
  conversionFactor!: string;
  @Column({ name: 'is_purchase_unit', default: false })
  isPurchaseUnit!: boolean;
  @Column({ name: 'is_sales_unit', default: false }) isSalesUnit!: boolean;
  @Column({ name: 'is_active', default: true }) isActive!: boolean;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
@Entity('price_lists')
@Unique(['businessId', 'code'])
export class PriceList {
  @PrimaryGeneratedColumn('uuid') id!: string;
  @Column({ name: 'business_id', type: 'uuid' }) businessId!: string;
  @Column({ length: 50 }) code!: string;
  @Column({ length: 150 }) name!: string;
  @Column({ type: 'text', nullable: true }) description!: string | null;
  @Column({ name: 'starts_at', type: 'timestamptz', nullable: true })
  startsAt!: Date | null;
  @Column({ name: 'ends_at', type: 'timestamptz', nullable: true })
  endsAt!: Date | null;
  @Column({ name: 'is_default', default: false }) isDefault!: boolean;
  @Column({ name: 'is_active', default: true }) isActive!: boolean;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
@Entity('product_prices')
@Index(['productId', 'branchId', 'isActive'])
@Index(['priceListId', 'isActive'])
export class ProductPrice {
  @PrimaryGeneratedColumn('uuid') id!: string;
  @Column({ name: 'business_id', type: 'uuid' }) businessId!: string;
  @Column({ name: 'product_id', type: 'uuid' }) productId!: string;
  @Column({ name: 'price_list_id', type: 'uuid' }) priceListId!: string;
  @Column({ name: 'branch_id', type: 'uuid', nullable: true }) branchId!:
    string | null;
  @Column({ name: 'unit_id', type: 'uuid' }) unitId!: string;
  @Column({ name: 'selling_price', type: 'numeric', precision: 18, scale: 2 })
  sellingPrice!: string;
  @Column({ name: 'tax_inclusive' }) taxInclusive!: boolean;
  @Column({ name: 'starts_at', type: 'timestamptz', nullable: true })
  startsAt!: Date | null;
  @Column({ name: 'ends_at', type: 'timestamptz', nullable: true })
  endsAt!: Date | null;
  @Column({ name: 'is_active', default: true }) isActive!: boolean;
  @Column({ name: 'created_by', type: 'uuid', nullable: true }) createdBy!:
    string | null;
  @Column({ name: 'updated_by', type: 'uuid', nullable: true }) updatedBy!:
    string | null;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
