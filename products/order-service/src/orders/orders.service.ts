import { Injectable, NotFoundException, BadRequestException, ForbiddenException } from '@nestjs/common';
import { OrdersRepository } from './orders.repository';
import { CartRepository } from '../cart/cart.repository';
import { DatabaseService } from '../database/database.service';
import { CreateOrderDto } from './dto/create-order.dto';
import { UpdateOrderStatusDto } from './dto/update-order-status.dto';
import { RejectOrderDto } from './dto/reject-order.dto';
import { ResponseUtil } from '../utils/response.util';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class OrdersService {
  private readonly marketplaceDb: string;

  constructor(
    private ordersRepository: OrdersRepository,
    private cartRepository: CartRepository,
    private db: DatabaseService,
    private config: ConfigService,
  ) {
    this.marketplaceDb = this.config.get<string>('marketplace.dbName') || 'marketplace_db';
  }

  // One checkout → one order per seller (cart items grouped by seller_id)
  async createOrder(userId: number, userRole: string, dto: CreateOrderDto) {
    if (userRole === 'ADMIN') {
      throw new BadRequestException('Admins manage the platform and cannot place orders');
    }
    const cart = await this.cartRepository.getCartWithItems(userId);
    if (!cart.items?.length) throw new BadRequestException('Cart is empty');

    // Block self-purchase (double-check at checkout)
    const ownedItem = cart.items.find((item: any) => item.seller_id === userId);
    if (ownedItem) {
      throw new BadRequestException(`You cannot purchase your own listing: "${ownedItem.product_name}"`);
    }

    // Group by seller
    const bySeller = new Map<number, any[]>();
    for (const item of cart.items) {
      const sid = item.seller_id || 0;
      if (!bySeller.has(sid)) bySeller.set(sid, []);
      bySeller.get(sid).push(item);
    }

    const shippingFee = dto.shippingFee || 0;
    const ts = Date.now();
    const ordersData = Array.from(bySeller.entries()).map(([sellerId, items], idx) => {
      const subtotal = items.reduce((s: number, i: any) => s + parseFloat(i.price) * i.quantity, 0);
      return {
        userId,
        sellerId,
        sellerName: items[0].seller_name || `Seller #${sellerId}`,
        orderNumber: `ORD-${ts}-${userId}-${idx + 1}`,
        subtotal: parseFloat(subtotal.toFixed(2)),
        shippingFee,
        total: parseFloat((subtotal + shippingFee).toFixed(2)),
        shippingAddress: dto.shippingAddress,
        notes: dto.notes,
        items: items.map((item: any) => ({
          productId: item.product_id,
          productName: item.product_name,
          productImage: item.product_image,
          price: parseFloat(item.price),
          quantity: item.quantity,
        })),
      };
    });

    const orders = await this.ordersRepository.createMany(ordersData);
    await this.cartRepository.clearCart(cart.id);

    return ResponseUtil.success(
      orders.length === 1
        ? 'Order placed — awaiting seller approval'
        : `${orders.length} orders placed — awaiting seller approvals`,
      { orders },
    );
  }

  async getOrders(userId: number, page = 1, limit = 10) {
    const { orders, total } = await this.ordersRepository.findByUserId(userId, page, limit);
    return ResponseUtil.success('Orders fetched', { orders }, {
      total, page, limit, totalPages: Math.ceil(total / limit),
    });
  }

  async getOrder(userId: number, orderId: number) {
    const order = await this.ordersRepository.findById(orderId);
    if (!order || order.user_id !== userId) throw new NotFoundException('Order not found');
    return ResponseUtil.success('Order fetched', { order });
  }

  // Seller: view orders on their listings
  async getSellerOrders(sellerId: number, status?: string, page = 1, limit = 20) {
    const { orders, total } = await this.ordersRepository.findBySellerId(sellerId, status, page, limit);
    return ResponseUtil.success('Seller orders fetched', { orders }, {
      total, page, limit, totalPages: Math.ceil(total / limit),
    });
  }

  // Seller approves → payment captured + stock deducted
  async approveOrder(orderId: number, sellerId: number) {
    const order = await this.ordersRepository.findById(orderId);
    if (!order) throw new NotFoundException('Order not found');
    if (order.seller_id !== sellerId) throw new ForbiddenException('Not your order');
    if (order.status !== 'PENDING_APPROVAL') {
      throw new BadRequestException(`Cannot approve order with status: ${order.status}`);
    }

    // Deduct stock in marketplace_db
    for (const item of order.items) {
      await this.db.execute(
        `UPDATE \`${this.marketplaceDb}\`.inventory
         SET quantity = GREATEST(0, quantity - ?)
         WHERE product_id = ?`,
        [item.quantity, item.product_id],
      );
    }

    const updated = await this.ordersRepository.approve(orderId);
    return ResponseUtil.success('Order approved — payment captured', { order: updated });
  }

  // Seller rejects → payment released, stock unchanged
  async rejectOrder(orderId: number, sellerId: number, dto: RejectOrderDto) {
    const order = await this.ordersRepository.findById(orderId);
    if (!order) throw new NotFoundException('Order not found');
    if (order.seller_id !== sellerId) throw new ForbiddenException('Not your order');
    if (order.status !== 'PENDING_APPROVAL') {
      throw new BadRequestException(`Cannot reject order with status: ${order.status}`);
    }

    const reason = dto.reason || 'Seller unable to fulfill this order';
    const updated = await this.ordersRepository.reject(orderId, reason);
    return ResponseUtil.success('Order rejected — payment authorization released', { order: updated });
  }

  // Seller advances shipping: APPROVED → SHIPPED → DELIVERED
  async advanceOrder(orderId: number, sellerId: number, dto: UpdateOrderStatusDto) {
    const order = await this.ordersRepository.findById(orderId);
    if (!order) throw new NotFoundException('Order not found');
    if (order.seller_id !== sellerId) throw new ForbiddenException('Not your order');

    const allowed: Record<string, string[]> = {
      APPROVED: ['SHIPPED'],
      SHIPPED:  ['DELIVERED'],
    };
    if (!(allowed[order.status] || []).includes(dto.status)) {
      throw new BadRequestException(`Cannot transition from '${order.status}' to '${dto.status}'`);
    }

    const updated = await this.ordersRepository.advance(orderId, dto.status);
    return ResponseUtil.success('Order status updated', { order: updated });
  }

  // Admin: update any order status
  async updateStatus(orderId: number, dto: UpdateOrderStatusDto) {
    const order = await this.ordersRepository.findById(orderId);
    if (!order) throw new NotFoundException('Order not found');
    const updated = await this.ordersRepository.updateStatus(orderId, dto.status);
    return ResponseUtil.success('Order status updated', { order: updated });
  }

  async getAllOrdersAdmin(userRole: string, page = 1, limit = 20) {
    if (userRole !== 'ADMIN') throw new ForbiddenException('Admin access only');
    const { orders, total } = await this.ordersRepository.findAll(page, limit);
    return ResponseUtil.success('All orders fetched', { orders }, {
      total, page, limit, totalPages: Math.ceil(total / limit),
    });
  }
}
