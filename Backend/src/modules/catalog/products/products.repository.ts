import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ILike, Repository } from 'typeorm';
import type { ProductQueryDto } from './dto/product-query.dto.js';
import { Product } from './entities/product.entity.js';
@Injectable()
export class ProductsRepository {
  constructor(@InjectRepository(Product) private repo: Repository<Product>) {}
  create(data: Partial<Product>) {
    return this.repo.save(this.repo.create(data));
  }
  findOne(businessId: string, id: string) {
    return this.repo.findOneBy({ businessId, id });
  }
  async findAll(businessId: string, q: ProductQueryDto) {
    const where = {
      businessId,
      ...(q.categoryId ? { categoryId: q.categoryId } : {}),
      ...(q.productType ? { productType: q.productType } : {}),
      ...(q.isActive !== undefined ? { isActive: q.isActive } : {}),
      ...(q.search ? { name: ILike(`%${q.search}%`) } : {}),
    };
    const [data, total] = await this.repo.findAndCount({
      where,
      take: q.limit,
      skip: (q.page - 1) * q.limit,
      order: { name: q.sortOrder },
    });
    return { data, meta: { page: q.page, limit: q.limit, total } };
  }
  async update(businessId: string, id: string, data: Partial<Product>) {
    await this.repo.update({ businessId, id }, data);
    return this.findOne(businessId, id);
  }
}
