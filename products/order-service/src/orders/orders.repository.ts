import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';

@Injectable()
export class OrdersRepository {
  constructor(private db: DatabaseService) {}

  private parseOrder(order: any) {
    if (!order) return null;
    if (order.shipping_address && typeof order.shipping_address === 'string') {
      try { order.shipping_address = JSON.parse(order.shipping_address); } catch {}
    }
    if (order.status_history && typeof order.status_history === 'string') {
      try { order.status_history = JSON.parse(order.status_history); } catch { order.status_history = []; }
    }
    if (!order.status_history) order.status_history = [];
    return order;
  }

  // Creates one order per seller from the provided data array
  async createMany(orders: Array<{
    userId: number;
    sellerId: number;
    sellerName: string;
    orderNumber: string;
    subtotal: number;
    shippingFee: number;
    total: number;
    shippingAddress: any;
    notes?: string;
    items: Array<{ productId: number; productName: string; productImage?: string; price: number; quantity: number }>;
  }>) {
    const created = [];
    for (const data of orders) {
      const history = JSON.stringify([{
        status: 'PENDING_APPROVAL',
        at: new Date().toISOString(),
        note: 'Order placed — awaiting seller approval. Payment authorized.',
      }]);
      const result = await this.db.execute(
        `INSERT INTO orders
           (user_id, seller_id, seller_name, order_number, status, payment_status,
            subtotal, shipping_fee, total, shipping_address, notes, status_history)
         VALUES (?, ?, ?, ?, 'PENDING_APPROVAL', 'authorized', ?, ?, ?, ?, ?, ?)`,
        [
          data.userId,
          data.sellerId,
          data.sellerName,
          data.orderNumber,
          data.subtotal,
          data.shippingFee,
          data.total,
          JSON.stringify(data.shippingAddress),
          data.notes || null,
          history,
        ],
      );
      const orderId = result.insertId;
      for (const item of data.items) {
        await this.db.execute(
          `INSERT INTO order_items
             (order_id, product_id, product_name, product_image, price, quantity, subtotal)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [orderId, item.productId, item.productName, item.productImage || null,
           item.price, item.quantity, parseFloat(item.price as any) * item.quantity],
        );
      }
      created.push(await this.findById(orderId));
    }
    return created;
  }

  async findById(id: number) {
    const order = await this.db.queryOne<any>('SELECT * FROM orders WHERE id = ?', [id]);
    if (!order) return null;
    order.items = await this.db.query('SELECT * FROM order_items WHERE order_id = ?', [id]);
    return this.parseOrder(order);
  }

  async findByUserId(userId: number, page = 1, limit = 10) {
    const offset = (page - 1) * limit;
    const orders = await this.db.query<any>(
      'SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC LIMIT ? OFFSET ?',
      [userId, limit, offset],
    );
    const countResult = await this.db.queryOne<any>('SELECT COUNT(*) as total FROM orders WHERE user_id = ?', [userId]);
    for (const order of orders) {
      order.items = await this.db.query('SELECT * FROM order_items WHERE order_id = ?', [order.id]);
      this.parseOrder(order);
    }
    return { orders, total: countResult?.total || 0 };
  }

  async findBySellerId(sellerId: number, statusFilter?: string, page = 1, limit = 20) {
    const offset = (page - 1) * limit;
    const where = statusFilter ? 'WHERE seller_id = ? AND status = ?' : 'WHERE seller_id = ?';
    const params: any[] = statusFilter ? [sellerId, statusFilter, limit, offset] : [sellerId, limit, offset];
    const countParams: any[] = statusFilter ? [sellerId, statusFilter] : [sellerId];

    const orders = await this.db.query<any>(
      `SELECT * FROM orders ${where} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
      params,
    );
    const countResult = await this.db.queryOne<any>(
      `SELECT COUNT(*) as total FROM orders ${where}`,
      countParams,
    );
    for (const order of orders) {
      order.items = await this.db.query('SELECT * FROM order_items WHERE order_id = ?', [order.id]);
      this.parseOrder(order);
    }
    return { orders, total: countResult?.total || 0 };
  }

  async findAll(page = 1, limit = 20) {
    const offset = (page - 1) * limit;
    const orders = await this.db.query<any>(
      'SELECT * FROM orders ORDER BY created_at DESC LIMIT ? OFFSET ?',
      [limit, offset],
    );
    const countResult = await this.db.queryOne<any>('SELECT COUNT(*) as total FROM orders');
    for (const order of orders) {
      order.items = await this.db.query('SELECT * FROM order_items WHERE order_id = ?', [order.id]);
      this.parseOrder(order);
    }
    return { orders, total: countResult?.total || 0 };
  }

  async approve(orderId: number) {
    const history = await this.getHistory(orderId);
    history.push({ status: 'APPROVED', at: new Date().toISOString(), note: 'Seller approved. Payment captured. Stock reserved.' });
    await this.db.execute(
      `UPDATE orders SET status = 'APPROVED', payment_status = 'captured',
       status_history = ?, updated_at = NOW() WHERE id = ?`,
      [JSON.stringify(history), orderId],
    );
    return this.findById(orderId);
  }

  async reject(orderId: number, reason: string) {
    const history = await this.getHistory(orderId);
    history.push({ status: 'REJECTED', at: new Date().toISOString(), note: `Rejected: ${reason}. Payment authorization released.` });
    await this.db.execute(
      `UPDATE orders SET status = 'REJECTED', payment_status = 'released',
       rejection_reason = ?, status_history = ?, updated_at = NOW() WHERE id = ?`,
      [reason, JSON.stringify(history), orderId],
    );
    return this.findById(orderId);
  }

  async advance(orderId: number, status: string) {
    const noteMap: Record<string, string> = {
      SHIPPED:   'Order shipped by seller.',
      DELIVERED: 'Order delivered to buyer.',
    };
    const history = await this.getHistory(orderId);
    history.push({ status, at: new Date().toISOString(), note: noteMap[status] || `Status changed to ${status}` });
    await this.db.execute(
      `UPDATE orders SET status = ?, status_history = ?, updated_at = NOW() WHERE id = ?`,
      [status, JSON.stringify(history), orderId],
    );
    return this.findById(orderId);
  }

  async updateStatus(id: number, status: string) {
    await this.db.execute('UPDATE orders SET status = ?, updated_at = NOW() WHERE id = ?', [status, id]);
    return this.findById(id);
  }

  private async getHistory(orderId: number): Promise<any[]> {
    const row = await this.db.queryOne<any>('SELECT status_history FROM orders WHERE id = ?', [orderId]);
    if (!row) return [];
    if (typeof row.status_history === 'string') {
      try { return JSON.parse(row.status_history) || []; } catch { return []; }
    }
    return row.status_history || [];
  }
}
