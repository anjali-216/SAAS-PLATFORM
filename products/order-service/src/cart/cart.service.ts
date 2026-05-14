import { Injectable, BadRequestException } from '@nestjs/common';
import { CartRepository } from './cart.repository';
import { AddToCartDto } from './dto/add-to-cart.dto';
import { UpdateCartItemDto } from './dto/update-cart-item.dto';
import { ResponseUtil } from '../utils/response.util';

@Injectable()
export class CartService {
  constructor(private cartRepository: CartRepository) {}

  async getCart(userId: number) {
    const cart = await this.cartRepository.getCartWithItems(userId);
    return ResponseUtil.success('Cart fetched', { cart });
  }

  async addItem(userId: number, userRole: string, dto: AddToCartDto) {
    if (userRole === 'ADMIN') {
      throw new BadRequestException('Admins manage the platform and cannot purchase products');
    }
    if (dto.sellerId === userId) {
      throw new BadRequestException('You cannot add your own listing to the cart');
    }
    const cart = await this.cartRepository.getOrCreateCart(userId);
    await this.cartRepository.addItem(cart.id, dto);
    const updated = await this.cartRepository.getCartWithItems(userId);
    return ResponseUtil.success('Item added to cart', { cart: updated });
  }

  async updateItem(userId: number, itemId: number, dto: UpdateCartItemDto) {
    const cart = await this.cartRepository.getOrCreateCart(userId);
    await this.cartRepository.updateItem(cart.id, itemId, dto.quantity);
    const updated = await this.cartRepository.getCartWithItems(userId);
    return ResponseUtil.success('Cart item updated', { cart: updated });
  }

  async removeItem(userId: number, itemId: number) {
    const cart = await this.cartRepository.getOrCreateCart(userId);
    await this.cartRepository.removeItem(cart.id, itemId);
    const updated = await this.cartRepository.getCartWithItems(userId);
    return ResponseUtil.success('Item removed', { cart: updated });
  }
}
