import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';

@Injectable()
export class CategoriesRepository {
  constructor(private db: DatabaseService) {}

  async findAll() {
    return this.db.query('SELECT * FROM categories WHERE is_active = TRUE ORDER BY name');
  }

  async findById(id: number) {
    return this.db.queryOne('SELECT * FROM categories WHERE id = ?', [id]);
  }

  async findBySlug(slug: string) {
    return this.db.queryOne('SELECT * FROM categories WHERE slug = ?', [slug]);
  }

  async create(data: { name: string; slug: string; description?: string; imageUrl?: string }) {
    const result = await this.db.execute(
      'INSERT INTO categories (name, slug, description, image_url) VALUES (?, ?, ?, ?)',
      [data.name, data.slug, data.description || null, data.imageUrl || null],
    );
    return this.findById(result.insertId);
  }
}
