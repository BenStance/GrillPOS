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
export enum ProductType {
  INVENTORY = 'INVENTORY',
  INGREDIENT = 'INGREDIENT',
  FINISHED_GOOD = 'FINISHED_GOOD',
  SERVICE = 'SERVICE',
}
export enum ItemNature {
  BEVERAGE = 'BEVERAGE',
  FOOD = 'FOOD',
  MEAT = 'MEAT',
  OTHER = 'OTHER',
}
@Entity('products')
@Unique(['businessId', 'sku'])
@Index(['businessId', 'name'])
export class Product {
  @PrimaryGeneratedColumn('uuid') id!: string;
  @Column({ name: 'business_id', type: 'uuid' }) businessId!: string;
  @Column({ name: 'category_id', type: 'uuid' }) categoryId!: string;
  @Column({ name: 'base_unit_id', type: 'uuid' }) baseUnitId!: string;
  @Column({ name: 'tax_rate_id', type: 'uuid', nullable: true }) taxRateId!:
    string | null;
  @Column({ length: 100 }) sku!: string;
  @Column({ type: 'varchar', length: 100, nullable: true }) barcode!:
    string | null;
  @Column({ length: 200 }) name!: string;
  @Column({ type: 'text', nullable: true }) description!: string | null;
  @Column({ name: 'product_type', type: 'enum', enum: ProductType })
  productType!: ProductType;
  @Column({ name: 'item_nature', type: 'enum', enum: ItemNature })
  itemNature!: ItemNature;
  @Column({ name: 'track_inventory', default: true }) trackInventory!: boolean;
  @Column({ name: 'allow_negative_stock', default: false })
  allowNegativeStock!: boolean;
  @Column({
    name: 'minimum_stock',
    type: 'numeric',
    precision: 18,
    scale: 4,
    default: 0,
  })
  minimumStock!: string;
  @Column({
    name: 'standard_cost',
    type: 'numeric',
    precision: 18,
    scale: 2,
    default: 0,
  })
  standardCost!: string;
  @Column({ name: 'image_url', type: 'text', nullable: true }) imageUrl!:
    string | null;
  @Column({ name: 'created_by', type: 'uuid', nullable: true }) createdBy!:
    string | null;
  @Column({ name: 'updated_by', type: 'uuid', nullable: true }) updatedBy!:
    string | null;
  @Column({ name: 'is_active', default: true }) isActive!: boolean;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt!: Date | null;
}
