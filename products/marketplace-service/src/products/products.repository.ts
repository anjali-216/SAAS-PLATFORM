import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';

@Injectable()
export class ProductsRepository {
  constructor(private db: DatabaseService) {}

  async findAll(filters: any) {
    const conditions: string[] = [];
    // showAll is only meaningful when scoped to a seller (My Listings); public feed always shows active only
    if (!filters.showAll || filters.sellerId === undefined) {
      conditions.push('p.is_active = TRUE');
    }
    const params: any[] = [];

    if (filters.search) {
      conditions.push('(p.name LIKE ? OR p.description LIKE ?)');
      params.push(`%${filters.search}%`, `%${filters.search}%`);
    }
    if (filters.categoryId) { conditions.push('p.category_id = ?'); params.push(filters.categoryId); }
    if (filters.minPrice !== undefined) { conditions.push('p.price >= ?'); params.push(filters.minPrice); }
    if (filters.maxPrice !== undefined) { conditions.push('p.price <= ?'); params.push(filters.maxPrice); }
    if (filters.isFeatured !== undefined) { conditions.push('p.is_featured = ?'); params.push(filters.isFeatured ? 1 : 0); }
    if (filters.sellerId !== undefined) { conditions.push('p.seller_id = ?'); params.push(filters.sellerId); }

    const where = `WHERE ${conditions.join(' AND ')}`;
    let orderBy = 'ORDER BY p.created_at DESC';
    if (filters.sortBy === 'price_asc') orderBy = 'ORDER BY p.price ASC';
    else if (filters.sortBy === 'price_desc') orderBy = 'ORDER BY p.price DESC';

    const page = Math.max(parseInt(filters.page) || 1, 1);
    const limit = Math.min(parseInt(filters.limit) || 20, 100);
    const offset = (page - 1) * limit;

    const countResult = await this.db.queryOne<any>(
      `SELECT COUNT(*) as total FROM products p ${where}`,
      params,
    );
    const total = countResult?.total || 0;

    const products = await this.db.query(
      `SELECT p.*, c.name as category_name,
        (SELECT url FROM product_images WHERE product_id = p.id AND is_primary = TRUE LIMIT 1) as primary_image,
        COALESCE(i.quantity, 0) as stock_quantity
       FROM products p
       LEFT JOIN categories c ON p.category_id = c.id
       LEFT JOIN inventory i ON i.product_id = p.id
       ${where} ${orderBy} LIMIT ? OFFSET ?`,
      [...params, limit, offset],
    );

    return { products, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async findById(id: number, activeOnly = true) {
    const filter = activeOnly ? 'AND p.is_active = TRUE' : '';
    const product = await this.db.queryOne<any>(
      `SELECT p.*, c.name as category_name, COALESCE(i.quantity, 0) as stock_quantity
       FROM products p
       LEFT JOIN categories c ON p.category_id = c.id
       LEFT JOIN inventory i ON i.product_id = p.id
       WHERE p.id = ? ${filter}`,
      [id],
    );
    if (!product) return null;
    product.images = await this.db.query(
      'SELECT * FROM product_images WHERE product_id = ? ORDER BY sort_order',
      [id],
    );
    if (product.tags && typeof product.tags === 'string') {
      try { product.tags = JSON.parse(product.tags); } catch { product.tags = []; }
    }
    return product;
  }

  async create(data: any) {
    const slug = `${data.name.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '')}-${Date.now()}`;
    const result = await this.db.execute(
      `INSERT INTO products (seller_id, category_id, name, slug, description, price, compare_at_price, sku, is_featured, tags)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        data.sellerId,
        data.categoryId || null,
        data.name,
        slug,
        data.description || null,
        data.price,
        data.compareAtPrice || null,
        data.sku || null,
        data.isFeatured ? 1 : 0,
        data.tags ? JSON.stringify(data.tags) : null,
      ],
    );
    const productId = result.insertId;

    await this.db.execute(
      'INSERT INTO inventory (product_id, quantity) VALUES (?, ?) ON DUPLICATE KEY UPDATE quantity = VALUES(quantity)',
      [productId, data.quantity || 0],
    );

    if (data.images?.length) {
      for (let i = 0; i < data.images.length; i++) {
        await this.db.execute(
          'INSERT INTO product_images (product_id, url, is_primary, sort_order) VALUES (?, ?, ?, ?)',
          [productId, data.images[i], i === 0 ? 1 : 0, i],
        );
      }
    }
    return this.findById(productId);
  }

  async update(id: number, data: any) {
    const fields: string[] = [];
    const values: any[] = [];
    if (data.name !== undefined) { fields.push('name = ?'); values.push(data.name); }
    if (data.description !== undefined) { fields.push('description = ?'); values.push(data.description); }
    if (data.price !== undefined) { fields.push('price = ?'); values.push(data.price); }
    if (data.categoryId !== undefined) { fields.push('category_id = ?'); values.push(data.categoryId); }
    if (data.isActive !== undefined) { fields.push('is_active = ?'); values.push(data.isActive ? 1 : 0); }
    if (data.isFeatured !== undefined) { fields.push('is_featured = ?'); values.push(data.isFeatured ? 1 : 0); }
    if (data.tags !== undefined) { fields.push('tags = ?'); values.push(JSON.stringify(data.tags)); }
    if (fields.length) {
      values.push(id);
      await this.db.execute(`UPDATE products SET ${fields.join(', ')} WHERE id = ?`, values);
    }
    if (data.quantity !== undefined) {
      await this.db.execute(
        'INSERT INTO inventory (product_id, quantity) VALUES (?, ?) ON DUPLICATE KEY UPDATE quantity = VALUES(quantity)',
        [id, data.quantity],
      );
    }
    return this.findById(id);
  }

  async softDelete(id: number) {
    await this.db.execute('UPDATE products SET is_active = FALSE WHERE id = ?', [id]);
  }
}
