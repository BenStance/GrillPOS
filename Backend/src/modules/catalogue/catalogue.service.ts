import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, IsNull, Repository } from 'typeorm';
import { Product } from '../catalog/products/entities/product.entity.js';
import { NumberSequencesService } from '../number-sequences/number-sequences.service.js';
import type {
  CategoryDto,
  ConversionDto,
  PriceDto,
  PriceListDto,
  UnitDto,
} from './dto/catalogue.dto.js';
import {
  PriceList,
  ProductCategory,
  ProductPrice,
  ProductUnitConversion,
  UnitOfMeasure,
} from './entities/catalogue.entities.js';
@Injectable()
export class CatalogueService {
  constructor(
    private db: DataSource,
    @InjectRepository(ProductCategory)
    private cats: Repository<ProductCategory>,
    @InjectRepository(UnitOfMeasure) private units: Repository<UnitOfMeasure>,
    @InjectRepository(ProductUnitConversion)
    private conv: Repository<ProductUnitConversion>,
    @InjectRepository(PriceList) private lists: Repository<PriceList>,
    @InjectRepository(ProductPrice) private prices: Repository<ProductPrice>,
    @InjectRepository(Product) private products: Repository<Product>,
    private numbers: NumberSequencesService,
  ) {}
  listCategories(b: string) {
    return this.cats.find({
      where: { businessId: b },
      order: { displayOrder: 'ASC', name: 'ASC' },
    });
  }
  async category(b: string, id: string) {
    const x = await this.cats.findOneBy({ businessId: b, id });
    if (!x) throw new NotFoundException('Category not found');
    return x;
  }
  async saveCategory(b: string, d: CategoryDto, id?: string) {
    if (d.parentId) {
      const p = await this.category(b, d.parentId);
      if (p.id === id || p.parentId === id)
        throw new BadRequestException('Circular category relationship');
    }
    return this.db.transaction(async (m) => {
      const repo = m.getRepository(ProductCategory);
      const x = id ? await this.category(b, id) : repo.create({ businessId: b });
      const code = id ? d.code ?? x.code : await this.numbers.nextIfConfigured(m, b, null, 'PRODUCT_CATEGORY') ?? d.code;
      if (!code) throw new BadRequestException('Category code is required when no number series is configured');
      Object.assign(x, { ...d, code: code.toUpperCase(), parentId: d.parentId ?? null });
      return repo.save(x);
    });
  }
  async deleteCategory(b: string, id: string) {
    if (
      await this.products.existsBy({
        businessId: b,
        categoryId: id,
        isActive: true,
      })
    )
      throw new ConflictException('Category has active products');
    await this.cats.softDelete({ businessId: b, id });
  }
  listUnits(b: string) {
    return this.units
      .createQueryBuilder('u')
      .where('u.business_id IS NULL OR u.business_id=:b', { b })
      .orderBy('u.name')
      .getMany();
  }
  async saveUnit(b: string, d: UnitDto, id?: string) {
    return this.db.transaction(async (m) => {
      const repo = m.getRepository(UnitOfMeasure);
      let x = id ? await repo.findOneBy({ id, businessId: b }) : null;
      if (id && !x) throw new NotFoundException('Unit not found');
      x ??= repo.create({ businessId: b });
      const code = id ? d.code ?? x.code : await this.numbers.nextIfConfigured(m, b, null, 'UNIT_OF_MEASURE') ?? d.code;
      if (!code) throw new BadRequestException('Unit code is required when no number series is configured');
      Object.assign(x, { ...d, code: code.toUpperCase() });
      return repo.save(x);
    });
  }
  conversions(b: string, p: string) {
    return this.conv.findBy({ businessId: b, productId: p });
  }
  async saveConversion(b: string, p: string, d: ConversionDto, id?: string) {
    if (Number(d.conversionFactor) <= 0)
      throw new BadRequestException('Conversion factor must be positive');
    const product = await this.products.findOneBy({ businessId: b, id: p });
    if (!product) throw new NotFoundException('Product not found');
    if (d.fromUnitId === d.toUnitId)
      throw new BadRequestException('Source and base units must be different');
    if (d.toUnitId !== product.baseUnitId)
      throw new BadRequestException(
        'Conversion target must be Product base unit',
      );
    if (id) {
      const duplicate = await this.conv
        .createQueryBuilder('conversion')
        .where('conversion.business_id = :businessId', { businessId: b })
        .andWhere('conversion.product_id = :productId', { productId: p })
        .andWhere('conversion.from_unit_id = :fromUnitId', { fromUnitId: d.fromUnitId })
        .andWhere('conversion.to_unit_id = :toUnitId', { toUnitId: d.toUnitId })
        .andWhere('conversion.id <> :id', { id })
        .getOne();
      if (duplicate) throw new ConflictException('A conversion already exists for this source and base unit');
    }
    const [sourceUnit, baseUnit] = await Promise.all([
      this.units.findOne({
        where: [
          { id: d.fromUnitId, businessId: b },
          { id: d.fromUnitId, businessId: IsNull() },
        ],
      }),
      this.units.findOne({
        where: [
          { id: d.toUnitId, businessId: b },
          { id: d.toUnitId, businessId: IsNull() },
        ],
      }),
    ]);
    if (!sourceUnit?.isActive || !baseUnit?.isActive)
      throw new BadRequestException('Choose active units available to this business');
    if (sourceUnit.unitType !== baseUnit.unitType)
      throw new BadRequestException('Source and base units must use the same measurement type');

    if (id) {
      const existing = await this.conv.findOneBy({ businessId: b, productId: p, id });
      if (!existing) throw new NotFoundException('Unit conversion not found');
      Object.assign(existing, {
        fromUnitId: d.fromUnitId,
        toUnitId: d.toUnitId,
        conversionFactor: d.conversionFactor,
        isPurchaseUnit: d.isPurchaseUnit ?? false,
        isSalesUnit: d.isSalesUnit ?? false,
        isActive: true,
      });
      return this.conv.save(existing);
    }
    // Re-submitting a conversion for the same source/base pair updates its
    // factor and usage flags. The database unique key makes this a single,
    // race-safe operation instead of a duplicate-key 500.
    await this.conv.upsert(
      {
        businessId: b,
        productId: p,
        fromUnitId: d.fromUnitId,
        toUnitId: d.toUnitId,
        conversionFactor: d.conversionFactor,
        isPurchaseUnit: d.isPurchaseUnit ?? false,
        isSalesUnit: d.isSalesUnit ?? false,
        isActive: true,
      },
      ['productId', 'fromUnitId', 'toUnitId'],
    );
    return this.conv.findOneBy({
      businessId: b,
      productId: p,
      fromUnitId: d.fromUnitId,
      toUnitId: d.toUnitId,
    });
  }
  async deactivateConversion(b: string, p: string, id: string) {
    const conversion = await this.conv.findOneBy({ businessId: b, productId: p, id });
    if (!conversion) throw new NotFoundException('Unit conversion not found');
    // Preserve the row for historical documents; inactive mappings are not
    // offered for new purchasing/sales operations.
    conversion.isActive = false;
    return this.conv.save(conversion);
  }
  listPriceLists(b: string) {
    return this.lists.findBy({ businessId: b });
  }
  async savePriceList(b: string, d: PriceListDto, id?: string) {
    if (d.startsAt && d.endsAt && d.startsAt >= d.endsAt)
      throw new BadRequestException('Start must precede end');
    return this.db.transaction(async (m) => {
      if (d.isDefault)
        await m
          .getRepository(PriceList)
          .update({ businessId: b, isDefault: true }, { isDefault: false });
      let x = id
        ? await m.getRepository(PriceList).findOneBy({ businessId: b, id })
        : null;
      x ??= m.getRepository(PriceList).create({ businessId: b });
      const code = id ? d.code ?? x.code : await this.numbers.nextIfConfigured(m, b, null, 'PRICE_LIST') ?? d.code;
      if (!code) throw new BadRequestException('Price list code is required when no number series is configured');
      Object.assign(x, {
        ...d,
        code: code.toUpperCase(),
        startsAt: d.startsAt ? new Date(d.startsAt) : null,
        endsAt: d.endsAt ? new Date(d.endsAt) : null,
      });
      return m.getRepository(PriceList).save(x);
    });
  }
  productPrices(b: string, p: string) {
    return this.prices.findBy({ businessId: b, productId: p });
  }
  async savePrice(
    user: string,
    b: string,
    p: string,
    d: PriceDto,
    id?: string,
  ) {
    if (Number(d.sellingPrice) < 0)
      throw new BadRequestException('Price cannot be negative');
    if (d.startsAt && d.endsAt && d.startsAt >= d.endsAt)
      throw new BadRequestException('Start must precede end');
    const overlap = await this.prices
      .createQueryBuilder('x')
      .where(
        'x.business_id=:b AND x.product_id=:p AND x.price_list_id=:l AND x.unit_id=:u AND x.is_active=true',
        { b, p, l: d.priceListId, u: d.unitId },
      )
      .andWhere(d.branchId ? 'x.branch_id=:br' : 'x.branch_id IS NULL', {
        br: d.branchId,
      })
      .andWhere(id ? 'x.id<>:id' : 'TRUE', { id })
      .andWhere(
        '(x.ends_at IS NULL OR x.ends_at>:start) AND (:end::timestamptz IS NULL OR x.starts_at IS NULL OR x.starts_at<:end)',
        {
          start: d.startsAt ?? new Date(0).toISOString(),
          end: d.endsAt ?? null,
        },
      )
      .getOne();
    if (overlap) throw new ConflictException('Active price period overlaps');
    let x = id
      ? await this.prices.findOneBy({ businessId: b, productId: p, id })
      : null;
    x ??= this.prices.create({ businessId: b, productId: p, createdBy: user });
    Object.assign(x, {
      ...d,
      branchId: d.branchId ?? null,
      startsAt: d.startsAt ? new Date(d.startsAt) : null,
      endsAt: d.endsAt ? new Date(d.endsAt) : null,
      updatedBy: user,
    });
    return this.prices.save(x);
  }
  async effective(
    b: string,
    p: string,
    branchId: string,
    unitId: string,
    listId: string,
    at = new Date(),
  ) {
    const x = await this.prices
      .createQueryBuilder('x')
      .where(
        'x.business_id=:b AND x.product_id=:p AND x.price_list_id=:l AND x.unit_id=:u AND x.is_active=true',
        { b, p, l: listId, u: unitId },
      )
      .andWhere(
        '(x.starts_at IS NULL OR x.starts_at<=:at) AND (x.ends_at IS NULL OR x.ends_at>:at)',
        { at },
      )
      .andWhere('(x.branch_id=:br OR x.branch_id IS NULL)', { br: branchId })
      .orderBy('CASE WHEN x.branch_id IS NULL THEN 1 ELSE 0 END', 'ASC')
      .getOne();
    if (!x) throw new NotFoundException('No effective price configured');
    return x;
  }
}
