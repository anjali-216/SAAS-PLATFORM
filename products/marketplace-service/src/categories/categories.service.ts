import { Injectable, ConflictException } from '@nestjs/common';
import { CategoriesRepository } from './categories.repository';
import { CreateCategoryDto } from './dto/create-category.dto';
import { ResponseUtil } from '../utils/response.util';

@Injectable()
export class CategoriesService {
  constructor(private categoriesRepository: CategoriesRepository) {}

  async findAll() {
    const categories = await this.categoriesRepository.findAll();
    return ResponseUtil.success('Categories fetched', { categories });
  }

  async create(dto: CreateCategoryDto) {
    const slug = dto.name.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
    const existing = await this.categoriesRepository.findBySlug(slug);
    if (existing) throw new ConflictException('Category already exists');
    const category = await this.categoriesRepository.create({ ...dto, slug });
    return ResponseUtil.success('Category created', { category });
  }
}
