import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { ProductsRepository } from './products.repository';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { QueryProductDto } from './dto/query-product.dto';
import { ResponseUtil } from '../utils/response.util';

@Injectable()
export class ProductsService {
  constructor(private productsRepository: ProductsRepository) {}

  async findAll(query: QueryProductDto) {
    const result = await this.productsRepository.findAll(query);
    return ResponseUtil.success('Products fetched', { products: result.products }, {
      total: result.total,
      page: result.page,
      limit: result.limit,
      totalPages: result.totalPages,
    });
  }

  async findOne(id: number) {
    const product = await this.productsRepository.findById(id);
    if (!product) throw new NotFoundException('Product not found');
    return ResponseUtil.success('Product fetched', { product });
  }

  async create(dto: CreateProductDto, sellerId: number) {
    const product = await this.productsRepository.create({ ...dto, sellerId });
    return ResponseUtil.success('Product created', { product });
  }

  async update(id: number, dto: UpdateProductDto, userId?: number, userRole?: string) {
    const existing = await this.productsRepository.findById(id, false);
    if (!existing) throw new NotFoundException('Product not found');
    if (userRole !== 'ADMIN' && existing.seller_id !== userId) {
      throw new ForbiddenException('You can only edit your own listings');
    }
    const product = await this.productsRepository.update(id, dto);
    return ResponseUtil.success('Product updated', { product });
  }

  async remove(id: number, userId?: number, userRole?: string) {
    const existing = await this.productsRepository.findById(id, false);
    if (!existing) throw new NotFoundException('Product not found');
    if (userRole !== 'ADMIN' && existing.seller_id !== userId) {
      throw new ForbiddenException('You can only delete your own listings');
    }
    await this.productsRepository.softDelete(id);
    return ResponseUtil.success('Product deleted');
  }
}
