import { create } from 'zustand';

interface CartItem {
  id: number;
  product_id: number;
  product_name: string;
  product_image?: string;
  price: number;
  quantity: number;
}

interface Cart {
  id: number;
  items: CartItem[];
  subtotal: number;
  itemCount: number;
}

interface CartState {
  cart: Cart | null;
  setCart: (cart: Cart) => void;
  clearCart: () => void;
}

export const useCartStore = create<CartState>((set) => ({
  cart: null,
  setCart: (cart) => set({ cart }),
  clearCart: () => set({ cart: null }),
}));
