import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';

@Injectable()
export class CartRepository {
  constructor(private db: DatabaseService) {}

  async getOrCreateCart(userId: number) {
    let cart = await this.db.queryOne<any>('SELECT * FROM carts WHERE user_id = ?', [userId]);
    if (!cart) {
      const result = await this.db.execute('INSERT INTO carts (user_id) VALUES (?)', [userId]);
      cart = { id: result.insertId, user_id: userId };
    }
    return cart;
  }

  async getCartWithItems(userId: number) {
    const cart = await this.getOrCreateCart(userId);
    const items = await this.db.query<any>(
      'SELECT * FROM cart_items WHERE cart_id = ? ORDER BY created_at DESC',
      [cart.id],
    );
    const subtotal = items.reduce(
      (sum: number, item: any) => sum + parseFloat(item.price) * item.quantity,
      0,
    );
    return {
      ...cart,
      items,
      subtotal: parseFloat(subtotal.toFixed(2)),
      itemCount: items.reduce((sum: number, item: any) => sum + item.quantity, 0),
    };
  }

  async addItem(cartId: number, data: any) {
    await this.db.execute(
      `INSERT INTO cart_items (cart_id, product_id, seller_id, product_name, product_image, price, quantity)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE quantity = quantity + VALUES(quantity), price = VALUES(price)`,
      [cartId, data.productId, data.sellerId, data.productName, data.productImage || null, data.price, data.quantity || 1],
    );
  }

  async updateItem(cartId: number, itemId: number, quantity: number) {
    await this.db.execute(
      'UPDATE cart_items SET quantity = ? WHERE id = ? AND cart_id = ?',
      [quantity, itemId, cartId],
    );
  }

  async removeItem(cartId: number, itemId: number) {
    await this.db.execute('DELETE FROM cart_items WHERE id = ? AND cart_id = ?', [itemId, cartId]);
  }

  async clearCart(cartId: number) {
    await this.db.execute('DELETE FROM cart_items WHERE cart_id = ?', [cartId]);
  }
}
