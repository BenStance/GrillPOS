import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import { relative, resolve, sep } from 'node:path';
import { access, unlink } from 'node:fs/promises';
import type { AuthUser } from '../../../common/interfaces/auth-user.interface.js';
import type { CreateProductDto } from './dto/create-product.dto.js';
import type { ProductQueryDto } from './dto/product-query.dto.js';
import type { UpdateProductDto } from './dto/update-product.dto.js';
import { ProductsRepository } from './products.repository.js';
import { NumberSequencesService } from '../../number-sequences/number-sequences.service.js';
import { Product } from './entities/product.entity.js';
import {
  PRODUCT_IMAGE_DIRECTORY,
  type ProductImageFile,
} from './product-image.storage.js';
@Injectable()
export class ProductsService {
  constructor(
    private products: ProductsRepository,
    private db: DataSource,
    private numbers: NumberSequencesService,
  ) {}
  private async validateReferences(
    businessId: string,
    categoryId?: string,
    unitId?: string,
    taxRateId?: string,
  ) {
    if (categoryId) {
      const [category] = await this.db.query(
        `SELECT id FROM product_categories WHERE id=$1 AND business_id=$2
         AND deleted_at IS NULL`,
        [categoryId, businessId],
      );
      if (!category) throw new BadRequestException('Invalid product category');
    }
    if (unitId) {
      const [unit] = await this.db.query(
        `SELECT id FROM units_of_measure WHERE id=$1
         AND (business_id IS NULL OR business_id=$2) AND is_active=true`,
        [unitId, businessId],
      );
      if (!unit) throw new BadRequestException('Invalid base unit');
    }
    if (taxRateId) {
      const [tax] = await this.db.query(
        `SELECT id FROM tax_rates WHERE id=$1 AND business_id=$2 AND is_active=true`,
        [taxRateId, businessId],
      );
      if (!tax) throw new BadRequestException('Invalid tax rate');
    }
  }
  async create(user: AuthUser, dto: CreateProductDto) {
    await this.validateReferences(
      user.businessId!, dto.categoryId, dto.baseUnitId, dto.taxRateId,
    );
    try {
      return await this.db.transaction(async (m) => {
        const sku = (await this.numbers.nextIfConfigured(m, user.businessId!, null, 'PRODUCT') ?? dto.sku)?.trim().toUpperCase();
        if (!sku) throw new BadRequestException('SKU is required when no number series is configured');
        const repo = m.getRepository(Product);
        return repo.save(repo.create({ ...dto, sku, barcode: dto.barcode?.trim() || null, businessId: user.businessId!, createdBy: user.sub, updatedBy: user.sub }));
      });
    } catch (error: unknown) {
      if ((error as { code?: string }).code === '23505')
        throw new ConflictException('SKU or barcode already exists');
      throw error;
    }
  }
  findAll(user: AuthUser, q: ProductQueryDto) {
    return this.products.findAll(user.businessId!, q);
  }
  async findOne(user: AuthUser, id: string) {
    const result = await this.products.findOne(user.businessId!, id);
    if (!result) throw new NotFoundException('Product not found');
    return result;
  }
  async update(user: AuthUser, id: string, dto: UpdateProductDto) {
    await this.findOne(user, id);
    await this.validateReferences(
      user.businessId!, dto.categoryId, dto.baseUnitId, dto.taxRateId,
    );
    try {
      return await this.products.update(user.businessId!, id, {
        ...dto,
        ...(dto.sku ? { sku: dto.sku.trim().toUpperCase() } : {}),
        ...(dto.barcode !== undefined
          ? { barcode: dto.barcode.trim() || null }
          : {}),
        updatedBy: user.sub,
      });
    } catch (error: unknown) {
      if ((error as { code?: string }).code === '23505')
        throw new ConflictException('SKU or barcode already exists');
      throw error;
    }
  }
  async attachImage(user: AuthUser, id: string, file?: ProductImageFile) {
    if (!file) throw new BadRequestException('Product image is required');
    try {
      const product = await this.findOne(user, id);
      const storedPath = relative(PRODUCT_IMAGE_DIRECTORY, file.path).replaceAll(
        '\\',
        '/',
      );
      const updated = await this.products.update(user.businessId!, id, {
        imageUrl: storedPath,
        updatedBy: user.sub,
      });
      if (product.imageUrl) {
        const previous = this.resolveImage(product.imageUrl);
        if (previous !== file.path) void unlink(previous).catch(() => undefined);
      }
      return updated;
    } catch (error) {
      void unlink(file.path).catch(() => undefined);
      throw error;
    }
  }
  async image(user: AuthUser, id: string) {
    const product = await this.findOne(user, id);
    if (!product.imageUrl) throw new NotFoundException('Product image not found');
    const path = this.resolveImage(product.imageUrl);
    try {
      await access(path);
    } catch {
      throw new NotFoundException('Product image not found');
    }
    const extension = path.split('.').pop()?.toLowerCase();
    const contentType = extension === 'png' ? 'image/png' : extension === 'webp' ? 'image/webp' : 'image/jpeg';
    return { path, contentType };
  }
  private resolveImage(storedPath: string) {
    const path = resolve(PRODUCT_IMAGE_DIRECTORY, storedPath);
    if (!path.startsWith(`${PRODUCT_IMAGE_DIRECTORY}${sep}`))
      throw new BadRequestException('Invalid product image path');
    return path;
  }
}
